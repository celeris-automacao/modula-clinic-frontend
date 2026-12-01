class RewardClaimModel {
  final String id;
  final String rewardId;
  final String patientId;
  final String status; // claimed, pending, rejected
  final DateTime claimedAt;

  RewardClaimModel({
    required this.id,
    required this.rewardId,
    required this.patientId,
    required this.status,
    required this.claimedAt,
  });

  factory RewardClaimModel.fromJson(Map<String, dynamic> json) {
    return RewardClaimModel(
      id: json['id'] as String,
      rewardId: json['rewardId'] as String,
      patientId: json['patientId'] as String,
      status: json['status'] as String,
      claimedAt: DateTime.parse(json['claimedAt'] as String),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'rewardId': rewardId,
        'patientId': patientId,
        'status': status,
        'claimedAt': claimedAt.toIso8601String(),
      };
}
