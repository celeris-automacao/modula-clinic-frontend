# Clinical Service Frontend - API Integration Guide

## Overview

The frontend is now fully integrated with the E2E Clinical Service API. All 12 resource groups from the Insomnia collection are available through the network layer.

**Authentication:** All endpoints require a Bearer token in the `Authorization` header.
**Base URL:** Configurable via `--dart-define=BASE_URL=...` or `lib/src/core/constants/api_constants.dart`

---

## Resource Groups & Available Endpoints

### 1. Plans
- `POST /plans` — Create a new plan
- `GET /plans` — List all plans
- `GET /plans/{id}` — Get a specific plan by ID

**Models:** `PlanModel`
**Repository Methods:**
```dart
Future<PlanModel> createPlan(PlanModel plan);
Future<List<PlanModel>> listPlans();
Future<PlanModel> getPlanById(String planId);
```

---

### 2. Tenants
- `POST /tenants` — Create a new tenant (clinic)
- `GET /tenants` — List all tenants
- `GET /tenants/{id}` — Get a specific tenant by ID
- `PATCH /tenants/{id}/status` — Activate tenant

**Models:** `TenantModel`, `AddressModel`
**Repository Methods:**
```dart
Future<TenantModel> createTenant(TenantModel tenant);
Future<List<TenantModel>> listTenants();
Future<TenantModel> getTenantById(String tenantId);
Future<void> activateTenant(String tenantId);
```

---

### 3. Staff
- `POST /staff` — Create owner staff
- `GET /staff/me/context` — Get current user's staff context
- `POST /staff/invitations` — Create staff invitation
- `GET /staff/invitations/pending` — List pending invitations
- `POST /staff/invitations/accept` — Accept invitation
- `GET /staff` — List all staff members
- `PATCH /staff/{id}` — Update staff details
- `PATCH /staff/{id}` — Update staff details, including `privateConsultationPrice` (owner/admin only)
- `PATCH /staff/{id}/status` — Change staff status
- `GET /staff/audit-logs` — List audit logs
- `PATCH /staff/invitations/{id}/revoke` — Revoke invitation
- `POST /staff/invitations/cleanup` — Cleanup expired invitations

**Models:** `StaffModel`
**Repository Methods:**
```dart
Future<StaffModel> createOwnerStaff(StaffModel staff);
Future<StaffModel> getMyStaffContext();
Future<Map<String, dynamic>> createStaffInvitation(Map<String, dynamic> data);
Future<List<Map<String, dynamic>>> listPendingInvitations();
Future<void> acceptStaffInvitation(String token);
Future<List<StaffModel>> listStaff();
Future<void> updateStaff(String staffId, Map<String, dynamic> updates);
Future<void> changeStaffStatus(String staffId, String status);
Future<List<Map<String, dynamic>>> listStaffAuditLogs();
Future<void> revokeStaffInvitation(String invitationId);
Future<void> cleanupExpiredInvitations();
```

`GET /staff/me/context` includes the authenticated professional's own
`privateConsultationPrice` for read-only display. Only `owner` and `admin` may
change it; the API validates that it is non-negative and has at most two decimal
places.

### 4. Patients
- `POST /patients` — Create patient
- `GET /patients/{id}` — Get patient by ID
- `POST /patients/{id}/profile` — Update patient profile

**Models:** `PatientModel`, `AddressModel`
**Repository Methods:**
```dart
Future<PatientModel> createPatient(PatientModel patient);
Future<PatientModel> getPatientById(String patientId);
Future<void> updatePatientProfile(String patientId, Map<String, dynamic> profile);
```

---

### 5. Task Templates
- `POST /task-templates` — Create task template
- `GET /task-templates` — List task templates

**Models:** `TaskTemplateModel`
**Repository Methods:**
```dart
Future<TaskTemplateModel> createTaskTemplate(TaskTemplateModel template);
Future<List<TaskTemplateModel>> listTaskTemplates();
```

---

### 6. Task Assignments
- `POST /task-assignments` — Assign template to single patient
- `POST /task-assignments/bulk` — Bulk assign template to multiple patients

**Models:** `TaskAssignmentModel`
**Repository Methods:**
```dart
Future<TaskAssignmentModel> assignTaskTemplate(String templateId, String patientId, DateTime dueDate);
Future<void> bulkAssignTaskTemplate(String templateId, List<String> patientIds, DateTime dueDate);
```

---

### 7. Patient Tasks (Gamified Task System)
- `GET /tasks` — List all patient tasks
- `GET /tasks/today` — List today's tasks
- `POST /tasks/{id}/complete` — Mark task as complete
- `GET /tasks/ranking` — Get task completion ranking
- `GET /tasks/ranking/detailed` — Get detailed ranking

**Models:** `TaskAssignmentModel`, `TaskRankingModel`
**Repository Methods:**
```dart
Future<List<TaskAssignmentModel>> listMyTasks();
Future<List<TaskAssignmentModel>> listTodayTasks();
Future<void> completeTask(String assignmentId);
Future<List<TaskRankingModel>> getTasksRanking();
Future<List<TaskRankingModel>> getDetailedTasksRanking();
```

**Riverpod Providers:**
```dart
dailyTasksProvider          // List of today's task assignments
myTasksProvider             // All current user's task assignments
taskRankingProvider         // Task completion ranking
detailedTaskRankingProvider // Detailed ranking
```

---

### 8. Records (Biometric Data)
- `POST /records` — Create a biometric record
- `GET /records/me` — Get user's records
- `GET /records/stats` — Get record statistics

**Models:** `RecordModel` (with full biometric fields)
**Repository Methods:**
```dart
Future<RecordModel> createRecord(RecordModel record);
Future<List<RecordModel>> getMyRecords();
Future<Map<String, dynamic>> getRecordStats();
```

**Riverpod Providers:**
```dart
myRecordsProvider  // User's biometric records
recordStatsProvider // Record statistics
```

---

### 9. Rewards
- `POST /rewards` — Create reward
- `GET /rewards` — List rewards
- `POST /rewards/{id}/claim` — Claim reward

**Models:** `RewardModel`
**Repository Methods:**
```dart
Future<RewardModel> createReward(RewardModel reward);
Future<List<RewardModel>> listRewards();
Future<Map<String, dynamic>> claimReward(String rewardId);
```

**Riverpod Providers:**
```dart
rewardsProvider // Available rewards
```

---

### 10. Dashboard
- `GET /dashboard/overview` — Get dashboard overview
- `GET /dashboard/inactive-patients` — List inactive patients
- `GET /dashboard/recent-claims` — Get recent claims

**Models:** `DashboardOverviewModel`, `InactivePatientModel`, `ClaimModel`
**Repository Methods:**
```dart
Future<DashboardOverviewModel> getDashboardOverview();
Future<List<InactivePatientModel>> getDashboardInactivePatients();
Future<List<ClaimModel>> getDashboardRecentClaims();
```

**Riverpod Providers:**
```dart
dashboardOverviewProvider       // Dashboard stats
inactivePatientsProvider        // Inactive patients list
recentClaimsProvider            // Recent claims
```

---

### 11. Game (Player Stats)
- `GET /player/stats` — Get player stats (XP, level, etc.)

**Models:** `PlayerStatsModel`
**Repository Methods:**
```dart
Future<PlayerStatsModel> getPlayerStats();
```

**Riverpod Providers:**
```dart
playerStatsProvider // Current player's game stats
```

---

### 12. Social
- `GET /social/feed` — Get social feed

**Models:** `SocialFeedItemModel`
**Repository Methods:**
```dart
Future<List<SocialFeedItemModel>> getSocialFeed();
```

**Riverpod Providers:**
```dart
socialFeedProvider // Social feed items
```

---

## Authentication Setup

### Auth Provider

The `authProvider` in `lib/src/shared/providers/auth_provider.dart` holds the current user state:

```dart
class AuthState {
  final String token;        // JWT token
  final String? userId;      // From JWT 'sub' claim
  final String? email;       // From JWT 'email' claim
  final String? tenantId;    // From JWT user_metadata
  final String role;         // owner, doctor, patient
  final bool isAuthenticated;
  final DateTime? expiresAt;
}
```

### Setting Auth State

```dart
ref.read(authProvider.notifier).state = AuthState(
  token: 'eyJhbGc...',
  userId: 'user-id',
  email: 'user@clinic.com',
  tenantId: 'clinic-id',
  role: 'patient',
  isAuthenticated: true,
);
```

All API calls automatically include the Bearer token from this state.

---

## Usage Examples

### Completing a Task

```dart
// In a screen or service
final repo = ref.read(clinicalRepositoryProvider);
await repo.completeTask(taskAssignmentId);
ref.invalidate(dailyTasksProvider); // Refresh the list
```

### Creating a Biometric Record

```dart
final repo = ref.read(clinicalRepositoryProvider);
final record = RecordModel(
  weight: 85.5,
  skeletalMuscleMass: 30.2,
  bodyFatMass: 18.5,
  percentBodyFat: 22.0,
  visceralFatLevel: 8,
  basalMetabolicRate: 1650,
);
await repo.createRecord(record);
ref.invalidate(myRecordsProvider);
```

### Fetching Dashboard Data

```dart
final overview = await ref.read(clinicalRepositoryProvider).getDashboardOverview();
final inactivePatients = await ref.read(clinicalRepositoryProvider)
    .getDashboardInactivePatients();
```

### Watching Data in Widgets

```dart
// Using FutureProvider with ConsumerWidget
final tasksAsync = ref.watch(dailyTasksProvider);
tasksAsync.when(
  loading: () => CircularProgressIndicator(),
  error: (err, st) => Text('Error: $err'),
  data: (tasks) => ListView(children: ...),
);
```

---

## Configuration

### Set Base URL

```bash
flutter run --dart-define=BASE_URL=https://your-api.com/v1
```

Or edit directly in `lib/src/core/constants/api_constants.dart`:

```dart
static const String baseUrl = 'https://your-api.com/v1';
```

### Override for Testing

```dart
final mockRepositoryProvider = Provider<ClinicalRepository>((ref) {
  return MockClinicalRepository();
});

// In tests:
ref.override(clinicalRepositoryProvider, mockRepositoryProvider);
```

---

## Error Handling

All repository methods are `Future`-based and throw on error. Wrap calls in try-catch:

```dart
try {
  await repo.completeTask(id);
} on DioException catch (e) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text('Error: ${e.message}')),
  );
}
```

---

## Next Steps

1. **Implement login flow** — Exchange credentials for JWT token from backend
2. **Wire up screen navigation** — Connect models to existing UI screens
3. **Add error UI** — Improve error messages in dialog/snackbar
4. **Persist auth** — Store JWT token securely (flutter_secure_storage)
5. **Add interceptors** — Log requests, handle token refresh, etc.
6. **Test with backend** — Update `BASE_URL` and validate against live API

---

Generated: March 17, 2026
