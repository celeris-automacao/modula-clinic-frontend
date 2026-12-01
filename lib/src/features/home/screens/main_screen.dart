import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../auth/screens/login_screen.dart';
import '../widgets/app_shell.dart';
// Plan screens
import '../../plan/screens/plan_list_screen.dart';
// Tenant screens
import '../../tenant/screens/tenant_list_screen.dart';
// Task screens
import '../../task/screens/task_list_screen.dart';
// Record screens
import '../../record/screens/record_list_screen.dart';
import '../../record/screens/record_stats_screen.dart';
// Staff screens
import '../../staff/screens/staff_list_screen.dart';
import '../../dashboard/screens/dashboard_overview_screen.dart';
import '../../doctor/screens/doctor_patients_screen.dart';
// Gamification screens
import '../../gamification/screens/ranking_screen.dart';
import '../../reward/screens/rewards_list_screen.dart';
// Player/Social screens
import '../../player/screens/player_profile_screen.dart';
import '../../owner/screens/owner_dashboard_screen.dart';
import '../../staff/screens/consultation_price_screen.dart';

class MainScreen extends ConsumerWidget {
  const MainScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);

    // Se nÃ£o autenticado, volta para login
    if (!authState.isAuthenticated) {
      return const LoginScreen();
    }

    // Renderiza tela baseada no role
    switch (authState.role) {
      case 'owner':
      case 'admin':
        return const _OwnerAppShell();
      case 'doctor':
      case 'assistant':
      case 'specialist':
      case 'staff':
        return const _DoctorAppShell();
      case 'patient':
        return const _PatientAppShell();
      default:
        return const _PatientAppShell();
    }
  }
}

/// Admin/Owner view - Gestão de clínica
class _OwnerAppShell extends ConsumerStatefulWidget {
  const _OwnerAppShell();

  @override
  ConsumerState<_OwnerAppShell> createState() => _OwnerAppShellState();
}

class _OwnerAppShellState extends ConsumerState<_OwnerAppShell> {
  int _currentIndex = 0;

  @override
  Widget build(BuildContext context) {
    return AppShell(
      title: 'HealthQuest - Gestão',
      currentIndex: _currentIndex,
      onTabTapped: (index) => setState(() => _currentIndex = index),
      items: const [
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.chartLine),
          label: 'Dashboard',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.buildingNgo),
          label: 'Clínicas',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.heartPulse),
          label: 'Planos',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.userTie),
          label: 'Equipe',
        ),
      ],
      children: [
        OwnerDashboardScreen(
          onNavigate: (index) {
            setState(() {
              _currentIndex = index;
            });
          },
        ),
        TenantListScreen(
          onBackFallback: () {
            setState(() {
              _currentIndex = 0;
            });
          },
        ),
        PlanListScreen(
          onBackFallback: () {
            setState(() {
              _currentIndex = 0;
            });
          },
        ),
        StaffListScreen(
          onBackFallback: () {
            setState(() {
              _currentIndex = 0;
            });
          },
        ),
      ],
    );
  }
}

/// Doctor/Staff view - Gestão de pacientes
class _DoctorAppShell extends ConsumerStatefulWidget {
  const _DoctorAppShell();

  @override
  ConsumerState<_DoctorAppShell> createState() => _DoctorAppShellState();
}

class _DoctorAppShellState extends ConsumerState<_DoctorAppShell> {
  int _currentIndex = 0;

  @override
  Widget build(BuildContext context) {
    return AppShell(
      title: 'HealthQuest - Profissional',
      currentIndex: _currentIndex,
      onTabTapped: (index) => setState(() => _currentIndex = index),
      items: const [
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.chartLine),
          label: 'Dashboard',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.users),
          label: 'Pacientes',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.trophy),
          label: 'Ranking',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.moneyBillWave),
          label: 'Preço',
        ),
      ],
      children: const [
        _DoctorDashboard(),
        DoctorPatientsScreen(),
        RankingScreen(),
        ConsultationPriceScreen(),
      ],
    );
  }
}

/// Patient view - Acompanhamento pessoal
class _PatientAppShell extends ConsumerStatefulWidget {
  const _PatientAppShell();

  @override
  ConsumerState<_PatientAppShell> createState() => _PatientAppShellState();
}

class _PatientAppShellState extends ConsumerState<_PatientAppShell> {
  int _currentIndex = 0;

  @override
  Widget build(BuildContext context) {
    return AppShell(
      title: 'HealthQuest',
      currentIndex: _currentIndex,
      onTabTapped: (index) => setState(() => _currentIndex = index),
      items: const [
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.house),
          label: 'Início',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.listCheck),
          label: 'Tarefas',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.heartPulse),
          label: 'Registros',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.chartLine),
          label: 'Stats',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.trophy),
          label: 'Ranking',
        ),
        BottomNavigationBarItem(
          icon: Icon(FontAwesomeIcons.gift),
          label: 'Prêmios',
        ),
      ],
      children: const [
        _PatientDashboard(),
        _MyTasks(),
        _MyRecords(),
        _MyStats(),
        RankingScreen(),
        RewardsListScreen(),
      ],
    );
  }
}

// ============= Placeholder Screens =============

class _DoctorDashboard extends StatelessWidget {
  const _DoctorDashboard();

  @override
  Widget build(BuildContext context) {
    return const DashboardOverviewScreen();
  }
}

class _PatientDashboard extends StatelessWidget {
  const _PatientDashboard();

  @override
  Widget build(BuildContext context) {
    return const PlayerProfileScreen();
  }
}

class _MyTasks extends StatelessWidget {
  const _MyTasks();

  @override
  Widget build(BuildContext context) {
    return const TaskListScreen();
  }
}

class _MyRecords extends StatelessWidget {
  const _MyRecords();

  @override
  Widget build(BuildContext context) {
    return const RecordListScreen();
  }
}

class _MyStats extends StatelessWidget {
  const _MyStats();

  @override
  Widget build(BuildContext context) {
    return const RecordStatsScreen();
  }
}
