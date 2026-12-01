class AddressModel {
  final String zipCode;
  final String street;
  final String number;
  final String neighborhood;
  final String city;
  final String state;
  final String country;

  AddressModel({
    required this.zipCode,
    required this.street,
    required this.number,
    required this.neighborhood,
    required this.city,
    required this.state,
    required this.country,
  });

  factory AddressModel.fromJson(Map<String, dynamic> json) {
    return AddressModel(
      zipCode: json['zipCode'] as String,
      street: json['street'] as String,
      number: json['number'] as String,
      neighborhood: json['neighborhood'] as String,
      city: json['city'] as String,
      state: json['state'] as String,
      country: json['country'] as String,
    );
  }

  Map<String, dynamic> toJson() => {
    'zipCode': zipCode,
    'street': street,
    'number': number,
    'neighborhood': neighborhood,
    'city': city,
    'state': state,
    'country': country,
  };
}

class PlanModel {
  final String id;
  final String name;
  final String code;
  final String description;
  final int maxStaff;
  final int maxPatients;
  final double monthlyPrice;
  final bool isActive;
  final DateTime? createdAt;

  PlanModel({
    required this.id,
    required this.name,
    required this.code,
    required this.description,
    required this.maxStaff,
    required this.maxPatients,
    required this.monthlyPrice,
    required this.isActive,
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

  factory PlanModel.fromJson(Map<String, dynamic> json) {
    return PlanModel(
      id: json['id'] as String,
      name: json['name'] as String,
      code: json['code'] as String,
      description: json['description'] as String,
      maxStaff: _toInt(json['maxStaff']),
      maxPatients: _toInt(json['maxPatients']),
      monthlyPrice: _toDouble(json['monthlyPrice']),
      isActive: json['isActive'] as bool,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }
}

class TenantModel {
  final String id;
  final String name;
  final String legalName;
  final String cnpj;
  final String responsibleName;
  final String responsibleEmail;
  final String responsiblePhone;
  final String planId;
  final AddressModel address;
  final String status;
  final DateTime? createdAt;

  TenantModel({
    required this.id,
    required this.name,
    required this.legalName,
    required this.cnpj,
    required this.responsibleName,
    required this.responsibleEmail,
    required this.responsiblePhone,
    required this.planId,
    required this.address,
    required this.status,
    this.createdAt,
  });

  factory TenantModel.fromJson(Map<String, dynamic> json) {
    return TenantModel(
      id: json['id'] as String,
      name: json['name'] as String,
      legalName: json['legalName'] as String,
      cnpj: json['cnpj'] as String,
      responsibleName: json['responsibleName'] as String,
      responsibleEmail: json['responsibleEmail'] as String,
      responsiblePhone: json['responsiblePhone'] as String,
      planId: json['planId'] as String,
      address: AddressModel.fromJson(json['address'] as Map<String, dynamic>),
      status: json['status'] as String? ?? 'pending',
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }
}

class StaffModel {
  final String id;
  final String userId;
  final String name;
  final String document;
  final String email;
  final String phone;
  final String professionalType;
  final String specialty;
  final String role;
  final String? roleLabel;
  final String licenseNumber;
  final String status;
  final double? privateConsultationPrice;
  final DateTime? createdAt;

  StaffModel({
    required this.id,
    required this.userId,
    required this.name,
    required this.document,
    required this.email,
    required this.phone,
    required this.professionalType,
    required this.specialty,
    required this.role,
    this.roleLabel,
    required this.licenseNumber,
    required this.status,
    this.privateConsultationPrice,
    this.createdAt,
  });

  factory StaffModel.fromJson(Map<String, dynamic> json) {
    return StaffModel(
      id: json['id'] as String,
      userId: json['userId'] as String? ?? '',
      name: json['name'] as String? ?? '',
      document: json['document'] as String? ?? '',
      email: json['email'] as String? ?? '',
      phone: json['phone'] as String? ?? '',
      professionalType: json['professionalType'] as String? ?? '',
      specialty: json['specialty'] as String? ?? '',
      role: json['role'] as String? ?? '',
      roleLabel: json['roleLabel'] as String?,
      licenseNumber: json['licenseNumber'] as String? ?? '',
      status: json['status'] as String? ?? 'active',
      privateConsultationPrice: _toDouble(json['privateConsultationPrice']),
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'userId': userId,
    'name': name,
    'document': document,
    'email': email,
    'phone': phone,
    'professionalType': professionalType,
    'specialty': specialty,
    'role': role,
    'roleLabel': roleLabel,
    'licenseNumber': licenseNumber,
    'status': status,
    'privateConsultationPrice': privateConsultationPrice,
    'createdAt': createdAt?.toIso8601String(),
  };

  static double? _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value);
    return null;
  }
}

class PatientModel {
  final String id;
  final String supabaseId;
  final String name;
  final String email;
  final String phone;
  final String document;
  final String gender;
  final String birthDate;
  final AddressModel? address;
  final DateTime? createdAt;

  PatientModel({
    required this.id,
    required this.supabaseId,
    required this.name,
    required this.email,
    required this.phone,
    required this.document,
    required this.gender,
    required this.birthDate,
    this.address,
    this.createdAt,
  });

  factory PatientModel.fromJson(Map<String, dynamic> json) {
    final id = json['id'] as String? ?? '';
    final supabaseId = (json['supabaseId'] as String?) ?? id;
    return PatientModel(
      id: id,
      supabaseId: supabaseId,
      name: (json['name'] as String?) ?? '',
      email: (json['email'] as String?) ?? '',
      phone: (json['phone'] as String?) ?? '',
      document: (json['document'] as String?) ?? '',
      gender: (json['gender'] as String?) ?? '',
      birthDate: (json['birthDate'] as String?) ?? '',
      address: json['address'] != null
          ? AddressModel.fromJson(json['address'] as Map<String, dynamic>)
          : null,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }
}

class TaskTemplateModel {
  final String id;
  final String title;
  final String description;
  final String taskType;
  final int xpReward;
  final DateTime? createdAt;

  TaskTemplateModel({
    required this.id,
    required this.title,
    required this.description,
    required this.taskType,
    required this.xpReward,
    this.createdAt,
  });

  factory TaskTemplateModel.fromJson(Map<String, dynamic> json) {
    return TaskTemplateModel(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String,
      taskType: json['taskType'] as String,
      xpReward: json['xpReward'] as int,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }
}

class TaskAssignmentModel {
  final String id;
  final String templateId;
  final String patientId;
  final String title;
  final String description;
  final String taskType;
  final int xpReward;
  final DateTime dueDate;
  final bool isCompleted;
  final DateTime? completedAt;
  final DateTime? createdAt;

  TaskAssignmentModel({
    required this.id,
    required this.templateId,
    required this.patientId,
    required this.title,
    required this.description,
    required this.taskType,
    required this.xpReward,
    required this.dueDate,
    required this.isCompleted,
    this.completedAt,
    this.createdAt,
  });

  factory TaskAssignmentModel.fromJson(Map<String, dynamic> json) {
    final template = json['template'] as Map<String, dynamic>?;
    final rawStatus = json['status'] as String?;

    return TaskAssignmentModel(
      id: json['id'] as String,
      templateId: json['templateId'] as String,
      patientId: json['patientId'] as String,
      title: (json['title'] ?? template?['title'] ?? 'Tarefa') as String,
      description:
          (json['description'] ?? template?['description'] ?? '') as String,
      taskType:
          (json['taskType'] ?? template?['taskType'] ?? 'general') as String,
      xpReward: (json['xpReward'] ?? template?['xpReward'] ?? 0) as int,
      dueDate: DateTime.parse(json['dueDate'] as String),
      isCompleted:
          (json['isCompleted'] as bool?) ??
          rawStatus == 'completed' || json['completedAt'] != null,
      completedAt: json['completedAt'] != null
          ? DateTime.parse(json['completedAt'] as String)
          : null,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'] as String)
          : null,
    );
  }
}

class RewardModel {
  final String id;
  final String title;
  final String? description;
  final int requiredDamage;
  final int goldCost;
  final String badgeIcon;
  final bool isActive;
  final bool unlocked;
  final bool claimed;
  final int progress;
  final DateTime? createdAt;

  RewardModel({
    required this.id,
    required this.title,
    this.description,
    required this.requiredDamage,
    required this.goldCost,
    required this.badgeIcon,
    required this.isActive,
    required this.unlocked,
    required this.claimed,
    required this.progress,
    this.createdAt,
  });

  factory RewardModel.fromJson(Map<String, dynamic> json) {
    return RewardModel(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String?,
      requiredDamage: (json['requiredDamage'] as num?)?.toInt() ?? 0,
      goldCost: (json['goldCost'] as num?)?.toInt() ?? 0,
      badgeIcon: json['badgeIcon'] as String,
      isActive: json['isActive'] as bool? ?? true,
      unlocked: json['unlocked'] as bool? ?? false,
      claimed: json['claimed'] as bool? ?? false,
      progress: (json['progress'] as num?)?.toInt() ?? 0,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }
}

class TaskRankingModel {
  final String userId;
  final String username;
  final int position;
  final int totalXp;
  final int completedTasks;
  final int level;
  final int damage;

  TaskRankingModel({
    required this.userId,
    required this.username,
    required this.position,
    required this.totalXp,
    required this.completedTasks,
    required this.level,
    required this.damage,
  });

  factory TaskRankingModel.fromJson(Map<String, dynamic> json) {
    return TaskRankingModel(
      userId:
          (json['userId'] ?? json['id'] ?? 'ranking-${json['position']}')
              as String,
      username: (json['username'] ?? json['name'] ?? 'Jogador') as String,
      position: (json['position'] as num?)?.toInt() ?? 0,
      totalXp: ((json['totalXp'] ?? json['xp']) as num?)?.toInt() ?? 0,
      completedTasks:
          ((json['completedTasks'] ?? json['tasksCompleted']) as num?)
              ?.toInt() ??
          0,
      level: (json['level'] as num?)?.toInt() ?? 1,
      damage: (json['damage'] as num?)?.toInt() ?? 0,
    );
  }
}

class PlayerStatsModel {
  final int totalXp;
  final int level;
  final int completedTasks;
  final int gold;
  final int nextLevelXp;
  final int totalDamageDealt;
  final DateTime? lastTaskDate;

  PlayerStatsModel({
    required this.totalXp,
    required this.level,
    required this.completedTasks,
    required this.gold,
    required this.nextLevelXp,
    required this.totalDamageDealt,
    this.lastTaskDate,
  });

  factory PlayerStatsModel.fromJson(Map<String, dynamic> json) {
    return PlayerStatsModel(
      totalXp: ((json['totalXp'] ?? json['currentXp']) as num?)?.toInt() ?? 0,
      level: (json['level'] as num?)?.toInt() ?? 1,
      completedTasks: (json['completedTasks'] as num?)?.toInt() ?? 0,
      gold: (json['gold'] as num?)?.toInt() ?? 0,
      nextLevelXp: (json['nextLevelXp'] as num?)?.toInt() ?? 0,
      totalDamageDealt: (json['totalDamageDealt'] as num?)?.toInt() ?? 0,
      lastTaskDate: json['lastTaskDate'] != null
          ? DateTime.parse(json['lastTaskDate'])
          : null,
    );
  }
}

class DashboardOverviewModel {
  final int totalPatients;
  final int activePatients;
  final int tasksCompleted;
  final double avgEngagementRate;
  final int activeToday;
  final List<Map<String, dynamic>> recentAchievements;
  final List<Map<String, dynamic>> ranking;

  DashboardOverviewModel({
    required this.totalPatients,
    required this.activePatients,
    required this.tasksCompleted,
    required this.avgEngagementRate,
    required this.activeToday,
    required this.recentAchievements,
    required this.ranking,
  });

  static int _toInt(dynamic value, {int fallback = 0}) {
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value) ?? fallback;
    return fallback;
  }

  factory DashboardOverviewModel.fromJson(Map<String, dynamic> json) {
    final ranking = (json['ranking'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .toList();
    final recentAchievements =
        (json['recentAchievements'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .toList();
    final activeToday = _toInt(json['activeToday']);
    final totalPatients = _toInt(
      json['totalPatients'],
      fallback: ranking.length,
    );
    final activePatients = _toInt(
      json['activePatients'],
      fallback: activeToday,
    );
    final tasksCompleted = _toInt(
      json['tasksCompleted'],
      fallback: recentAchievements.length,
    );
    final avgEngagementRate =
        (json['avgEngagementRate'] as num?)?.toDouble() ??
        (totalPatients > 0 ? (activePatients / totalPatients) * 100 : 0.0);

    return DashboardOverviewModel(
      totalPatients: totalPatients,
      activePatients: activePatients,
      tasksCompleted: tasksCompleted,
      avgEngagementRate: avgEngagementRate,
      activeToday: activeToday,
      recentAchievements: recentAchievements,
      ranking: ranking,
    );
  }
}

class InactivePatientModel {
  final String id;
  final String name;
  final String email;
  final DateTime? lastActivity;
  final int daysSinceActivity;

  InactivePatientModel({
    required this.id,
    required this.name,
    required this.email,
    this.lastActivity,
    required this.daysSinceActivity,
  });

  factory InactivePatientModel.fromJson(Map<String, dynamic> json) {
    return InactivePatientModel(
      id: json['id'] as String,
      name: json['name'] as String,
      email: json['email'] as String,
      lastActivity: json['lastActivity'] != null
          ? DateTime.parse(json['lastActivity'])
          : null,
      daysSinceActivity: json['daysSinceActivity'] as int? ?? 0,
    );
  }
}

class SocialFeedItemModel {
  final String id;
  final String userId;
  final String username;
  final String message;
  final int xpGain;
  final DateTime? createdAt;

  SocialFeedItemModel({
    required this.id,
    required this.userId,
    required this.username,
    required this.message,
    required this.xpGain,
    this.createdAt,
  });

  factory SocialFeedItemModel.fromJson(Map<String, dynamic> json) {
    return SocialFeedItemModel(
      id: json['id'] as String,
      userId: json['userId'] as String,
      username: json['username'] as String,
      message: json['message'] as String,
      xpGain: json['xpGain'] as int? ?? 0,
      createdAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : null,
    );
  }
}

class PlanUpgradeRequestModel {
  final String id;
  final String tenantId;
  final String currentPlanId;
  final String targetPlanId;
  final String status;
  final DateTime? requestedAt;

  PlanUpgradeRequestModel({
    required this.id,
    required this.tenantId,
    required this.currentPlanId,
    required this.targetPlanId,
    required this.status,
    this.requestedAt,
  });

  factory PlanUpgradeRequestModel.fromJson(Map<String, dynamic> json) {
    return PlanUpgradeRequestModel(
      id: json['id'] as String,
      tenantId: json['tenantId'] ?? json['tenant_id'] as String,
      currentPlanId: json['currentPlanId'] ?? json['current_plan_id'] as String,
      targetPlanId: json['targetPlanId'] ?? json['target_plan_id'] as String,
      status: json['status'] as String,
      requestedAt: json['requestedAt'] != null || json['requested_at'] != null
          ? DateTime.parse(
              (json['requestedAt'] ?? json['requested_at']) as String,
            )
          : null,
    );
  }
}
