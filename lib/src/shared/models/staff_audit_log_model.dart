class StaffAuditLogModel {
  final String id;
  final String staffId;
  final String action; // CREATE, UPDATE, DELETE, STATUS_CHANGE, etc
  final Map<String, dynamic>? changes;
  final String performedBy;
  final DateTime createdAt;
  final String tenantId;

  StaffAuditLogModel({
    required this.id,
    required this.staffId,
    required this.action,
    this.changes,
    required this.performedBy,
    required this.createdAt,
    required this.tenantId,
  });

  factory StaffAuditLogModel.fromJson(Map<String, dynamic> json) {
    return StaffAuditLogModel(
      id: json['id'] as String,
      staffId: json['staffId'] as String,
      action: json['action'] as String,
      changes: json['changes'] as Map<String, dynamic>?,
      performedBy: json['performedBy'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
      tenantId: json['tenantId'] as String,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'staffId': staffId,
        'action': action,
        'changes': changes,
        'performedBy': performedBy,
        'createdAt': createdAt.toIso8601String(),
        'tenantId': tenantId,
      };
}
