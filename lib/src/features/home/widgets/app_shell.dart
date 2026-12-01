import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../../shared/providers/theme_provider.dart';

class AppShell extends ConsumerWidget {
  final String title;
  final int currentIndex;
  final Function(int) onTabTapped;
  final List<Widget> children;
  final List<BottomNavigationBarItem> items;

  const AppShell({
    super.key,
    required this.title,
    required this.currentIndex,
    required this.onTabTapped,
    required this.children,
    required this.items,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(themeModeProvider);
    final isDark = themeMode == ThemeMode.dark;

    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        centerTitle: true,
        actions: [
          IconButton(
            icon: Icon(
              isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
              color: Colors.white70,
            ),
            onPressed: () => ref.read(themeModeProvider.notifier).toggleTheme(),
            tooltip: 'Alternar Tema',
          ),
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: Colors.white70),
            tooltip: 'Sair',
            onPressed: () async {
              final shouldLogout = await showDialog<bool>(
                context: context,
                builder: (dialogContext) => AlertDialog(
                  title: const Text('Sair da conta'),
                  content: const Text(
                    'Deseja encerrar sua sessão e voltar ao login?',
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.of(dialogContext).pop(false),
                      child: const Text('Cancelar'),
                    ),
                    ElevatedButton(
                      onPressed: () => Navigator.of(dialogContext).pop(true),
                      child: const Text('Sair'),
                    ),
                  ],
                ),
              );

              if (shouldLogout == true) {
                await ref.read(authProvider.notifier).logout();
              }
            },
          ),
        ],
        // The AppBar theme is handled by AppThemes, but we keep the brand color if needed
        backgroundColor: isDark ? Colors.transparent : AppColors.primary,
        foregroundColor: Colors.white,
      ),
      body: IndexedStack(index: currentIndex, children: children),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: currentIndex,
        onTap: onTabTapped,
        selectedItemColor: AppColors.primary,
        unselectedItemColor: isDark ? Colors.white24 : Colors.grey,
        backgroundColor: isDark ? const Color(0xFF161618) : Colors.white,
        type: BottomNavigationBarType.fixed,
        items: items,
      ),
    );
  }
}
