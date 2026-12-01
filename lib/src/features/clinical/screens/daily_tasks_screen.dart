import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import '../widgets/mission_tile.dart';

class DailyTasksScreen extends ConsumerWidget {
  const DailyTasksScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tasksAsync = ref.watch(dailyTasksProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Missões de Hoje',
          style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
      ),
      body: tasksAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
          ),
        ),
        data: (tasks) {
          if (tasks.isEmpty) {
            return const Center(child: Text('Nenhuma missão para hoje.'));
          }
          return ListView.builder(
            itemCount: tasks.length,
            itemBuilder: (context, index) {
              final t = tasks[index];
              return MissionTile(
                title: t.title,
                xpReward: t.xpReward,
                damage: 0, // damage calculation could come from type/kcal etc.
                taskId: t.id,
                onComplete: () async {
                  await ref.read(clinicalRepositoryProvider).completeTask(t.id);
                  ref.invalidate(dailyTasksProvider);
                },
              );
            },
          );
        },
      ),
    );
  }
}
