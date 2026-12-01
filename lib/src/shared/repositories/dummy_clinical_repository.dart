import 'clinical_repository.dart';
import '../models/domain_models.dart';
import '../models/record_model.dart';
import '../models/claim_model.dart';

class DummyClinicalRepository implements ClinicalRepository {
  @override
  Future<PlanModel> createPlan(PlanModel plan) async => plan;
  @override
  Future<List<PlanModel>> listPlans() async => [];
  @override
  Future<PlanModel> getPlanById(String planId) async => PlanModel(
    id: planId,
    name: 'Mock Plan',
    code: 'MOCK',
    description: 'Mock',
    maxStaff: 10,
    maxPatients: 100,
    monthlyPrice: 9900,
    isActive: true,
  );
  @override
  Future<PlanUpgradeRequestModel?> getPendingUpgradeRequest() async => null;
  @override
  Future<PlanUpgradeRequestModel> requestPlanUpgrade(
    String targetPlanId,
  ) async => PlanUpgradeRequestModel(
    id: 'upr-1',
    tenantId: 't1',
    currentPlanId: 'starter',
    targetPlanId: targetPlanId,
    status: 'pending',
  );

  @override
  Future<TenantModel> createTenant(TenantModel tenant) async => tenant;
  @override
  Future<List<TenantModel>> listTenants() async => [];
  @override
  Future<TenantModel> getTenantById(String tenantId) async => TenantModel(
    id: tenantId,
    name: 'Mock Tenant',
    legalName: 'Mock LTDA',
    cnpj: '00',
    responsibleName: 'Ana',
    responsibleEmail: 'a@a.com',
    responsiblePhone: '11',
    planId: '1',
    address: AddressModel(
      zipCode: '00',
      street: 'A',
      number: '1',
      neighborhood: 'B',
      city: 'C',
      state: 'D',
      country: 'E',
    ),
    status: 'active',
  );
  @override
  Future<void> activateTenant(String tenantId) async {}
  @override
  Future<void> updateTenantContactEmail(String tenantId, String email) async {}

  @override
  Future<StaffModel> createOwnerStaff(StaffModel staff) async => staff;
  @override
  Future<StaffModel> getMyStaffContext() async => StaffModel(
    id: '1',
    userId: '1',
    name: 'Dr. Pedro Endócrino',
    document: '000',
    email: 'doc@demo.com',
    phone: '00',
    professionalType: 'Doctor',
    specialty: 'Endocrino',
    role: 'admin',
    licenseNumber: 'CRM',
    status: 'active',
  );
  @override
  Future<Map<String, dynamic>> createStaffInvitation(
    Map<String, dynamic> data,
  ) async => {};
  @override
  Future<List<Map<String, dynamic>>> listPendingInvitations() async => [];
  @override
  Future<Map<String, dynamic>> acceptStaffInvitation(String token) async => {};
  @override
  Future<List<StaffModel>> listStaff() async => [];
  @override
  Future<void> updateStaff(
    String staffId,
    Map<String, dynamic> updates,
  ) async {}
  @override
  Future<void> changeStaffStatus(String staffId, String status) async {}
  @override
  Future<List<Map<String, dynamic>>> listStaffAuditLogs() async => [];
  @override
  Future<void> revokeStaffInvitation(String invitationId) async {}
  @override
  Future<void> cleanupExpiredInvitations() async {}
  @override
  Future<PatientModel> createPatient(PatientModel patient) async => patient;
  @override
  Future<PatientModel> getPatientById(String patientId) async => PatientModel(
    id: patientId,
    supabaseId: '1',
    name: 'Mock Patient',
    email: 'pat@demo.com',
    phone: '00',
    document: '00',
    gender: 'M',
    birthDate: '2000-01-01',
  );
  @override
  Future<List<PatientModel>> listPatients() async => [
    PatientModel(
      id: '1',
      supabaseId: 'uuid',
      name: 'João Paciente',
      email: 'joao@demo.com',
      phone: '11999',
      document: '111',
      gender: 'Masculino',
      birthDate: '1990-01-01',
    ),
  ];
  @override
  Future<void> updatePatientProfile(
    String patientId, {
    String? initialGoals,
    String? symptoms,
    String? pathologies,
    String? medicalNotes,
  }) async {}
  @override
  Future<void> updatePatientContactEmail(
    String patientId,
    String email,
  ) async {}

  @override
  Future<TaskTemplateModel> createTaskTemplate(
    TaskTemplateModel template,
  ) async => template;
  @override
  Future<List<TaskTemplateModel>> listTaskTemplates() async => [];
  @override
  Future<TaskAssignmentModel> assignTaskTemplate(
    String templateId,
    String patientId,
    DateTime dueDate,
  ) async => TaskAssignmentModel(
    id: '1',
    templateId: templateId,
    patientId: patientId,
    title: 'Mock',
    description: 'Mock',
    taskType: 'mock',
    xpReward: 10,
    dueDate: dueDate,
    isCompleted: false,
  );
  @override
  Future<void> bulkAssignTaskTemplate(
    String patientId,
    List<String> templateIds,
    DateTime dueDate,
  ) async {}

  Future<List<dynamic>> listTasks() async => [];
  Future<List<dynamic>> getTodayTasks() async => [];
  @override
  Future<void> completeTask(String taskId) async {}

  Future<List<TaskRankingModel>> getTaskRanking() async => [];
  Future<List<TaskRankingModel>> getTaskRankingDetailed() async => [];
  @override
  Future<List<TaskRankingModel>> getDetailedTasksRanking() async => [];
  @override
  Future<List<TaskAssignmentModel>> listMyTasks() async => [];
  @override
  Future<List<TaskRankingModel>> getTasksRanking() async => [];
  @override
  Future<TaskAssignmentModel> getTaskById(String assignmentId) async =>
      TaskAssignmentModel(
        id: assignmentId,
        templateId: 't1',
        patientId: 'p1',
        title: 'Mock Task',
        description: 'Mock Description',
        taskType: 'workout',
        xpReward: 50,
        dueDate: DateTime.now(),
        isCompleted: false,
      );
  @override
  Future<List<TaskAssignmentModel>> listTodayTasks() async => [
    TaskAssignmentModel(
      id: '1',
      templateId: 't1',
      patientId: 'p1',
      title: 'Beber Água 2L',
      description: 'Manter hidratação',
      taskType: 'nutrition',
      xpReward: 50,
      dueDate: DateTime.now(),
      isCompleted: false,
    ),
  ];

  @override
  Future<RecordModel> createRecord(RecordModel record) async => record;
  @override
  Future<List<RecordModel>> getMyRecords() async => [];
  @override
  Future<Map<String, dynamic>> getRecordStats() async => {
    "avgWeight": 80.0,
    "weightTrend": -1.5,
    "avgBodyFat": 25.0,
    "bodyFatTrend": -2.0,
    "totalRecords": 10,
    "daysTracked": 30,
  };
  @override
  Future<List<Map<String, dynamic>>> getPatientRecordsForDoctor(
    String patientId,
  ) async => [];
  @override
  Future<void> updateLastRecord(
    String recordId,
    String patientId,
    Map<String, dynamic> data,
  ) async {}
  @override
  Future<Map<String, dynamic>> createClinicalNote(
    Map<String, dynamic> data,
  ) async => data;
  @override
  Future<List<Map<String, dynamic>>> getPatientClinicalNotes(
    String patientId,
  ) async => [];
  @override
  Future<Map<String, dynamic>> updateClinicalNote(
    String noteId,
    Map<String, dynamic> data,
  ) async => data;

  Future<RewardModel> getReward(String rewardId) async => RewardModel(
    id: rewardId,
    title: 'Mock',
    description: 'Mock',
    requiredDamage: 10,
    goldCost: 10,
    badgeIcon: 'icon',
    isActive: true,
    unlocked: false,
    claimed: false,
    progress: 0,
  );
  @override
  Future<List<RewardModel>> listRewards() async => [];
  @override
  Future<RewardModel> createReward(RewardModel reward) async => reward;
  @override
  Future<Map<String, dynamic>> claimReward(String rewardId) async => {};
  Future<List<dynamic>> getRewardClaims() async => [];
  Future<List<dynamic>> getRecentClaims() async => [];

  @override
  Future<DashboardOverviewModel> getDashboardOverview() async =>
      DashboardOverviewModel(
        totalPatients: 50,
        activePatients: 45,
        tasksCompleted: 150,
        avgEngagementRate: 85.5,
        activeToday: 40,
        recentAchievements: const [],
        ranking: const [],
      );
  Future<List<InactivePatientModel>> getInactivePatients() async => [];
  @override
  Future<List<InactivePatientModel>> getDashboardInactivePatients() async => [];
  @override
  Future<List<ClaimModel>> getDashboardRecentClaims() async => [];

  @override
  Future<PlayerStatsModel> getPlayerStats() async => PlayerStatsModel(
    totalXp: 1500,
    level: 5,
    completedTasks: 20,
    gold: 300,
    nextLevelXp: 2000,
    totalDamageDealt: 10000,
  );
  @override
  Future<List<SocialFeedItemModel>> getSocialFeed() async => [
    SocialFeedItemModel(
      id: '1',
      userId: '1',
      username: 'João Paciente',
      message: 'Completou a meta de água!',
      xpGain: 50,
      createdAt: DateTime.now(),
    ),
  ];
}
