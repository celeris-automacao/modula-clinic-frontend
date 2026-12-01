import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shared/models/domain_models.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/repositories/clinical_repository.dart';
import '../../../shared/utils/error_catalog.dart';

class TasksState {
  final List<TaskAssignmentModel> tasks;
  final bool isLoading;
  final String? error;

  TasksState({this.tasks = const [], this.isLoading = false, this.error});

  TasksState copyWith({
    List<TaskAssignmentModel>? tasks,
    bool? isLoading,
    String? error,
  }) {
    return TasksState(
      tasks: tasks ?? this.tasks,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
    );
  }
}

class TasksNotifier extends StateNotifier<TasksState> {
  final ClinicalRepository _clinicalRepository;

  TasksNotifier(this._clinicalRepository) : super(TasksState()) {
    fetchTasks();
  }

  Future<void> fetchTasks() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final tasks = await _clinicalRepository.listMyTasks();
      state = state.copyWith(tasks: tasks, isLoading: false);
    } catch (error) {
      state = state.copyWith(
        error: ErrorCatalog.messageFor(error),
        isLoading: false,
      );
    }
  }

  Future<void> completeTask(String taskId) async {
    final originalTasks = state.tasks;
    final taskIndex = originalTasks.indexWhere((task) => task.id == taskId);
    if (taskIndex == -1) return;

    final task = originalTasks[taskIndex];
    final updatedTask = TaskAssignmentModel(
      id: task.id,
      templateId: task.templateId,
      patientId: task.patientId,
      title: task.title,
      description: task.description,
      taskType: task.taskType,
      xpReward: task.xpReward,
      dueDate: task.dueDate,
      isCompleted: true,
      completedAt: DateTime.now(),
      createdAt: task.createdAt,
    );

    final newTasks = List<TaskAssignmentModel>.from(originalTasks);
    newTasks[taskIndex] = updatedTask;

    state = state.copyWith(tasks: newTasks);

    try {
      await _clinicalRepository.completeTask(taskId);
    } catch (error) {
      state = state.copyWith(
        tasks: originalTasks,
        error: ErrorCatalog.messageFor(error),
      );
    }
  }
}

final tasksProvider = StateNotifierProvider<TasksNotifier, TasksState>((ref) {
  final clinicalRepository = ref.watch(clinicalRepositoryProvider);
  return TasksNotifier(clinicalRepository);
});

final taskByIdProvider = FutureProvider.family<TaskAssignmentModel, String>((
  ref,
  taskId,
) async {
  return ref.read(clinicalRepositoryProvider).getTaskById(taskId);
});
