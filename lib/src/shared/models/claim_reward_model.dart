class ClaimRewardModel {
  final String id;
  final String rewardId;
  final String userId;
  final int goldSpent;
  final DateTime claimedAt;

  ClaimRewardModel({
    required this.id,
    required this.rewardId,
    required this.userId,
    required this.goldSpent,
    required this.claimedAt,
  });

  factory ClaimRewardModel.fromJson(Map<String, dynamic> json) {
    return ClaimRewardModel(
      id: json['id'] as String,
      rewardId: json['rewardId'] as String,
      userId: json['userId'] as String,
      goldSpent: json['goldSpent'] as int,
      claimedAt: DateTime.parse(json['claimedAt'] as String),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'rewardId': rewardId,
      'userId': userId,
      'goldSpent': goldSpent,
      'claimedAt': claimedAt.toIso8601String(),
    };
  }
}
