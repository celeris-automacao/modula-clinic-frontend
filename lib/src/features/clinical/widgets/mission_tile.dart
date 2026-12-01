import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';


class MissionTile extends ConsumerStatefulWidget {
  final String title;
  final int xpReward;
  final int damage; // Quanto tira de vida do monstro (kcal queimadas)
  final String? taskId;
  final Future<void> Function()? onComplete; // called after repository operation

  const MissionTile({
    super.key,
    required this.title,
    required this.xpReward,
    required this.damage,
    this.taskId,
    this.onComplete,
  });

  @override
  ConsumerState<MissionTile> createState() => _MissionTileState();
}

class _MissionTileState extends ConsumerState<MissionTile> {
  bool _isCompleted = false;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(15)),
      elevation: 2,
      child: ListTile(
        contentPadding: const EdgeInsets.all(15),
        leading: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: _isCompleted ? AppColors.success.withValues(alpha: 0.2) : Colors.grey[100],
            shape: BoxShape.circle,
          ),
          child: Icon(
            _isCompleted ? Icons.check : Icons.fitness_center,
            color: _isCompleted ? AppColors.success : Colors.grey,
          ),
        ),
        title: Text(
          widget.title,
          style: TextStyle(
            fontWeight: FontWeight.bold,
            decoration: _isCompleted ? TextDecoration.lineThrough : null,
            color: _isCompleted ? Colors.grey : Colors.black87,
          ),
        ),
        subtitle: Text("+${widget.xpReward} XP  |  -${widget.damage} HP no Monstro"),
        trailing: Checkbox(
          value: _isCompleted,
          activeColor: AppColors.primary,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(5)),
          onChanged: (val) async {
            if (val == true && !_isCompleted) {
              setState(() {
                _isCompleted = true;
              });
              


              // Se existir um callback (por exemplo para completar a missão no servidor), execute
              if (widget.onComplete != null) {
                try {
                  await widget.onComplete!();
                } catch (_) {
                  // ignore errors for now
                }
              }

              if (!context.mounted) return;

              // Feedback Visual Rápido (SnackBar)
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text("Golpe certeiro! Monstro perdeu ${widget.damage} de vida!"),
                  backgroundColor: AppColors.danger,
                  duration: const Duration(milliseconds: 1500),
                  behavior: SnackBarBehavior.floating,
                ),
              );
            }
          },
        ),
      ),
    );
  }
}

