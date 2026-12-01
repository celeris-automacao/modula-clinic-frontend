import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:percent_indicator/percent_indicator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/utils/debouncer.dart';
import '../providers/task_providers.dart';
import 'task_detail_screen.dart';

class TaskListScreen extends ConsumerStatefulWidget {
  const TaskListScreen({super.key});

  @override
  ConsumerState<TaskListScreen> createState() => _TaskListScreenState();
}

class _TaskListScreenState extends ConsumerState<TaskListScreen> {
  final _searchController = TextEditingController();
  final _debouncer = Debouncer(milliseconds: 500);
  String _searchQuery = '';
  String _selectedCategory = 'all';

  @override
  void dispose() {
    _searchController.dispose();
    _debouncer.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tasksState = ref.watch(tasksProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          'Centro de Missão',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            color: isDark ? Colors.white : Colors.black87,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
      ),
      body: tasksState.isLoading && tasksState.tasks.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : tasksState.error != null
              ? _buildErrorState()
              : _buildContent(tasksState.tasks, isDark),
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(FontAwesomeIcons.triangleExclamation, size: 48, color: Colors.red[300]),
          const SizedBox(height: 16),
          const Text('Erro ao carregar protocolo.', style: TextStyle(color: Colors.white70)),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: () => ref.read(tasksProvider.notifier).fetchTasks(),
            child: const Text('Reiniciar Sincronização'),
          ),
        ],
      ),
    );
  }

  Widget _buildContent(List<dynamic> tasks, bool isDark) {
    // Filtrar por busca
    final searchFiltered = tasks.where((task) =>
        task.title.toLowerCase().contains(_searchQuery.toLowerCase()) ||
        task.description.toLowerCase().contains(_searchQuery.toLowerCase())).toList();

    // Filtrar por categoria
    final categoryFiltered = _selectedCategory == 'all'
        ? searchFiltered
        : searchFiltered
            .where((t) => _resolveTaskCategory(t) == _selectedCategory)
            .toList();

    // Separar Ativas de Concluídas
    final activeTasks = categoryFiltered.where((t) => !t.isCompleted).toList();
    final completedTasks = categoryFiltered.where((t) => t.isCompleted).toList();

    // Stats para o Hero
    final totalDaily = tasks.length;
    final doneDaily = tasks.where((t) => t.isCompleted).length;

    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _MissionProgressHero(total: totalDaily, completed: doneDaily),
          const SizedBox(height: 24),
          _buildSearchField(isDark),
          const SizedBox(height: 20),
          _CategoryFilters(
            selected: _selectedCategory,
            onChanged: (cat) => setState(() => _selectedCategory = cat),
          ),
          const SizedBox(height: 24),
          if (activeTasks.isNotEmpty) ...[
            Text(
              'Missões Críticas',
              style: GoogleFonts.outfit(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
                letterSpacing: 0.5,
              ),
            ),
            const SizedBox(height: 12),
            ...activeTasks.map((task) => _TaskCard(task: task)),
          ],
          if (completedTasks.isNotEmpty) ...[
            const SizedBox(height: 32),
            Row(
              children: [
                Text(
                  'Protocolo Cumprido',
                  style: GoogleFonts.outfit(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: Colors.white24,
                  ),
                ),
                const SizedBox(width: 8),
                const Expanded(child: Divider(color: Colors.white10)),
              ],
            ),
            const SizedBox(height: 12),
            ...completedTasks.map((task) => _TaskCard(task: task, isHistory: true)),
          ],
          if (activeTasks.isEmpty && completedTasks.isEmpty) _buildEmptyState(),
          const SizedBox(height: 40),
        ],
      ),
    );
  }

  Widget _buildSearchField(bool isDark) {
    return TextField(
      controller: _searchController,
      onChanged: (value) {
        _debouncer.run(() => setState(() => _searchQuery = value));
      },
      style: const TextStyle(color: Colors.white, fontSize: 14),
      decoration: InputDecoration(
        hintText: 'Rastrear missão...',
        hintStyle: const TextStyle(color: Colors.white24),
        prefixIcon: const Icon(Icons.search_rounded, color: Colors.white24, size: 20),
        filled: true,
        fillColor: const Color(0xFF161618),
        contentPadding: const EdgeInsets.symmetric(vertical: 0),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.05)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.05)),
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 60),
        child: Column(
          children: [
            Icon(Icons.auto_awesome_mosaic_rounded, size: 48, color: Colors.white10),
            const SizedBox(height: 16),
            Text(
              'Nenhuma missão no radar',
              style: GoogleFonts.outfit(color: Colors.white24),
            ),
          ],
        ),
      ),
    );
  }

  String _resolveTaskCategory(dynamic task) {
    final raw = (task.taskType as String? ?? '').toLowerCase().trim();
    if (raw == 'nutrition' || raw == 'diet') return 'nutrition';
    if (raw == 'water' || raw == 'hydration') return 'water';
    if (raw == 'workout' || raw == 'exercise') return 'workout';
    if (raw == 'meditation') return 'meditation';

    final text = '${task.title} ${task.description}'.toLowerCase();
    if (text.contains('refeic') ||
        text.contains('aliment') ||
        text.contains('nutri')) {
      return 'nutrition';
    }
    if (text.contains('agua') || text.contains('hidrata')) return 'water';
    if (text.contains('caminhad') ||
        text.contains('exerc') ||
        text.contains('treino')) {
      return 'workout';
    }
    return 'general';
  }
}

class _MissionProgressHero extends StatelessWidget {
  final int total;
  final int completed;

  const _MissionProgressHero({required this.total, required this.completed});

  @override
  Widget build(BuildContext context) {
    final progress = total > 0 ? (completed / total).clamp(0.0, 1.0) : 0.0;
    final percent = (progress * 100).toInt();

    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: const Color(0xFF161618),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.accentTasks.withValues(alpha: 0.1)),
      ),
      child: Row(
        children: [
          CircularPercentIndicator(
            radius: 45.0,
            lineWidth: 8.0,
            percent: progress,
            animation: true,
            center: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  '$percent%',
                  style: GoogleFonts.outfit(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '$completed/$total',
                  style: GoogleFonts.outfit(
                    color: Colors.white38,
                    fontSize: 10,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
            circularStrokeCap: CircularStrokeCap.round,
            backgroundColor: Colors.white.withValues(alpha: 0.05),
            linearGradient: const LinearGradient(
              colors: [AppColors.accentTasks, Color(0xFF00D29D)],
            ),
          ),
          const SizedBox(width: 24),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'EFICIÊNCIA DIÁRIA',
                  style: GoogleFonts.outfit(
                    color: AppColors.accentTasks,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.5,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  completed == total && total > 0
                      ? 'Protocolo 100% cumprido!'
                      : 'Faltam ${total - completed} etapas para sua meta.',
                  style: GoogleFonts.outfit(
                    color: Colors.white,
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Continue com foco absoluto.',
                  style: GoogleFonts.outfit(color: Colors.white38, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CategoryFilters extends StatelessWidget {
  final String selected;
  final Function(String) onChanged;

  const _CategoryFilters({required this.selected, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    final categories = [
      {'id': 'all', 'label': 'Tudo'},
      {'id': 'nutrition', 'label': 'Nutrição'},
      {'id': 'water', 'label': 'Hidratação'},
      {'id': 'workout', 'label': 'Exercício'},
    ];

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: categories.map((cat) {
          final isSelected = selected == cat['id'];
          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: InkWell(
              onTap: () => onChanged(cat['id']!),
              borderRadius: BorderRadius.circular(12),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected ? AppColors.accentTasks : const Color(0xFF161618),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isSelected ? Colors.transparent : Colors.white.withValues(alpha: 0.05),
                  ),
                ),
                child: Text(
                  cat['label']!,
                  style: GoogleFonts.outfit(
                    color: isSelected ? Colors.white : Colors.white38,
                    fontSize: 13,
                    fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class _TaskCard extends ConsumerWidget {
  final dynamic task;
  final bool isHistory;

  const _TaskCard({required this.task, this.isHistory = false});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final resolvedType = _resolveTaskCategory(task);
    final color = _getTaskTypeColor(resolvedType);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: const Color(0xFF161618),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isHistory ? Colors.transparent : Colors.white.withValues(alpha: 0.05),
        ),
      ),
      child: Opacity(
        opacity: isHistory ? 0.4 : 1.0,
        child: InkWell(
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => TaskDetailScreen(taskId: task.id)),
            );
          },
          borderRadius: BorderRadius.circular(20),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 4,
                  height: 40,
                  decoration: BoxDecoration(
                    color: color,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        task.title,
                        style: GoogleFonts.outfit(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                          decoration: isHistory ? TextDecoration.lineThrough : null,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Row(
                        children: [
                          Icon(FontAwesomeIcons.star, size: 10, color: AppColors.accentGamification),
                          const SizedBox(width: 4),
                          Text(
                            '+${task.xpReward} XP',
                            style: GoogleFonts.outfit(
                              color: AppColors.accentGamification,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '•  ${_getCategoryLabel(resolvedType)}',
                            style: GoogleFonts.outfit(color: Colors.white24, fontSize: 11),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                Transform.scale(
                  scale: 1.1,
                  child: Checkbox(
                    value: task.isCompleted,
                    onChanged: (value) {
                      if (value == true && !isHistory) {
                        ref.read(tasksProvider.notifier).completeTask(task.id);
                      }
                    },
                    shape: const CircleBorder(),
                    activeColor: AppColors.accentTasks,
                    side: const BorderSide(color: Colors.white12, width: 2),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _resolveTaskCategory(dynamic task) {
    final raw = (task.taskType as String? ?? '').toLowerCase().trim();
    if (raw == 'nutrition' || raw == 'diet') return 'nutrition';
    if (raw == 'water' || raw == 'hydration') return 'water';
    if (raw == 'workout' || raw == 'exercise') return 'workout';
    if (raw == 'meditation') return 'meditation';

    final text = '${task.title} ${task.description}'.toLowerCase();
    if (text.contains('refeic') ||
        text.contains('aliment') ||
        text.contains('nutri')) {
      return 'nutrition';
    }
    if (text.contains('agua') || text.contains('hidrata')) return 'water';
    if (text.contains('caminhad') ||
        text.contains('exerc') ||
        text.contains('treino')) {
      return 'workout';
    }
    return 'general';
  }

  String _getCategoryLabel(String type) {
    switch (type) {
      case 'workout': return 'Exercício';
      case 'nutrition': return 'Nutrição';
      case 'water': return 'Hidratação';
      case 'meditation': return 'Mente';
      default: return 'Geral';
    }
  }

  Color _getTaskTypeColor(String type) {
    switch (type) {
      case 'workout': return Colors.orange;
      case 'nutrition': return Colors.green;
      case 'water': return AppColors.accentTasks;
      case 'meditation': return Colors.purpleAccent;
      default: return Colors.white10;
    }
  }
}

