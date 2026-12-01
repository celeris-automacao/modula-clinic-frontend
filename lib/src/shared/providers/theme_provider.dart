import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

final themeModeProvider = StateNotifierProvider<ThemeNotifier, ThemeMode>((ref) {
  return ThemeNotifier();
});

class ThemeNotifier extends StateNotifier<ThemeMode> {
  static const _storageKey = 'app_theme_mode';
  final _storage = const FlutterSecureStorage();

  ThemeNotifier() : super(ThemeMode.system) {
    _loadTheme();
  }

  Future<void> _loadTheme() async {
    final savedTheme = await _storage.read(key: _storageKey);
    if (savedTheme == 'light') {
      state = ThemeMode.light;
    } else if (savedTheme == 'dark') {
      state = ThemeMode.dark;
    } else {
      state = ThemeMode.system;
    }
  }

  Future<void> toggleTheme() async {
    if (state == ThemeMode.light) {
      state = ThemeMode.dark;
      await _storage.write(key: _storageKey, value: 'dark');
    } else {
      state = ThemeMode.light;
      await _storage.write(key: _storageKey, value: 'light');
    }
  }

  Future<void> setDark() async {
    state = ThemeMode.dark;
    await _storage.write(key: _storageKey, value: 'dark');
  }

  Future<void> setLight() async {
    state = ThemeMode.light;
    await _storage.write(key: _storageKey, value: 'light');
  }
}
