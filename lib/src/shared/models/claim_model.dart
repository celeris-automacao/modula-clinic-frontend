/// Minimal model to represent an item returned by `/dashboard/recent-claims`.
/// Actual fields should be updated once the backend contract is available.
class ClaimModel {
  final String id;
  final String title;
  final String description;
  final DateTime? date;

  ClaimModel({
    required this.id,
    required this.title,
    required this.description,
    this.date,
  });

  factory ClaimModel.fromJson(Map<String, dynamic> json) {
    return ClaimModel(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] ?? '',
      date: json.containsKey('date') && json['date'] != null
          ? DateTime.tryParse(json['date'] as String)
          : null,
    );
  }
}
