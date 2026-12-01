class AuditLogModel {
  final String id;
  final String staffId;
  final String action; // 'CREATE', 'UPDATE', 'DELETE', etc.
  final String resourceType; // 'patient', 'task', 'record', etc.
  final String? resourceId;
  final Map<String, dynamic> changes;
  final String? ipAddress;
  final DateTime createdAt;

  AuditLogModel({
    required this.id,
    required this.staffId,
    required this.action,
    required this.resourceType,
    this.resourceId,
    required this.changes,
    this.ipAddress,
    required this.createdAt,
  });

  factory AuditLogModel.fromJson(Map<String, dynamic> json) {
    return AuditLogModel(
      id: json['id'] as String,
      staffId: json['staffId'] as String,
      action: json['action'] as String,
      resourceType: json['resourceType'] as String,
      resourceId: json['resourceId'] as String?,
      changes: json['changes'] as Map<String, dynamic>? ?? {},
      ipAddress: json['ipAddress'] as String?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'staffId': staffId,
      'action': action,
      'resourceType': resourceType,
      'resourceId': resourceId,
      'changes': changes,
      'ipAddress': ipAddress,
      'createdAt': createdAt.toIso8601String(),
    };
  }
}
