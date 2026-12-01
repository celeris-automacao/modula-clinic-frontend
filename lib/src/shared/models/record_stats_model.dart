class RecordStatsModel {
  final int recordsCount;
  final double totalDamage;
  final double totalWeightLoss;
  final int currentLevel;
  final int progressPercentage;
  final int nextLevelThreshold;
  final String rank;
  final double avgWeight;
  final double weightTrend;
  final double avgBodyFat;
  final double bodyFatTrend;
  final DateTime? lastRecordDate;
  final int daysTracked;

  RecordStatsModel({
    required this.recordsCount,
    required this.totalDamage,
    required this.totalWeightLoss,
    required this.currentLevel,
    required this.progressPercentage,
    required this.nextLevelThreshold,
    required this.rank,
    this.avgWeight = 0,
    this.weightTrend = 0,
    this.avgBodyFat = 0,
    this.bodyFatTrend = 0,
    this.lastRecordDate,
    this.daysTracked = 0,
  });

  static double _toDouble(dynamic value, {double fallback = 0}) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value) ?? fallback;
    return fallback;
  }

  static int _toInt(dynamic value, {int fallback = 0}) {
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value) ?? fallback;
    return fallback;
  }

  factory RecordStatsModel.fromJson(Map<String, dynamic> json) {
    final lastRecordRaw = json['lastRecordDate'];

    return RecordStatsModel(
      recordsCount: _toInt(json['recordsCount'] ?? json['totalRecords']),
      totalDamage: _toDouble(json['totalDamage']),
      totalWeightLoss: _toDouble(json['totalWeightLoss']),
      currentLevel: _toInt(json['currentLevel'], fallback: 1),
      progressPercentage: _toInt(json['progressPercentage']),
      nextLevelThreshold: _toInt(json['nextLevelThreshold']),
      rank: (json['rank'] as String?) ?? 'Recruta',
      avgWeight: _toDouble(json['avgWeight']),
      weightTrend: _toDouble(json['weightTrend']),
      avgBodyFat: _toDouble(json['avgBodyFat']),
      bodyFatTrend: _toDouble(json['bodyFatTrend']),
      lastRecordDate: lastRecordRaw is String && lastRecordRaw.isNotEmpty
          ? DateTime.tryParse(lastRecordRaw)
          : null,
      daysTracked: _toInt(json['daysTracked']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'recordsCount': recordsCount,
      'totalDamage': totalDamage,
      'totalWeightLoss': totalWeightLoss,
      'currentLevel': currentLevel,
      'progressPercentage': progressPercentage,
      'nextLevelThreshold': nextLevelThreshold,
      'rank': rank,
      'avgWeight': avgWeight,
      'weightTrend': weightTrend,
      'avgBodyFat': avgBodyFat,
      'bodyFatTrend': bodyFatTrend,
      'lastRecordDate': lastRecordDate?.toIso8601String(),
      'daysTracked': daysTracked,
    };
  }
}
