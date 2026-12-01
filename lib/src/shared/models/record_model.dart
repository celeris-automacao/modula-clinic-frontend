class RecordModel {
  final String? id;
  final String? patientId;
  final double weight;
  final double skeletalMuscleMass;
  final double bodyFatMass;
  final double percentBodyFat;
  final int visceralFatLevel;
  final int basalMetabolicRate;
  final DateTime? createdAt;

  RecordModel({
    this.id,
    this.patientId,
    required this.weight,
    required this.skeletalMuscleMass,
    required this.bodyFatMass,
    required this.percentBodyFat,
    required this.visceralFatLevel,
    required this.basalMetabolicRate,
    this.createdAt,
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

  factory RecordModel.fromJson(Map<String, dynamic> json) {
    final bodyFatMass = _toDouble(json['bodyFatMass']);
    final weight = _toDouble(json['weight']);
    final skeletalMuscleMass = _toDouble(json['skeletalMuscleMass']);

    return RecordModel(
      id: json['id'] as String?,
      patientId: json['patientId'] as String?,
      weight: weight,
      skeletalMuscleMass: skeletalMuscleMass,
      bodyFatMass: bodyFatMass,
      percentBodyFat: _toDouble(
        json['percentBodyFat'],
        fallback: bodyFatMass,
      ),
      visceralFatLevel: _toInt(json['visceralFatLevel']),
      basalMetabolicRate: _toInt(json['basalMetabolicRate']),
      createdAt: (json['createdAt'] ?? json['recordedAt']) != null
          ? DateTime.parse((json['createdAt'] ?? json['recordedAt']) as String)
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (patientId != null) 'patientId': patientId,
      'weight': weight,
      'skeletalMuscleMass': skeletalMuscleMass,
      'bodyFatMass': bodyFatMass,
      'percentBodyFat': percentBodyFat,
      'visceralFatLevel': visceralFatLevel,
      'basalMetabolicRate': basalMetabolicRate,
    };
  }
}
