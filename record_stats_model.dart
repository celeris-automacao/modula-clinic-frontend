class RecordStatsModel {
  final double avgWeight;
  final double weightTrend; // positive = gaining weight, negative = losing
  final double avgBodyFat;
  final double bodyFatTrend;
  final int totalRecords;
  final DateTime? lastRecordDate;
  final int daysTracked;

  RecordStatsModel({
    required this.avgWeight,
    required this.weightTrend,
    required this.avgBodyFat,
    required this.bodyFatTrend,
    required this.totalRecords,
    this.lastRecordDate,
    required this.daysTracked,
  });

  factory RecordStatsModel.fromJson(Map<String, dynamic> json) {
    return RecordStatsModel(
      avgWeight: (json['avgWeight'] as num).toDouble(),
      weightTrend: (json['weightTrend'] as num).toDouble(),
      avgBodyFat: (json['avgBodyFat'] as num).toDouble(),
      bodyFatTrend: (json['bodyFatTrend'] as num).toDouble(),
      totalRecords: json['totalRecords'] as int,
      lastRecordDate: json['lastRecordDate'] != null ? DateTime.parse(json['lastRecordDate']) : null,
      daysTracked: json['daysTracked'] as int,
    );
  }
}