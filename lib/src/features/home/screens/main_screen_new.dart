import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../auth/screens/login_screen.dart';

class MainScreen extends ConsumerWidget {
  const MainScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);

    // Se não autenticado, volta para login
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('HealthQuest - Gestão'),
        centerTitle: true,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: const [
          _OwnerDashboard(),
          _StaffManagement(),
          _PatientManagement(),
        ],
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) => setState(() => _currentIndex = index),
        selectedItemColor: AppColors.primary,
        unselectedItemColor: Colors.grey,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(FontAwesomeIcons.chartLine),
            label: 'Dashboard',
          ),
          BottomNavigationBarItem(
            icon: Icon(FontAwesomeIcons.userTie),
            label: 'Profissionais',
          ),
          BottomNavigationBarItem(
            icon: Icon(FontAwesomeIcons.users),
            label: 'Pacientes',
          ),
        ],
      ),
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('HealthQuest - Profissional'),
        centerTitle: true,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: const [
          _DoctorDashboard(),
          _PatientManagement(),
        ],
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) => setState(() => _currentIndex = index),
        selectedItemColor: AppColors.primary,
        unselectedItemColor: Colors.grey,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(FontAwesomeIcons.chartLine),
            label: 'Dashboard',
          ),
          BottomNavigationBarItem(
            icon: Icon(FontAwesomeIcons.users),
            label: 'Pacientes',
          ),
        ],
      ),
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('HealthQuest'),
        centerTitle: true,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: const [
          _PatientDashboard(),
          _MyTasks(),
          _MyRecords(),
          _MyStats(),
        ],
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) => setState(() => _currentIndex = index),
        selectedItemColor: AppColors.primary,
        unselectedItemColor: Colors.grey,
        type: BottomNavigationBarType.fixed,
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
        ],
      ),
    );
  }
}

// ============= Placeholder Screens =============

class _OwnerDashboard extends StatelessWidget {
  const _OwnerDashboard();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('Owner Dashboard'));
  }
}

class _DoctorDashboard extends StatelessWidget {
  const _DoctorDashboard();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('Doctor Dashboard'));
  }
}

class _PatientDashboard extends StatelessWidget {
  const _PatientDashboard();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('Patient Dashboard'));
  }
}

class _StaffManagement extends StatelessWidget {
  const _StaffManagement();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('Staff Management'));
  }
}

class _PatientManagement extends StatelessWidget {
  const _PatientManagement();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('Patient Management'));
  }
}

class _MyTasks extends StatelessWidget {
  const _MyTasks();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('My Tasks'));
  }
}

class _MyRecords extends StatelessWidget {
  const _MyRecords();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('My Records'));
  }
}

class _MyStats extends StatelessWidget {
  const _MyStats();

  @override
  Widget build(BuildContext context) {
    return const Center(child: Text('My Stats'));
  }
}

