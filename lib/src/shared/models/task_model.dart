class TaskModel {
  final String id;
  final String title;
  final String description;
  final String type; // 'water', 'workout', 'diet', etc.
  final int xpReward;
  final bool isCompleted;

  TaskModel({
    required this.id,
    required this.title,
    required this.description,
    required this.type,
    required this.xpReward,
    required this.isCompleted,
  });

  // Factory para criar a partir do JSON do contrato [cite: 306]
  factory TaskModel.fromJson(Map<String, dynamic> json) {
    return TaskModel(
      id: json['id'],
      title: json['title'],
      description: json['description'],
      type: json['type'],
      xpReward: json['xp_reward'],
      isCompleted: json['is_completed'],
    );
  }
}