import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../shared/providers/auth_provider.dart';

enum NavigationItem {
  dailyTasks,
  records,
  social,
  ranking,
  rewards,
  patients,
  dashboard,
  tenants,
  staff,
  taskTemplates,
  taskAssignments,
  plans,
  playerStats,
}

/// Provides the list of accessible navigation screens based on user's role.
final navigationItemsProvider = Provider<List<NavigationItem>>((ref) {
  final role = ref.watch(authProvider).role;

  switch (role) {
    case 'owner':
      return [
        NavigationItem.dashboard,
        NavigationItem.tenants,
        NavigationItem.staff,
        NavigationItem.plans,
        NavigationItem.patients,
        NavigationItem.taskTemplates,
        NavigationItem.social,
      ];
    case 'doctor':
    case 'assistant':
    case 'specialist':
    case 'staff':
      return [
        NavigationItem.dashboard,
        NavigationItem.patients,
        NavigationItem.taskTemplates,
        NavigationItem.taskAssignments,
        NavigationItem.records,
        NavigationItem.ranking,
        NavigationItem.social,
      ];
    case 'patient':
    default:
      return [
        NavigationItem.dailyTasks,
        NavigationItem.records,
        NavigationItem.ranking,
        NavigationItem.rewards,
        NavigationItem.playerStats,
        NavigationItem.social,
      ];
  }
});
