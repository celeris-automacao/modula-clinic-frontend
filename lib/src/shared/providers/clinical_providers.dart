import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../network/clinical_api.dart';
import '../repositories/clinical_repository.dart';
import 'auth_provider.dart';
import '../models/record_model.dart';
import '../models/claim_model.dart';
import '../models/domain_models.dart';
import '../models/record_stats_model.dart';

/// Provides a singleton [ClinicalApi] configured with base URL and auth interceptor.
final clinicalApiProvider = Provider<ClinicalApi>((ref) {
  final tokenProv = ref.watch(tokenProvider);
  return ClinicalApi(tokenProv);
});

/// Repository that the rest of the app will consume.  In tests we can override
/// this provider to return [MockClinicalRepository] instead.
final clinicalRepositoryProvider = Provider<ClinicalRepository>((ref) {
  final api = ref.read(clinicalApiProvider);
  return ApiClinicalRepository(api);
});

// ============= Task-related providers =============
final dailyTasksProvider = FutureProvider<List<TaskAssignmentModel>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).listTodayTasks();
});

final myTasksProvider = FutureProvider<List<TaskAssignmentModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listMyTasks();
});

final tasksProvider = FutureProvider<List<TaskAssignmentModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listMyTasks();
});

final taskRankingProvider = FutureProvider<List<TaskRankingModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).getTasksRanking();
});

final detailedTaskRankingProvider = FutureProvider<List<TaskRankingModel>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).getDetailedTasksRanking();
});

// ============= Record-related providers =============
final myRecordsProvider = FutureProvider<List<RecordModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).getMyRecords();
});

// Provider para médico visualizar registro de um paciente específico
final patientRecordsForDoctorProvider =
    FutureProvider.family<List<Map<String, dynamic>>, String>((
      ref,
      patientId,
    ) async {
      return ref
          .read(clinicalRepositoryProvider)
          .getPatientRecordsForDoctor(patientId);
    });

final patientClinicalNotesProvider =
    FutureProvider.family<List<Map<String, dynamic>>, String>((
      ref,
      patientId,
    ) async {
      return ref
          .read(clinicalRepositoryProvider)
          .getPatientClinicalNotes(patientId);
    });

final recordStatsProvider = FutureProvider<RecordStatsModel>((ref) async {
  final stats = await ref.read(clinicalRepositoryProvider).getRecordStats();
  return RecordStatsModel.fromJson(stats);
});

// ============= Reward-related providers =============
final rewardsProvider = FutureProvider<List<RewardModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listRewards();
});

// ============= Dashboard-related providers =============
final dashboardOverviewProvider = FutureProvider<DashboardOverviewModel>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).getDashboardOverview();
});

final inactivePatientsProvider = FutureProvider<List<InactivePatientModel>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).getDashboardInactivePatients();
});

final recentClaimsProvider = FutureProvider<List<ClaimModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).getDashboardRecentClaims();
});

// ============= Game-related providers =============
final playerStatsProvider = FutureProvider<PlayerStatsModel>((ref) async {
  return ref.read(clinicalRepositoryProvider).getPlayerStats();
});

// ============= Social-related providers =============
final socialFeedProvider = FutureProvider<List<SocialFeedItemModel>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).getSocialFeed();
});

// ============= Task Templates =============
final taskTemplatesProvider = FutureProvider<List<TaskTemplateModel>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).listTaskTemplates();
});

// ============= Plans =============
final plansProvider = FutureProvider<List<PlanModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listPlans();
});

final pendingUpgradeRequestProvider = FutureProvider<PlanUpgradeRequestModel?>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).getPendingUpgradeRequest();
});

// ============= Tenants =============
final tenantsProvider = FutureProvider<List<TenantModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listTenants();
});

// ============= Patients =============
final patientsProvider = FutureProvider<List<PatientModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listPatients();
});

// ============= Staff =============
final staffProvider = FutureProvider<List<StaffModel>>((ref) async {
  return ref.read(clinicalRepositoryProvider).listStaff();
});

final myStaffContextProvider = FutureProvider<StaffModel?>((ref) async {
  return ref.read(clinicalRepositoryProvider).getMyStaffContext();
});

final pendingInvitationsProvider = FutureProvider<List<Map<String, dynamic>>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).listPendingInvitations();
});

final staffAuditLogsProvider = FutureProvider<List<Map<String, dynamic>>>((
  ref,
) async {
  return ref.read(clinicalRepositoryProvider).listStaffAuditLogs();
});

// ============= Get By ID Providers =============
final planProvider = FutureProvider.family<PlanModel, String>((
  ref,
  planId,
) async {
  return ref.read(clinicalRepositoryProvider).getPlanById(planId);
});

final tenantProvider = FutureProvider.family<TenantModel, String>((
  ref,
  tenantId,
) async {
  return ref.read(clinicalRepositoryProvider).getTenantById(tenantId);
});

final patientProvider = FutureProvider.family<PatientModel, String>((
  ref,
  patientId,
) async {
  return ref.read(clinicalRepositoryProvider).getPatientById(patientId);
});
