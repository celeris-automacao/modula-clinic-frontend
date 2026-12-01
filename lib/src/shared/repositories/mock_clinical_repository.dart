import 'clinical_repository.dart';
import '../models/domain_models.dart';
import '../models/record_model.dart';
import '../models/claim_model.dart';

/// DEPRECATED: Mock repository kept for backwards compatibility.
/// Use the real API implementation (ApiClinicalRepository) instead.
/// All methods throw UnimplementedError to encourage migration to real API.
class MockClinicalRepository implements ClinicalRepository {
  MockClinicalRepository({String? token, String? baseUrl});

  @override
  Future<PlanModel> createPlan(PlanModel plan) => throw UnimplementedError();

  @override
  Future<List<PlanModel>> listPlans() => throw UnimplementedError();

  @override
  Future<PlanModel> getPlanById(String planId) => throw UnimplementedError();

  @override
  Future<PlanUpgradeRequestModel?> getPendingUpgradeRequest() =>
      throw UnimplementedError();

  @override
  Future<PlanUpgradeRequestModel> requestPlanUpgrade(String targetPlanId) =>
      throw UnimplementedError();

  @override
  Future<TenantModel> createTenant(TenantModel tenant) =>
      throw UnimplementedError();

  @override
  Future<List<TenantModel>> listTenants() => throw UnimplementedError();

  @override
  Future<TenantModel> getTenantById(String tenantId) =>
      throw UnimplementedError();

  @override
  Future<void> activateTenant(String tenantId) => throw UnimplementedError();

  @override
  Future<void> updateTenantContactEmail(String tenantId, String email) =>
      throw UnimplementedError();

  @override
  Future<StaffModel> createOwnerStaff(StaffModel staff) =>
      throw UnimplementedError();

  @override
  Future<StaffModel> getMyStaffContext() => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> createStaffInvitation(
    Map<String, dynamic> data,
  ) => throw UnimplementedError();

  @override
  Future<List<Map<String, dynamic>>> listPendingInvitations() =>
      throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> acceptStaffInvitation(String token) =>
      throw UnimplementedError();

  @override
  Future<List<StaffModel>> listStaff() => throw UnimplementedError();

  @override
  Future<void> updateStaff(String staffId, Map<String, dynamic> updates) =>
      throw UnimplementedError();

  @override
  Future<void> changeStaffStatus(String staffId, String status) =>
      throw UnimplementedError();

  @override
  Future<List<Map<String, dynamic>>> listStaffAuditLogs() =>
      throw UnimplementedError();

  @override
  Future<void> revokeStaffInvitation(String invitationId) =>
      throw UnimplementedError();

  @override
  Future<void> cleanupExpiredInvitations() => throw UnimplementedError();

  @override
  Future<PatientModel> createPatient(PatientModel patient) =>
      throw UnimplementedError();

  @override
  Future<PatientModel> getPatientById(String patientId) =>
      throw UnimplementedError();

  @override
  Future<List<PatientModel>> listPatients() => throw UnimplementedError();

  @override
  Future<void> updatePatientProfile(
    String patientId, {
    String? initialGoals,
    String? symptoms,
    String? pathologies,
    String? medicalNotes,
  }) => throw UnimplementedError();

  @override
  Future<void> updatePatientContactEmail(String patientId, String email) =>
      throw UnimplementedError();

  @override
  Future<TaskTemplateModel> createTaskTemplate(TaskTemplateModel template) =>
      throw UnimplementedError();

  @override
  Future<List<TaskTemplateModel>> listTaskTemplates() =>
      throw UnimplementedError();

  @override
  Future<TaskAssignmentModel> assignTaskTemplate(
    String templateId,
    String patientId,
    DateTime dueDate,
  ) => throw UnimplementedError();

  @override
  Future<void> bulkAssignTaskTemplate(
    String patientId,
    List<String> templateIds,
    DateTime dueDate,
  ) => throw UnimplementedError();

  Future<List<dynamic>> listTasks() => throw UnimplementedError();

  Future<List<dynamic>> getTodayTasks() => throw UnimplementedError();
  @override
  Future<void> completeTask(String taskId) => throw UnimplementedError();

  Future<List<TaskRankingModel>> getTaskRanking() => throw UnimplementedError();

  Future<List<TaskRankingModel>> getTaskRankingDetailed() =>
      throw UnimplementedError();

  @override
  Future<RecordModel> createRecord(RecordModel record) =>
      throw UnimplementedError();

  @override
  Future<List<RecordModel>> getMyRecords() => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> getRecordStats() => throw UnimplementedError();

  @override
  Future<List<Map<String, dynamic>>> getPatientRecordsForDoctor(
    String patientId,
  ) => throw UnimplementedError();

  @override
  Future<void> updateLastRecord(
    String recordId,
    String patientId,
    Map<String, dynamic> data,
  ) => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> createClinicalNote(Map<String, dynamic> data) =>
      throw UnimplementedError();

  @override
  Future<List<Map<String, dynamic>>> getPatientClinicalNotes(
    String patientId,
  ) => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> updateClinicalNote(
    String noteId,
    Map<String, dynamic> data,
  ) => throw UnimplementedError();

  Future<RewardModel> getReward(String rewardId) => throw UnimplementedError();

  @override
  Future<List<RewardModel>> listRewards() => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> claimReward(String rewardId) =>
      throw UnimplementedError();

  Future<List<dynamic>> getRewardClaims() => throw UnimplementedError();

  Future<List<dynamic>> getRecentClaims() => throw UnimplementedError();

  @override
  Future<DashboardOverviewModel> getDashboardOverview() =>
      throw UnimplementedError();

  Future<List<InactivePatientModel>> getInactivePatients() =>
      throw UnimplementedError();

  @override
  Future<RewardModel> createReward(RewardModel reward) =>
      throw UnimplementedError();

  @override
  Future<List<InactivePatientModel>> getDashboardInactivePatients() =>
      throw UnimplementedError();

  @override
  Future<List<ClaimModel>> getDashboardRecentClaims() =>
      throw UnimplementedError();

  @override
  Future<List<TaskRankingModel>> getDetailedTasksRanking() =>
      throw UnimplementedError();

  @override
  Future<List<TaskAssignmentModel>> listMyTasks() => throw UnimplementedError();

  @override
  Future<TaskAssignmentModel> getTaskById(String assignmentId) =>
      throw UnimplementedError();

  @override
  Future<List<TaskRankingModel>> getTasksRanking() =>
      throw UnimplementedError();

  @override
  Future<PlayerStatsModel> getPlayerStats() => throw UnimplementedError();

  @override
  Future<List<SocialFeedItemModel>> getSocialFeed() =>
      throw UnimplementedError();

  @override
  Future<List<TaskAssignmentModel>> listTodayTasks() =>
      throw UnimplementedError();
}
