import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'src/core/theme/app_themes.dart';
import 'src/shared/providers/theme_provider.dart';
import 'src/features/auth/screens/login_screen.dart';
import 'src/shared/utils/staff_invitation_link.dart';

const _supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const _supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final supabaseUri = Uri.tryParse(_supabaseUrl);
  if (supabaseUri == null ||
      !{'http', 'https'}.contains(supabaseUri.scheme) ||
      supabaseUri.host.isEmpty ||
      _supabaseAnonKey.isEmpty) {
    runApp(const AppConfigurationScreen());
    return;
  }

  try {
    await Supabase.initialize(url: _supabaseUrl, anonKey: _supabaseAnonKey);
  } catch (error, stackTrace) {
    FlutterError.reportError(
      FlutterErrorDetails(
        exception: error,
        stack: stackTrace,
        context: ErrorDescription('ao inicializar o cliente Supabase'),
      ),
    );
    runApp(const AppConfigurationScreen());
    return;
  }

  runApp(const ProviderScope(child: HealthQuestApp()));
}

class AppConfigurationScreen extends StatelessWidget {
  const AppConfigurationScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'HealthQuest',
      debugShowCheckedModeBanner: false,
      theme: AppThemes.light,
      home: const Scaffold(
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.settings_outlined, size: 48),
                  SizedBox(height: 16),
                  Text(
                    'Configuração necessária',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                    textAlign: TextAlign.center,
                  ),
                  SizedBox(height: 8),
                  Text(
                    'Configure SUPABASE_URL e SUPABASE_ANON_KEY usando '
                    '--dart-define para iniciar o aplicativo.',
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class HealthQuestApp extends ConsumerWidget {
  const HealthQuestApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(themeModeProvider);

    return MaterialApp(
      title: 'HealthQuest',
      debugShowCheckedModeBanner: false,
      theme: AppThemes.light,
      darkTheme: AppThemes.obsidian,
      themeMode: themeMode,
      home: LoginScreen(invitationToken: staffInvitationTokenFromUri(Uri.base)),
    );
  }
}
