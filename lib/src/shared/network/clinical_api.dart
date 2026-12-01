import 'package:dio/dio.dart';
import '../models/record_model.dart';
import '../models/claim_model.dart';
import '../models/domain_models.dart';
import '../../core/constants/api_constants.dart';
import '../repositories/clinical_repository.dart';
import 'auth_interceptor.dart';

/// Low‑level HTTP client for the clinical backend covering all 12 resource
/// groups from the E2E collection. Consumers should use a repository
/// (see `clinical_repository.dart`) rather than talking to Dio directly.
class ClinicalApi {
  final Dio _dio;

  ClinicalApi(TokenProvider tokenProvider, {Dio? dio})
    : _dio = dio ?? Dio(BaseOptions(baseUrl: ApiConstants.baseUrl)) {
    _dio.interceptors.add(AuthInterceptor(tokenProvider));
  }

  // ============= Auth =============
  Future<String> login(String email, String password) async {
    final response = await _dio.post(
      '/auth/login',
      data: {'email': email, 'password': password},
    );
    return response.data['token'] as String;
  }

  // ============= Plans =============
  Future<PlanModel> createPlan(PlanModel plan) async {
    final resp = await _dio.post(
      '/plans',
      data: {
        'name': plan.name,
        'code': plan.code,
        'description': plan.description,
        'maxStaff': plan.maxStaff,
        'maxPatients': plan.maxPatients,
        'monthlyPrice': plan.monthlyPrice,
        'isActive': plan.isActive,
      },
    );
    return PlanModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<List<PlanModel>> listPlans() async {
    final resp = await _dio.get('/plans');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => PlanModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<PlanModel> getPlanById(String planId) async {
    final resp = await _dio.get('/plans/$planId');
    return PlanModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<PlanUpgradeRequestModel?> getPendingUpgradeRequest() async {
    try {
      final resp = await _dio.get('/plans/upgrade-request/pending');
      if (resp.data == null) return null;
      return PlanUpgradeRequestModel.fromJson(
        resp.data as Map<String, dynamic>,
      );
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) return null;
      rethrow;
    }
  }

  Future<PlanUpgradeRequestModel> requestPlanUpgrade(
    String targetPlanId,
  ) async {
    final resp = await _dio.post(
      '/plans/upgrade-request',
      data: {'targetPlanId': targetPlanId},
    );
    return PlanUpgradeRequestModel.fromJson(resp.data as Map<String, dynamic>);
  }

  // ============= Tenants =============
  Future<TenantModel> createTenant(TenantModel tenant) async {
    final resp = await _dio.post('/tenants', data: tenant);
    return TenantModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<List<TenantModel>> listTenants() async {
    final resp = await _dio.get('/tenants');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => TenantModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<TenantModel> getTenantById(String tenantId) async {
    final resp = await _dio.get('/tenants/$tenantId');
    return TenantModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<void> activateTenant(String tenantId) async {
    await _dio.patch('/tenants/$tenantId/status', data: {'status': 'active'});
  }

  Future<void> updateTenantContactEmail(String tenantId, String email) async {
    await _dio.patch(
      '/tenants/$tenantId/contact-email',
      data: {'email': email},
    );
  }

  // ============= Staff =============
  Future<StaffModel> createOwnerStaff(StaffModel staff) async {
    final resp = await _dio.post('/staff', data: staff);
    return StaffModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<StaffModel?> getMyStaffContext() async {
    final resp = await _dio.get('/staff/me/context');
    final context = resp.data as Map<String, dynamic>;
    final staff = context['staff'] as Map<String, dynamic>?;
    if (staff == null) return null;
    return StaffModel.fromJson({
      ...staff,
      'userId': context['userId'],
      'email': context['email'] ?? '',
      'document': staff['document'] ?? '',
      'phone': staff['phone'] ?? '',
    });
  }

  Future<Map<String, dynamic>> createStaffInvitation(
    Map<String, dynamic> invitationData,
  ) async {
    final resp = await _dio.post('/staff/invitations', data: invitationData);
    return resp.data as Map<String, dynamic>;
  }

  Future<List<Map<String, dynamic>>> listPendingInvitations() async {
    final resp = await _dio.get('/staff/invitations/pending');
    final data = resp.data as List<dynamic>;
    return data.cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> acceptStaffInvitation(String token) async {
    final response = await _dio.post(
      '/staff/invitations/accept',
      data: {'token': token},
    );
    return response.data as Map<String, dynamic>;
  }

  Future<List<StaffModel>> listStaff() async {
    final resp = await _dio.get('/staff');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => StaffModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> updateStaff(String staffId, Map<String, dynamic> updates) async {
    await _dio.patch('/staff/$staffId', data: updates);
  }

  Future<void> changeStaffStatus(String staffId, String status) async {
    await _dio.patch('/staff/$staffId/status', data: {'status': status});
  }

  Future<List<Map<String, dynamic>>> listStaffAuditLogs() async {
    final resp = await _dio.get('/staff/audit-logs');
    final data = resp.data as List<dynamic>;
    return data.cast<Map<String, dynamic>>();
  }

  Future<void> revokeStaffInvitation(String invitationId) async {
    await _dio.patch('/staff/invitations/$invitationId/revoke');
  }

  Future<void> cleanupExpiredInvitations() async {
    await _dio.post('/staff/invitations/cleanup');
  }

  // ============= Patients =============
  Future<PatientModel> createPatient(PatientModel patient) async {
    final resp = await _dio.post(
      '/patients',
      data: {
        'name': patient.name,
        'email': patient.email,
        'phone': patient.phone,
        'document': patient.document,
        if (patient.supabaseId.isNotEmpty) 'supabaseId': patient.supabaseId,
        if (patient.gender.isNotEmpty) 'gender': patient.gender,
        if (patient.birthDate.isNotEmpty) 'birthDate': patient.birthDate,
        if (patient.address != null) 'address': patient.address!.toJson(),
      },
    );
    return PatientModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<PatientModel> getPatientById(String patientId) async {
    final resp = await _dio.get('/patients/$patientId');
    return PatientModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<void> updatePatientContactEmail(String patientId, String email) async {
    await _dio.patch(
      '/patients/$patientId/contact-email',
      data: {'email': email},
    );
  }

  Future<List<PatientModel>> listPatients() async {
    final resp = await _dio.get('/patients');
    final payload = resp.data;
    final data = payload is Map<String, dynamic>
        ? (payload['items'] as List<dynamic>? ?? const [])
        : (payload as List<dynamic>? ?? const []);
    return data
        .map((p) => PatientModel.fromJson(p as Map<String, dynamic>))
        .toList();
  }

  Future<void> updatePatientProfile(
    String patientId,
    Map<String, dynamic> profile,
  ) async {
    await _dio.post('/patients/$patientId/profile', data: profile);
  }

  // ============= Task Templates =============
  Future<TaskTemplateModel> createTaskTemplate(
    TaskTemplateModel template,
  ) async {
    final resp = await _dio.post('/task-templates', data: template);
    return TaskTemplateModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<List<TaskTemplateModel>> listTaskTemplates() async {
    final resp = await _dio.get('/task-templates');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => TaskTemplateModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  // ============= Task Assignments =============
  Future<TaskAssignmentModel> assignTaskTemplate(
    String templateId,
    String patientId,
    DateTime dueDate,
  ) async {
    final resp = await _dio.post(
      '/task-assignments',
      data: {
        'templateId': templateId,
        'patientId': patientId,
        'dueDate': dueDate.toIso8601String().split('T')[0],
      },
    );
    return TaskAssignmentModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<void> bulkAssignTaskTemplate(
    String templateId,
    List<String> patientIds,
    DateTime dueDate,
  ) async {
    await _dio.post(
      '/task-assignments/bulk',
      data: {
        'templateId': templateId,
        'patientIds': patientIds,
        'dueDate': dueDate.toIso8601String().split('T')[0],
      },
    );
  }

  // ============= Patient Tasks =============
  Future<List<TaskAssignmentModel>> listMyTasks() async {
    final resp = await _dio.get('/tasks');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => TaskAssignmentModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<TaskAssignmentModel>> listTodayTasks() async {
    final resp = await _dio.get('/tasks/today');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => TaskAssignmentModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> completeTask(String assignmentId) async {
    await _dio.post('/tasks/$assignmentId/complete');
  }

  Future<TaskAssignmentModel> getTaskById(String assignmentId) async {
    try {
      final resp = await _dio.get('/tasks/$assignmentId');
      return TaskAssignmentModel.fromJson(resp.data as Map<String, dynamic>);
    } on DioException catch (e) {
      if (e.response?.statusCode != 404) rethrow;

      // Fallback for environments where GET /tasks/:id is unavailable.
      // We recover by scanning the user's task list and matching by assignment id
      // (preferred) or by template id (legacy navigation payloads).
      final tasks = await listMyTasks();
      final match = tasks.where(
        (t) => t.id == assignmentId || t.templateId == assignmentId,
      );
      if (match.isNotEmpty) {
        return match.first;
      }
      rethrow;
    }
  }

  Future<List<TaskRankingModel>> getTasksRanking() async {
    final resp = await _dio.get('/tasks/ranking');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => TaskRankingModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<TaskRankingModel>> getDetailedTasksRanking() async {
    final resp = await _dio.get('/tasks/ranking/detailed');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => TaskRankingModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  // ============= Records =============
  Future<RecordModel> createRecord(RecordModel record) async {
    final resp = await _dio.post('/records', data: record.toJson());
    return RecordModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<List<RecordModel>> getMyRecords() async {
    final resp = await _dio.get('/records/me');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => RecordModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> getRecordStats() async {
    final resp = await _dio.get('/records/stats');
    return resp.data as Map<String, dynamic>;
  }

  Future<List<Map<String, dynamic>>> getPatientRecordsForDoctor(
    String patientId,
  ) async {
    final resp = await _dio.get('/records/patient/$patientId');
    final data = resp.data as List<dynamic>;
    return data.cast<Map<String, dynamic>>();
  }

  Future<void> updateLastRecord(
    String recordId,
    String patientId,
    Map<String, dynamic> data,
  ) async {
    await _dio.patch('/records/$recordId/patient/$patientId', data: data);
  }

  Future<Map<String, dynamic>> createClinicalNote(
    Map<String, dynamic> data,
  ) async {
    final resp = await _dio.post('/records/clinical-notes', data: data);
    return resp.data as Map<String, dynamic>;
  }

  Future<List<Map<String, dynamic>>> getPatientClinicalNotes(
    String patientId,
  ) async {
    final resp = await _dio.get('/records/clinical-notes/patient/$patientId');
    final data = resp.data as List<dynamic>;
    return data.cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> updateClinicalNote(
    String noteId,
    Map<String, dynamic> data,
  ) async {
    final resp = await _dio.patch(
      '/records/clinical-notes/$noteId',
      data: data,
    );
    return resp.data as Map<String, dynamic>;
  }

  // ============= Rewards =============
  Future<RewardModel> createReward(RewardModel reward) async {
    final resp = await _dio.post('/rewards', data: reward);
    return RewardModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<List<RewardModel>> listRewards() async {
    final resp = await _dio.get('/rewards');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => RewardModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> claimReward(String rewardId) async {
    final resp = await _dio.post('/rewards/$rewardId/claim');
    return resp.data as Map<String, dynamic>;
  }

  // ============= Dashboard =============
  Future<DashboardOverviewModel> getDashboardOverview() async {
    final resp = await _dio.get('/dashboard/overview');
    return DashboardOverviewModel.fromJson(resp.data as Map<String, dynamic>);
  }

  Future<List<InactivePatientModel>> getDashboardInactivePatients() async {
    final resp = await _dio.get('/dashboard/inactive-patients');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => InactivePatientModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<ClaimModel>> getDashboardRecentClaims() async {
    final resp = await _dio.get('/dashboard/recent-claims');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => ClaimModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  // ============= Game =============
  Future<PlayerStatsModel> getPlayerStats() async {
    final resp = await _dio.get('/player/stats');
    return PlayerStatsModel.fromJson(resp.data as Map<String, dynamic>);
  }

  // ============= Social =============
  Future<List<SocialFeedItemModel>> getSocialFeed() async {
    final resp = await _dio.get('/social/feed');
    final data = resp.data as List<dynamic>;
    return data
        .map((e) => SocialFeedItemModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }
}
