import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import '../../auth/screens/login_screen.dart';
import '../../home/screens/main_screen.dart';

class StaffInvitationAcceptScreen extends ConsumerStatefulWidget {
  const StaffInvitationAcceptScreen({super.key, required this.token});

  final String token;

  @override
  ConsumerState<StaffInvitationAcceptScreen> createState() =>
      _StaffInvitationAcceptScreenState();
}

class _StaffInvitationAcceptScreenState
    extends ConsumerState<StaffInvitationAcceptScreen> {
  bool _isAccepting = false;
  String? _error;

  void _clearInvitationFragment() {
    final uri = Uri.base;
    if (uri.fragment.startsWith('invite/')) {
      unawaited(
        SystemNavigator.routeInformationUpdated(
          uri: uri.replace(fragment: ''),
          replace: true,
        ),
      );
    }
  }

  Future<void> _acceptInvitation() async {
    setState(() {
      _isAccepting = true;
      _error = null;
    });

    try {
      final repository = ref.read(clinicalRepositoryProvider);
      final staff = await repository.acceptStaffInvitation(widget.token);
      if (!mounted) return;
      final role = staff['role'] as String?;
      if (role == null || role.isEmpty) {
        throw const FormatException(
          'A API não retornou o perfil do profissional.',
        );
      }
      ref.read(authProvider.notifier).updateRole(role);
      _clearInvitationFragment();

      if (!mounted) return;
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const MainScreen()),
        (_) => false,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = ErrorCatalog.messageFor(error));
    } finally {
      if (mounted) setState(() => _isAccepting = false);
    }
  }

  Future<void> _changeAccount() async {
    await ref.read(authProvider.notifier).logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(
        builder: (_) => LoginScreen(invitationToken: widget.token),
      ),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final email = ref.watch(authProvider).email ?? 'sua conta';

    return Scaffold(
      appBar: AppBar(title: const Text('Aceitar convite')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Icon(Icons.mark_email_read_outlined, size: 56),
                const SizedBox(height: 16),
                Text(
                  'Convite para a equipe HealthQuest',
                  style: Theme.of(context).textTheme.headlineSmall,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                Text(
                  'Você está autenticado como $email. Confirme para aceitar o convite.',
                  textAlign: TextAlign.center,
                ),
                if (_error != null) ...[
                  const SizedBox(height: 16),
                  Text(
                    _error!,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ],
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: _isAccepting ? null : _acceptInvitation,
                  child: _isAccepting
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('Aceitar convite'),
                ),
                TextButton(
                  onPressed: _isAccepting ? null : _changeAccount,
                  child: const Text('Entrar com outra conta'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
