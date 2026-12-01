import '../models/record_model.dart';
import '../models/claim_model.dart';
import '../models/domain_models.dart';
import '../network/clinical_api.dart';

/// Abstract contract used by the UI/business layer.  We can swap the
/// implementation (mock vs real HTTP) without touching callers.
abstract class ClinicalRepository {
  // Plans
  Future<PlanModel> createPlan(PlanModel plan);
  Future<List<PlanModel>> listPlans();
  Future<PlanModel> getPlanById(String planId);
  Future<PlanUpgradeRequestModel?> getPendingUpgradeRequest();
  Future<PlanUpgradeRequestModel> requestPlanUpgrade(String targetPlanId);

  // Tenants
  Future<TenantModel> createTenant(TenantModel tenant);
  Future<List<TenantModel>> listTenants();
  Future<TenantModel> getTenantById(String tenantId);
  Future<void> activateTenant(String tenantId);
  Future<void> updateTenantContactEmail(String tenantId, String email);

  // Staff
  Future<StaffModel> createOwnerStaff(StaffModel staff);
  Future<StaffModel?> getMyStaffContext();
  Future<Map<String, dynamic>> createStaffInvitation(Map<String, dynamic> data);
  Future<List<Map<String, dynamic>>> listPendingInvitations();
  Future<Map<String, dynamic>> acceptStaffInvitation(String token);
  Future<List<StaffModel>> listStaff();
  Future<void> updateStaff(String staffId, Map<String, dynamic> updates);
  Future<void> changeStaffStatus(String staffId, String status);
  Future<List<Map<String, dynamic>>> listStaffAuditLogs();
  Future<void> revokeStaffInvitation(String invitationId);
  Future<void> cleanupExpiredInvitations();

  // Patients
  Future<PatientModel> createPatient(PatientModel patient);
  Future<PatientModel> getPatientById(String patientId);
  Future<List<PatientModel>> listPatients();
  Future<void> updatePatientProfile(
    String patientId, {
    String? initialGoals,
    String? symptoms,
    String? pathologies,
    String? medicalNotes,
  });
  Future<void> updatePatientContactEmail(String patientId, String email);

  // Task Templates
  Future<TaskTemplateModel> createTaskTemplate(TaskTemplateModel template);
  Future<List<TaskTemplateModel>> listTaskTemplates();

  // Task Assignments
  Future<TaskAssignmentModel> assignTaskTemplate(
    String templateId,
    String patientId,
    DateTime dueDate,
  );
  Future<void> bulkAssignTaskTemplate(
    String templateId,
    List<String> patientIds,
    DateTime dueDate,
  );

  // Patient Tasks
  Future<List<TaskAssignmentModel>> listMyTasks();
  Future<List<TaskAssignmentModel>> listTodayTasks();
  Future<TaskAssignmentModel> getTaskById(String assignmentId);
  Future<void> completeTask(String assignmentId);
  Future<List<TaskRankingModel>> getTasksRanking();
  Future<List<TaskRankingModel>> getDetailedTasksRanking();

  // Records
  Future<RecordModel> createRecord(RecordModel record);
  Future<List<RecordModel>> getMyRecords();
  Future<Map<String, dynamic>> getRecordStats();
  Future<List<Map<String, dynamic>>> getPatientRecordsForDoctor(
    String patientId,
  );
  Future<void> updateLastRecord(
    String recordId,
    String patientId,
    Map<String, dynamic> data,
  );
  Future<Map<String, dynamic>> createClinicalNote(Map<String, dynamic> data);
  Future<List<Map<String, dynamic>>> getPatientClinicalNotes(String patientId);
  Future<Map<String, dynamic>> updateClinicalNote(
    String noteId,
    Map<String, dynamic> data,
  );

  // Rewards
  Future<RewardModel> createReward(RewardModel reward);
  Future<List<RewardModel>> listRewards();
  Future<Map<String, dynamic>> claimReward(String rewardId);

  // Dashboard
  Future<DashboardOverviewModel> getDashboardOverview();
  Future<List<InactivePatientModel>> getDashboardInactivePatients();
  Future<List<ClaimModel>> getDashboardRecentClaims();

  // Game
  Future<PlayerStatsModel> getPlayerStats();

  // Social
  Future<List<SocialFeedItemModel>> getSocialFeed();
}

/// Implementation that delegates to [ClinicalApi] and reads the token from
/// the provided callback (typically an auth provider).
class ApiClinicalRepository implements ClinicalRepository {
  final ClinicalApi _api;

  ApiClinicalRepository(this._api);

  // ============= Plans =============
  @override
  Future<PlanModel> createPlan(PlanModel plan) => _api.createPlan(plan);

  @override
  Future<List<PlanModel>> listPlans() => _api.listPlans();

  @override
  Future<PlanModel> getPlanById(String planId) => _api.getPlanById(planId);

  @override
  Future<PlanUpgradeRequestModel?> getPendingUpgradeRequest() =>
      _api.getPendingUpgradeRequest();

  @override
  Future<PlanUpgradeRequestModel> requestPlanUpgrade(String targetPlanId) =>
      _api.requestPlanUpgrade(targetPlanId);

  // ============= Tenants =============
  @override
  Future<TenantModel> createTenant(TenantModel tenant) =>
      _api.createTenant(tenant);

  @override
  Future<List<TenantModel>> listTenants() => _api.listTenants();

  @override
  Future<TenantModel> getTenantById(String tenantId) =>
      _api.getTenantById(tenantId);

  @override
  Future<void> activateTenant(String tenantId) => _api.activateTenant(tenantId);

  @override
  Future<void> updateTenantContactEmail(String tenantId, String email) =>
      _api.updateTenantContactEmail(tenantId, email);

  // ============= Staff =============
  @override
  Future<StaffModel> createOwnerStaff(StaffModel staff) =>
      _api.createOwnerStaff(staff);

  @override
  Future<StaffModel?> getMyStaffContext() => _api.getMyStaffContext();

  @override
  Future<Map<String, dynamic>> createStaffInvitation(
    Map<String, dynamic> data,
  ) => _api.createStaffInvitation(data);

  @override
  Future<List<Map<String, dynamic>>> listPendingInvitations() =>
      _api.listPendingInvitations();

  @override
  Future<Map<String, dynamic>> acceptStaffInvitation(String token) =>
      _api.acceptStaffInvitation(token);

  @override
  Future<List<StaffModel>> listStaff() => _api.listStaff();

  @override
  Future<void> updateStaff(String staffId, Map<String, dynamic> updates) =>
      _api.updateStaff(staffId, updates);

  @override
  Future<void> changeStaffStatus(String staffId, String status) =>
      _api.changeStaffStatus(staffId, status);

  @override
  Future<List<Map<String, dynamic>>> listStaffAuditLogs() =>
      _api.listStaffAuditLogs();

  @override
  Future<void> revokeStaffInvitation(String invitationId) =>
      _api.revokeStaffInvitation(invitationId);

  @override
  Future<void> cleanupExpiredInvitations() => _api.cleanupExpiredInvitations();

  // ============= Patients =============
  @override
  Future<PatientModel> createPatient(PatientModel patient) =>
      _api.createPatient(patient);

  @override
  Future<PatientModel> getPatientById(String patientId) =>
      _api.getPatientById(patientId);

  @override
  Future<List<PatientModel>> listPatients() => _api.listPatients();

  @override
  Future<void> updatePatientProfile(
    String patientId, {
    String? initialGoals,
    String? symptoms,
    String? pathologies,
    String? medicalNotes,
  }) {
    final profile = <String, dynamic>{
      if (initialGoals != null) 'initialGoals': initialGoals,
      if (symptoms != null) 'symptoms': symptoms,
      if (pathologies != null) 'pathologies': pathologies,
      if (medicalNotes != null) 'medicalNotes': medicalNotes,
    };
    return _api.updatePatientProfile(patientId, profile);
  }

  @override
  Future<void> updatePatientContactEmail(String patientId, String email) =>
      _api.updatePatientContactEmail(patientId, email);

  // ============= Task Templates =============
  @override
  Future<TaskTemplateModel> createTaskTemplate(TaskTemplateModel template) =>
      _api.createTaskTemplate(template);

  @override
  Future<List<TaskTemplateModel>> listTaskTemplates() =>
      _api.listTaskTemplates();

  // ============= Task Assignments =============
  @override
  Future<TaskAssignmentModel> assignTaskTemplate(
    String templateId,
    String patientId,
    DateTime dueDate,
  ) => _api.assignTaskTemplate(templateId, patientId, dueDate);

  @override
  Future<void> bulkAssignTaskTemplate(
    String templateId,
    List<String> patientIds,
    DateTime dueDate,
  ) => _api.bulkAssignTaskTemplate(templateId, patientIds, dueDate);

  // ============= Patient Tasks =============
  @override
  Future<List<TaskAssignmentModel>> listMyTasks() => _api.listMyTasks();

  @override
  Future<List<TaskAssignmentModel>> listTodayTasks() => _api.listTodayTasks();

  @override
  Future<TaskAssignmentModel> getTaskById(String assignmentId) =>
      _api.getTaskById(assignmentId);

  @override
  Future<void> completeTask(String assignmentId) =>
      _api.completeTask(assignmentId);

  @override
  Future<List<TaskRankingModel>> getTasksRanking() => _api.getTasksRanking();

  @override
  Future<List<TaskRankingModel>> getDetailedTasksRanking() =>
      _api.getDetailedTasksRanking();

  // ============= Records =============
  @override
  Future<RecordModel> createRecord(RecordModel record) =>
      _api.createRecord(record);

  @override
  Future<List<RecordModel>> getMyRecords() => _api.getMyRecords();

  @override
  Future<Map<String, dynamic>> getRecordStats() => _api.getRecordStats();

  @override
  Future<List<Map<String, dynamic>>> getPatientRecordsForDoctor(
    String patientId,
  ) => _api.getPatientRecordsForDoctor(patientId);

  @override
  Future<void> updateLastRecord(
    String recordId,
    String patientId,
    Map<String, dynamic> data,
  ) => _api.updateLastRecord(recordId, patientId, data);

  @override
  Future<Map<String, dynamic>> createClinicalNote(Map<String, dynamic> data) =>
      _api.createClinicalNote(data);

  @override
  Future<List<Map<String, dynamic>>> getPatientClinicalNotes(
    String patientId,
  ) => _api.getPatientClinicalNotes(patientId);

  @override
  Future<Map<String, dynamic>> updateClinicalNote(
    String noteId,
    Map<String, dynamic> data,
  ) => _api.updateClinicalNote(noteId, data);

  // ============= Rewards =============
  @override
  Future<RewardModel> createReward(RewardModel reward) =>
      _api.createReward(reward);

  @override
  Future<List<RewardModel>> listRewards() => _api.listRewards();

  @override
  Future<Map<String, dynamic>> claimReward(String rewardId) =>
      _api.claimReward(rewardId);

  // ============= Dashboard =============
  @override
  Future<DashboardOverviewModel> getDashboardOverview() =>
      _api.getDashboardOverview();

  @override
  Future<List<InactivePatientModel>> getDashboardInactivePatients() =>
      _api.getDashboardInactivePatients();

  @override
  Future<List<ClaimModel>> getDashboardRecentClaims() =>
      _api.getDashboardRecentClaims();

  // ============= Game =============
  @override
  Future<PlayerStatsModel> getPlayerStats() => _api.getPlayerStats();

  // ============= Social =============
  @override
  Future<List<SocialFeedItemModel>> getSocialFeed() => _api.getSocialFeed();
}

/// Provides the JWT token to the repository.
abstract class TokenProvider {
  String getToken();
}
