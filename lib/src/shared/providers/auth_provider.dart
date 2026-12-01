import 'dart:convert';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../repositories/clinical_repository.dart';
import '../utils/error_catalog.dart';

class AuthState {
  final String token;
  final String? userId;
  final String? email;
  final String? tenantId;
  final String role;
  final bool isAuthenticated;
  final DateTime? expiresAt;
  final bool isLoading;
  final String? error;

  const AuthState({
    this.token = '',
    this.userId,
    this.email,
    this.tenantId,
    this.role = 'patient',
    this.isAuthenticated = false,
    this.expiresAt,
    this.isLoading = false,
    this.error,
  });

  bool get isExpired => expiresAt != null && DateTime.now().isAfter(expiresAt!);
  bool get isValid => isAuthenticated && !isExpired && token.isNotEmpty;

  AuthState copyWith({
    String? token,
    String? userId,
    String? email,
    String? tenantId,
    String? role,
    bool? isAuthenticated,
    DateTime? expiresAt,
    bool? isLoading,
    String? error,
    bool clearError = false,
  }) {
    return AuthState(
      token: token ?? this.token,
      userId: userId ?? this.userId,
      email: email ?? this.email,
      tenantId: tenantId ?? this.tenantId,
      role: role ?? this.role,
      isAuthenticated: isAuthenticated ?? this.isAuthenticated,
      expiresAt: expiresAt ?? this.expiresAt,
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? error : (error ?? this.error),
    );
  }
}

class _WebOnlyRoleException implements Exception {
  const _WebOnlyRoleException();
}

class AuthNotifier extends StateNotifier<AuthState> {
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  static const _tokenKey = 'jwt_token';
  static const _webOnlyMessage =
      'Contas de clínica (admin, médico e secretária) só têm acesso pela versão web.';
  static const _webOnlyRoles = {
    'owner',
    'admin',
    'doctor',
    'specialist',
    'staff',
    'assistant',
  };
  static const _demoPassword = '123456';
  static const Map<String, String> _demoTokens = {
    'owner@clinica.com':
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEiLCJlbWFpbCI6Im93bmVyQGNsaW5pY2EuY29tIiwidXNlcl9tZXRhZGF0YSI6eyJ0ZW5hbnRfaWQiOiJjNTZhNDE4MC02NWFhLTQyZWMtYTk0NS01ZmQyMWRlYzA1MzgiLCJyb2xlIjoib3duZXIifSwiYXVkIjoiYXV0aGVudGljYXRlZCIsInJvbGUiOiJhdXRoZW50aWNhdGVkIiwiaXNzIjoiaHR0cHM6Ly9sc3ZyZ29jZnllbXBnY3V6eGx4Yi5zdXBhYmFzZS5jby9hdXRoL3YxIiwiaWF0IjoxNzkzMzg1MDYwLCJleHAiOjE3OTM0NzE0NjB9.CXdEw42ow1jVI2dskTHr2WXV-cs0lWx4TbuFYqIHbfk',
  };
  static const Map<String, String> _demoAliases = {
    'owner@demo.com': 'owner@clinica.com',
  };

  AuthNotifier() : super(const AuthState()) {
    _init();
  }

  Future<void> _init() async {
    state = state.copyWith(isLoading: true);
    try {
      final token = await _storage.read(key: _tokenKey);
      if (token != null && token.isNotEmpty) {
        _ensureRoleAllowedOnPlatform(token);
        _updateStateFromToken(token);
        if (state.isExpired) {
          await logout();
        }
      } else {
        state = state.copyWith(isLoading: false);
      }
    } on _WebOnlyRoleException {
      await logout();
      state = state.copyWith(error: _webOnlyMessage);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: ErrorCatalog.messageFor(e),
      );
    }
  }

  Future<void> login(String email, String password) async {
    state = state.copyWith(isLoading: true, error: null, clearError: true);
    try {
      final demoToken = _resolveDemoToken(email, password);
      if (demoToken != null) {
        _ensureRoleAllowedOnPlatform(demoToken);
        await _persistToken(demoToken);
        _updateStateFromToken(demoToken);
        return;
      }

      final response = await Supabase.instance.client.auth.signInWithPassword(
        email: email.trim(),
        password: password,
      );
      final token = response.session?.accessToken;
      if (token == null || token.isEmpty) {
        throw StateError('O provedor de autenticação não retornou uma sessão.');
      }
      try {
        _ensureRoleAllowedOnPlatform(token);
      } on _WebOnlyRoleException {
        await Supabase.instance.client.auth.signOut();
        rethrow;
      }
      await _persistToken(token);
      _updateStateFromToken(token);
    } on _WebOnlyRoleException {
      state = state.copyWith(isLoading: false, error: _webOnlyMessage);
    } on AuthException catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: _mapSupabaseLoginError(e),
        clearError: true,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: ErrorCatalog.messageFor(e),
        clearError: true,
      );
    }
  }

  String _mapSupabaseLoginError(AuthException error) {
    final message = error.message.toLowerCase();
    if (error.statusCode == '400' ||
        message.contains('invalid login credentials')) {
      return 'E-mail ou senha inválidos.';
    }
    return 'Não foi possível entrar. Verifique sua conexão e tente novamente.';
  }

  String? _resolveDemoToken(String email, String password) {
    if (password != _demoPassword) {
      return null;
    }

    final normalizedEmail = email.trim().toLowerCase();
    final canonicalEmail = _demoAliases[normalizedEmail] ?? normalizedEmail;

    return _demoTokens[canonicalEmail];
  }

  void _ensureRoleAllowedOnPlatform(String token) {
    if (kIsWeb) return;
    final parts = token.split('.');
    if (parts.length != 3) return;
    final payload = json.decode(
      utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))),
    );
    final role =
        (payload['user_metadata'] as Map?)?['role'] as String? ?? 'patient';
    if (_webOnlyRoles.contains(role)) {
      throw const _WebOnlyRoleException();
    }
  }

  Future<void> _persistToken(String token) {
    return _storage.write(key: _tokenKey, value: token);
  }

  void _updateStateFromToken(String token) {
    try {
      final parts = token.split('.');
      if (parts.length != 3) {
        throw Exception('Invalid token');
      }
      final payloadStr = utf8.decode(
        base64Url.decode(base64Url.normalize(parts[1])),
      );
      final payload = json.decode(payloadStr);

      state = AuthState(
        token: token,
        userId: payload['sub'] as String?,
        email: payload['email'] as String?,
        tenantId: (payload['user_metadata'] as Map?)?['tenant_id'] as String?,
        role:
            (payload['user_metadata'] as Map?)?['role'] as String? ?? 'patient',
        isAuthenticated: true,
        isLoading: false,
        expiresAt: payload['exp'] != null
            ? DateTime.fromMillisecondsSinceEpoch(
                (payload['exp'] as int) * 1000,
              )
            : null,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: 'Invalid token format',
        clearError: true,
      );
    }
  }

  Future<void> logout() async {
    await _storage.delete(key: _tokenKey);
    state = const AuthState();
  }

  void updateRole(String role) {
    state = state.copyWith(role: role);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier();
});

final tokenProvider = Provider<TokenProvider>((ref) {
  return RiverpodTokenProvider(ref);
});

class RiverpodTokenProvider implements TokenProvider {
  final Ref _ref;
  RiverpodTokenProvider(this._ref);

  @override
  String getToken() {
    return _ref.read(authProvider).token;
  }
}
