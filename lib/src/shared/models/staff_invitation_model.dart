class StaffInvitationModel {
  final String id;
  final String email;
  final String role; // 'doctor', 'nurse', etc.
  final String status; // 'pending', 'accepted', 'revoked'
  final String invitationToken;
  final DateTime expiresAt;
  final DateTime? acceptedAt;
  final DateTime createdAt;

  StaffInvitationModel({
    required this.id,
    required this.email,
    required this.role,
    required this.status,
    required this.invitationToken,
    required this.expiresAt,
    this.acceptedAt,
    required this.createdAt,
  });

  factory StaffInvitationModel.fromJson(Map<String, dynamic> json) {
    return StaffInvitationModel(
      id: json['id'] as String,
      email: json['email'] as String,
      role: json['role'] as String,
      status: json['status'] as String,
      invitationToken: json['invitationToken'] as String,
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      acceptedAt: json['acceptedAt'] != null ? DateTime.parse(json['acceptedAt']) : null,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'role': role,
      'status': status,
      'invitationToken': invitationToken,
      'expiresAt': expiresAt.toIso8601String(),
      'acceptedAt': acceptedAt?.toIso8601String(),
      'createdAt': createdAt.toIso8601String(),
    };
  }
}
