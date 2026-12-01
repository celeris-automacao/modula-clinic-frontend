# Frontend Rebuild Plan - Backend API Alignment Analysis

**Generated:** March 18, 2026  
**Analysis Date:** Current State vs Backend Specification  
**Status:** READY FOR IMPLEMENTATION

---

## EXECUTIVE SUMMARY

Your frontend currently has **PARTIAL ALIGNMENT** with the backend API. You have:
- ✅ **Core models correctly defined** (Plans, Tenants, Staff, Patients, Tasks, Records, Rewards, etc.)
- ✅ **Complete repository and API layer** with all 12 resource groups
- ✅ **Riverpod providers** set up for data management
- ⚠️ **Limited UI screens** - Only 2 clinical screens exist; needs expansion to match all backend resources
- ❌ **Gamification logic** uses mock provider instead of backend data
- ❌ **Several frontend-specific features** exist that don't map to backend
- ⚠️ **Missing screens** for Staff Management, Tenant Management, Patient Management, Rewards Claiming, Dashboard Views

This document provides a **complete implementation roadmap** to fully utilize the backend API.

---

## SECTION 1: MODELS ANALYSIS

### 1.1 Models to KEEP (Already Correctly Defined)

**All models in `lib/src/shared/models/` are CORRECT:**

✅ `AddressModel` - Used by Tenants, Patients  
✅ `PlanModel` - Create/list plans  
✅ `TenantModel` - Clinic/organization management  
✅ `StaffModel` - Healthcare professionals  
✅ `PatientModel` - Patient records  
✅ `TaskTemplateModel` - Reusable task definitions  
✅ `TaskAssignmentModel` - Tasks assigned to patients (with due dates)  
✅ `RewardModel` - Gamification rewards  
✅ `TaskRankingModel` - Competition/leaderboards  
✅ `PlayerStatsModel` - Game stats (XP, level, gold, completed tasks)  
✅ `DashboardOverviewModel` - Dashboard KPIs  
✅ `InactivePatientModel` - Patient engagement tracking  
✅ `SocialFeedItemModel` - Activity feed  
✅ `RecordModel` - Biometric data (weight, body composition)  

**Status:** No changes needed to models—they accurately represent the backend contract.

---

### 1.2 Models to CREATE/ENHANCE

The following models are **referenced in API_INTEGRATION.md but missing implementations**:

#### Missing Model: `ClaimModel`
```dart
// Location: lib/src/shared/models/claim_model.dart (already exists)
// Status: ✅ EXISTS - used in getDashboardRecentClaims()
```

#### Missing Model: `StaffInvitationModel`
```dart
// Purpose: Represent pending staff invitations
// Needed for: /staff/invitations/pending, /staff/invitations/{id}/revoke

class StaffInvitationModel {
  final String id;
  final String email;
  final String role; // 'doctor', 'nurse', etc.
  final String status; // 'pending', 'accepted', 'revoked'
  final String invitationToken;
  final DateTime expiresAt;
  final DateTime? acceptedAt;
  final DateTime createdAt;

  StaffInvitationModel({
    required this.id,
    required this.email,
    required this.role,
    required this.status,
    required this.invitationToken,
    required this.expiresAt,
    this.acceptedAt,
    required this.createdAt,
  });

  factory StaffInvitationModel.fromJson(Map<String, dynamic> json) {
    return StaffInvitationModel(
      id: json['id'] as String,
      email: json['email'] as String,
      role: json['role'] as String,
      status: json['status'] as String,
      invitationToken: json['invitationToken'] as String,
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      acceptedAt: json['acceptedAt'] != null ? DateTime.parse(json['acceptedAt']) : null,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}
```

#### Missing Model: `AuditLogModel`
```dart
// Purpose: Track staff actions and changes
// Needed for: GET /staff/audit-logs

class AuditLogModel {
  final String id;
  final String staffId;
  final String action; // 'CREATE', 'UPDATE', 'DELETE', etc.
  final String resourceType; // 'patient', 'task', 'record', etc.
  final String? resourceId;
  final Map<String, dynamic> changes;
  final String? ipAddress;
  final DateTime createdAt;

  AuditLogModel({
    required this.id,
    required this.staffId,
    required this.action,
    required this.resourceType,
    this.resourceId,
    required this.changes,
    this.ipAddress,
    required this.createdAt,
  });

  factory AuditLogModel.fromJson(Map<String, dynamic> json) {
    return AuditLogModel(
      id: json['id'] as String,
      staffId: json['staffId'] as String,
      action: json['action'] as String,
      resourceType: json['resourceType'] as String,
      resourceId: json['resourceId'] as String?,
      changes: json['changes'] as Map<String, dynamic>? ?? {},
      ipAddress: json['ipAddress'] as String?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}
```

#### Missing Model: `RecordStatsModel`
```dart
// Purpose: Aggregated statistics for biometric records
// Needed for: GET /records/stats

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
```

#### Missing Model: `ClaimRewardModel`
```dart
// Purpose: Track reward claims (when users claim rewards)
// Needed for: POST /rewards/{id}/claim response

class ClaimRewardModel {
  final String id;
  final String rewardId;
  final String userId;
  final int goldSpent;
  final DateTime claimedAt;

  ClaimRewardModel({
    required this.id,
    required this.rewardId,
    required this.userId,
    required this.goldSpent,
    required this.claimedAt,
  });

  factory ClaimRewardModel.fromJson(Map<String, dynamic> json) {
    return ClaimRewardModel(
      id: json['id'] as String,
      rewardId: json['rewardId'] as String,
      userId: json['userId'] as String,
      goldSpent: json['goldSpent'] as int,
      claimedAt: DateTime.parse(json['claimedAt'] as String),
    );
  }
}
```

---

### 1.3 Models to DELETE

**NONE.** All current models align with the backend API. However, some **local/UI-specific models** exist in feature folders that should be **scoped locally** (not treated as backend models):

⚠️ Local Models (Keep in feature folders, not in `shared/models`):
- `PostModel` (Social) - Custom frontend representation; use `SocialFeedItemModel` from backend
- `BioData` (Clinical) - Frontend-only aggregation; use `RecordModel` from backend
- Any mock/test models in `gamification/logic/`

---

## SECTION 2: REPOSITORY LAYER ANALYSIS

### 2.1 Current Repository Status

**File:** `lib/src/shared/repositories/clinical_repository.dart`

✅ **COMPLETE** - The abstract interface already includes all 12 resource groups with correct method signatures.

**Existing Methods (100% Correct):**
- Plans: createPlan, listPlans, getPlanById
- Tenants: createTenant, listTenants, getTenantById, activateTenant
- Staff: createOwnerStaff, getMyStaffContext, createStaffInvitation, listPendingInvitations, acceptStaffInvitation, listStaff, updateStaff, changeStaffStatus, listStaffAuditLogs, revokeStaffInvitation, cleanupExpiredInvitations
- Patients: createPatient, getPatientById, updatePatientProfile
- Task Templates: createTaskTemplate, listTaskTemplates
- Task Assignments: assignTaskTemplate, bulkAssignTaskTemplate
- Tasks: listMyTasks, listTodayTasks, completeTask, getTasksRanking, getDetailedTasksRanking
- Records: createRecord, getMyRecords, getRecordStats
- Rewards: createReward, listRewards, claimReward
- Dashboard: getDashboardOverview, getDashboardInactivePatients, getDashboardRecentClaims
- Game: getPlayerStats
- Social: getSocialFeed

### 2.2 Repository Implementation Status

**File:** `lib/src/shared/repositories/clinical_repository.dart` (ApiClinicalRepository implementation)

⚠️ **INCOMPLETE** - Implementation starts but delegates to API correctly. Need to verify all methods are fully implemented in `ApiClinicalRepository`.

**Action Required:**
1. ✅ Verify `ApiClinicalRepository` implements ALL abstract methods
2. ✅ Add token passing to ALL methods that require authentication
3. ✅ Ensure error handling is consistent across all methods

---

## SECTION 3: PROVIDERS ANALYSIS

### 3.1 Required Riverpod Providers

**Location:** `lib/src/shared/providers/clinical_providers.dart`

**MUST CREATE/VERIFY:**

```dart
// ==================== PLANS ====================
final plansProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listPlans();
});

final planProvider = FutureProviderFamily<PlanModel, String>((ref, planId) {
  return ref.watch(clinicalRepositoryProvider).getPlanById(planId);
});

// ==================== TENANTS ====================
final tenantsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listTenants();
});

final tenantProvider = FutureProviderFamily<TenantModel, String>((ref, tenantId) {
  return ref.watch(clinicalRepositoryProvider).getTenantById(tenantId);
});

// ==================== STAFF ====================
final staffListProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listStaff();
});

final myStaffContextProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getMyStaffContext();
});

final pendingInvitationsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listPendingInvitations();
});

final staffAuditLogsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listStaffAuditLogs();
});

// ==================== PATIENTS ====================
final patientProvider = FutureProviderFamily<PatientModel, String>((ref, patientId) {
  return ref.watch(clinicalRepositoryProvider).getPatientById(patientId);
});

// ==================== TASK TEMPLATES ====================
final taskTemplatesProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listTaskTemplates();
});

// ==================== TASKS ====================
final dailyTasksProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listTodayTasks();
});

final myTasksProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listMyTasks();
});

final taskRankingProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getTasksRanking();
});

final detailedTaskRankingProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getDetailedTasksRanking();
});

// ==================== RECORDS ====================
final myRecordsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getMyRecords();
});

final recordStatsProvider = FutureProvider((ref) async {
  final stats = await ref.watch(clinicalRepositoryProvider).getRecordStats();
  // Parse the Map response into a RecordStatsModel
  return RecordStatsModel.fromJson(stats);
});

// ==================== REWARDS ====================
final rewardsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).listRewards();
});

// ==================== DASHBOARD ====================
final dashboardOverviewProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getDashboardOverview();
});

final inactivePatientsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getDashboardInactivePatients();
});

final recentClaimsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getDashboardRecentClaims();
});

// ==================== GAME ====================
final playerStatsProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getPlayerStats();
});

// ==================== SOCIAL ====================
final socialFeedProvider = FutureProvider((ref) {
  return ref.watch(clinicalRepositoryProvider).getSocialFeed();
});
```

**Status:** `dailyTasksProvider` exists, others need to be added.

---

## SECTION 4: AUTHENTICATION & SECURITY

### 4.1 Current Auth Setup

**File:** `lib/src/shared/providers/auth_provider.dart`

✅ **Correct Structure:**
- JWT token storage
- Role-based access (owner, doctor, patient)
- Tenant ID from user_metadata
- Token expiry tracking

### 4.2 Required Auth Features

**MUST IMPLEMENT:**

1. **Login Endpoint Integration** (currently mocked in `login_screen.dart`)
   - Add authentication endpoint call in repository
   - Exchange credentials for JWT token
   - Store token securely

2. **Token Persistence**
   - Add `flutter_secure_storage` to pubspec.yaml
   - Persist JWT token across app restarts
   - Auto-refresh logic for expired tokens

3. **Auth Interceptors** in ClinicalApi
   - Auto-inject Bearer token in all requests
   - Handle 401 responses with logout
   - Retry with refresh token if available

**Current Implementation Gap:**
- `LoginScreen` mocks authentication
- No real backend call to `/auth/login` (if it exists)
- Needs integration with actual auth endpoint

---

## SECTION 5: SCREENS ARCHITECTURE

### 5.1 SCREENS TO DELETE

These screens use purely mock/frontend-only data and conflict with backend architecture:

❌ **DELETE:**
- `lib/src/features/gamification/screens/arena_screen.dart` - Uses mock gameProvider instead of backend
- `lib/src/features/home/screens/arena_screen.dart` - Duplicate arena with hardcoded data
- Any feature-specific game logic that doesn't consume backend APIs

**Rationale:** Backend doesn't provide a "game monster" endpoint—the gamification comes from task completion ranking and rewards claiming. The "arena" is a UI pattern, not a data structure.

### 5.2 SCREENS TO KEEP & REPURPOSE

✅ **KEEP & ENHANCE:**

| Screen | Location | Current Status | Required Changes |
|--------|----------|-----------------|------------------|
| Daily Tasks | `clinical/screens/daily_tasks_screen.dart` | ✅ Uses backend | Ensure it uses `dailyTasksProvider` |
| Evolution (Records) | `clinical/screens/evolution_screen.dart` | ✅ Uses backend | Add `recordStatsProvider` for stats display |
| Social Feed | `social/screens/social_screen.dart` | ❌ Mock data | Replace with `socialFeedProvider` |
| Login | `auth/screens/login_screen.dart` | ❌ Mock auth | Integrate real backend auth |

### 5.3 SCREENS TO CREATE

**MUST CREATE** these screens to expose all backend functionality:

#### 1. **Tenant Management Screen** (Admin/Owner Only)
```
Path: lib/src/features/tenants/screens/tenant_list_screen.dart
Purpose: List, create, activate tenants
Providers: tenantsProvider, tenantProvider
Role: owner
```

#### 2. **Staff Management Screen** (Doctor/Owner Only)
```
Path: lib/src/features/staff/screens/staff_list_screen.dart
Purpose: List staff, manage invitations, view audit logs
Providers: staffListProvider, pendingInvitationsProvider, staffAuditLogsProvider
Role: owner, doctor
```

#### 3. **Staff Invitation Screen**
```
Path: lib/src/features/staff/screens/staff_invitation_screen.dart
Purpose: Create staff invitations, manage pending invites
Providers: pendingInvitationsProvider
Role: owner
```

#### 4. **Patient Management Screen**
```
Path: lib/src/features/patients/screens/patient_list_screen.dart
Purpose: View patients, create new patients
Providers: patientProvider (get by ID)
Role: doctor, owner
```

#### 5. **Task Template Management Screen**
```
Path: lib/src/features/clinical/screens/task_template_screen.dart
Purpose: Create and list task templates
Providers: taskTemplatesProvider
Role: doctor, owner
```

#### 6. **Task Assignment Screen**
```
Path: lib/src/features/clinical/screens/task_assignment_screen.dart
Purpose: Assign tasks to patients (single or bulk)
Providers: taskTemplatesProvider, patientProvider
Role: doctor, owner
```

#### 7. **Rankings Screen**
```
Path: lib/src/features/gamification/screens/ranking_screen.dart
Purpose: Display task completion rankings
Providers: taskRankingProvider, detailedTaskRankingProvider
Role: patient, doctor, owner
```

#### 8. **Rewards Screen**
```
Path: lib/src/features/gamification/screens/rewards_screen.dart
Purpose: List available rewards, claim rewards with gold
Providers: rewardsProvider, playerStatsProvider
Role: patient
```

#### 9. **Dashboard Screen** (Admin/Doctor)
```
Path: lib/src/features/dashboard/screens/dashboard_screen.dart
Purpose: View overview, inactive patients, recent claims
Providers: dashboardOverviewProvider, inactivePatientsProvider, recentClaimsProvider
Role: doctor, owner
```

#### 10. **Player Stats Screen** (Patient)
```
Path: lib/src/features/gamification/screens/player_stats_screen.dart
Purpose: Display personal game stats (XP, level, gold, completed tasks)
Providers: playerStatsProvider
Role: patient
```

#### 11. **Plans Screen** (Admin/Owner)
```
Path: lib/src/features/plans/screens/plans_screen.dart
Purpose: List and create plans (for SaaS model)
Providers: plansProvider
Role: owner
```

#### 12. **Staff Profile/Context Screen**
```
Path: lib/src/features/staff/screens/my_context_screen.dart
Purpose: Display current user's staff context
Providers: myStaffContextProvider
Role: doctor, owner
```

---

## SECTION 6: FEATURE FOLDER STRUCTURE

### 6.1 CURRENT STRUCTURE
```
lib/src/features/
├── auth/              ✅ KEEP (but fix LoginScreen)
│   └── screens/
│       └── login_screen.dart
├── clinical/          ✅ KEEP & ENHANCE
│   ├── screens/
│   │   ├── daily_tasks_screen.dart
│   │   └── evolution_screen.dart
│   ├── widgets/
│   └── models/
├── gamification/      ⚠️ RESTRUCTURE
│   ├── logic/
│   ├── screens/
│   │   └── arena_screen.dart (DELETE)
│   └── widgets/
├── home/              ⚠️ PARTIAL KEEP
│   ├── screens/
│   │   ├── main_screen.dart (KEEP as Navigation Hub)
│   │   └── arena_screen.dart (DELETE - duplicate)
│   └── widgets/
└── social/            ⚠️ REPURPOSE
    ├── screens/
    │   └── social_screen.dart (Update to use backend)
    ├── widgets/
    ├── models/
    └── ...
```

### 6.2 REQUIRED NEW FEATURE FOLDERS

**ADD:**
```
lib/src/features/
├── tenants/           NEW
│   ├── screens/
│   │   └── tenant_list_screen.dart
│   ├── widgets/
│   └── providers/     (local feature providers)
├── staff/             NEW
│   ├── screens/
│   │   ├── staff_list_screen.dart
│   │   ├── staff_invitation_screen.dart
│   │   └── my_context_screen.dart
│   ├── widgets/
│   └── providers/
├── patients/          NEW
│   ├── screens/
│   │   └── patient_list_screen.dart
│   ├── widgets/
│   └── providers/
├── dashboard/         NEW
│   ├── screens/
│   │   └── dashboard_screen.dart
│   ├── widgets/
│   └── providers/
├── plans/             NEW
│   ├── screens/
│   │   └── plans_screen.dart
│   └── widgets/
├── rewards/           RENAME from gamification/rewards
│   ├── screens/
│   │   └── rewards_screen.dart
│   ├── widgets/
│   └── providers/
└── rankings/          NEW
    ├── screens/
    │   └── ranking_screen.dart
    ├── widgets/
    └── providers/
```

---

## SECTION 7: NAVIGATION & ROUTING

### 7.1 Current Navigation

**File:** `lib/src/features/home/screens/main_screen.dart`

Current bottom navigation:
1. Arena (Index 0) → ArenaScreen (mock)
2. Evolution (Index 1) → EvolutionScreen (records)
3. Social (Index 2) → SocialScreen (mock)

### 7.2 Role-Based Navigation

You MUST implement **role-based screen availability** based on `authProvider.role`:

#### Owner Role
- Tenant Management
- Staff Management (invitations, audit logs)
- Plans Management
- Dashboard
- Task Templates
- Patient Management
- View Social Feed

#### Doctor Role
- Patient Management
- Task Templates
- Task Assignments
- Evolution/Records (own only)
- Dashboard
- View Rankings
- View Social Feed

#### Patient Role
- Daily Tasks
- Evolution/Records (own only)
- View Rankings
- Claim Rewards
- View Social Feed
- Player Stats

**Implementation:**
```dart
// In main_screen.dart or new routing_provider.dart
final navigationItemsProvider = Provider<List<NavigationItem>>((ref) {
  final role = ref.watch(authProvider).role;
  
  switch (role) {
    case 'owner':
      return [tenantItem, staffItem, dashboardItem, socialItem];
    case 'doctor':
      return [patientItem, tasksItem, rankingItem, socialItem];
    case 'patient':
    default:
      return [tasksItem, recordsItem, rankingItem, rewardsItem];
  }
});
```

---

## SECTION 8: FRONTEND-SPECIFIC FEATURES TO REMOVE

### 8.1 REMOVE THESE

❌ **Mock Game Logic** (`lib/src/features/gamification/logic/game_provider.dart`)
- Reason: Backend provides ranking system and player stats; no "monster HP" concept in API
- Replace with: Task completion tracking + player stats provider

❌ **Arena Screen** (both versions)
- Reason: Gamification happens through task completion, not direct monster combat
- Replace with: Rankings screen + Rewards claiming screen

❌ **Hardcoded Activity Data** in `home/screens/arena_screen.dart`
- Reason: Activities should come from task templates
- Replace with: listTaskTemplates() from repository

❌ **Mock PostModel** in `social/models/`
- Reason: Backend provides SocialFeedItemModel
- Replace with: Direct use of SocialFeedItemModel

❌ **Mock BioData** in `clinical/models/bio_data_model.dart`
- Reason: Backend RecordModel has all biometric fields
- Replace with: RecordModel directly

### 8.2 WHAT REMAINS

✅ **UI-Specific Components** (Safe to keep):
- `MissionTile` widget - displays task UI
- `BioRadarChart` widget - visualizes record data
- `WeightLineChart` widget - visualizes weight trend
- Theme colors and constants
- Custom widgets that format backend data

---

## SECTION 9: DATA FLOW EXAMPLE - END-TO-END

### Example: Patient Completing a Daily Task

```
UI (DailyTasksScreen)
  ↓
User taps "Complete" on a task
  ↓
Call: ref.read(clinicalRepositoryProvider).completeTask(taskId)
  ↓
Repository delegates to ClinicalApi.completeTask(taskId)
  ↓
ClinicalApi: POST /tasks/{id}/complete
  ↓
Backend processes completion, updates PlayerStatsModel
  ↓
invalidate(dailyTasksProvider) in UI
  ↓
dailyTasksProvider fetches updated list via listTodayTasks()
  ↓
UI rebuilds with updated tasks
  ↓
Optionally also invalidate(playerStatsProvider) to show new XP
```

### Example: Doctor Assigning Tasks to Patient

```
UI (TaskAssignmentScreen)
  ↓
Doctor selects template and patients, picks due date
  ↓
Call: ref.read(clinicalRepositoryProvider)
       .bulkAssignTaskTemplate(templateId, patientIds, dueDate)
  ↓
Repository: POST /task-assignments/bulk
  ↓
Backend creates TaskAssignmentModels for each patient
  ↓
invalidate(myTasksProvider) or call different patient's tasks
  ↓
UI shows confirmation
```

---

## SECTION 10: IMPLEMENTATION CHECKLIST

### Phase 1: Foundation (Week 1)
- [ ] Create missing models (StaffInvitationModel, AuditLogModel, RecordStatsModel, ClaimRewardModel)
- [ ] Add all Riverpod providers to clinical_providers.dart
- [ ] Verify ApiClinicalRepository implements all abstract methods
- [ ] Add flutter_secure_storage to pubspec.yaml for token persistence
- [ ] Create routing_provider.dart for role-based navigation

### Phase 2: Authentication (Week 1)
- [ ] Integrate real login endpoint (or add to backend if missing)
- [ ] Implement token persistence with flutter_secure_storage
- [ ] Add token refresh logic to ClinicalApi
- [ ] Update LoginScreen to call real authentication
- [ ] Test auth flow end-to-end

### Phase 3: Feature Cleanup (Week 2)
- [ ] Delete duplicate arena_screen.dart in home/
- [ ] Delete gamification game_provider.dart (mock game logic)
- [ ] Update SocialScreen to use socialFeedProvider
- [ ] Move PostModel to social feature folder (not shared)
- [ ] Move BioData to clinical feature folder (not shared)

### Phase 4: New Features - Management Screens (Week 2-3)
- [ ] Create tenants feature with TenantListScreen
- [ ] Create staff feature with StaffListScreen, StaffInvitationScreen
- [ ] Create patients feature with PatientListScreen
- [ ] Create dashboard feature with DashboardScreen
- [ ] Create plans feature with PlansScreen

### Phase 5: New Features - Gamification Screens (Week 3)
- [ ] Create rankings feature with RankingScreen (detailed + simple)
- [ ] Create rewards feature with RewardsScreen (list + claim)
- [ ] Create player_stats_screen in features/gamification/screens
- [ ] Wire up reward claiming to backend claimReward()

### Phase 6: Integration & Testing (Week 4)
- [ ] Update main_screen.dart with role-based navigation
- [ ] Test all screens with actual backend
- [ ] Verify token refresh on 401
- [ ] Load test with multiple concurrent API calls
- [ ] Verify error handling on network failures

### Phase 7: Documentation (Week 4)
- [ ] Update API_INTEGRATION.md with new screens
- [ ] Create SCREENS.md documenting all UI screens and their data sources
- [ ] Add examples for each feature in USAGE_EXAMPLES.md
- [ ] Document role-based access in AUTH_ROLES.md

---

## SECTION 11: DETAILED SCREEN SPECIFICATIONS

### Screen Template

```dart
// lib/src/features/[feature]/screens/[name]_screen.dart

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../../shared/providers/clinical_providers.dart';

class MyScreen extends ConsumerWidget {
  const MyScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // 1. Check auth/role
    final auth = ref.watch(authProvider);
    if (auth.role != 'doctor' && auth.role != 'owner') {
      return Scaffold(
        body: Center(child: Text('Access denied for role: ${auth.role}')),
      );
    }

    // 2. Watch provider
    final dataAsync = ref.watch(someProvider);

    // 3. Build UI
    return Scaffold(
      appBar: AppBar(title: const Text('Screen Title')),
      body: dataAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => Center(child: Text('Error: $err')),
        data: (data) {
          if (data.isEmpty) {
            return const Center(child: Text('No data'));
          }
          return ListView.builder(
            itemCount: data.length,
            itemBuilder: (context, index) {
              return ListTile(
                title: Text(data[index].toString()),
              );
            },
          );
        },
      ),
    );
  }
}
```

---

## SECTION 12: MIGRATION PATHS FOR EXISTING SCREENS

### Evolution Screen
**Current:** Uses mock data + `myRecordsProvider`  
**Update Required:**
```dart
// ADD display of record stats
final statsAsync = ref.watch(recordStatsProvider);
statsAsync.whenData((stats) {
  // Show average weight, trends, etc.
});
```

### Daily Tasks Screen
**Current:** Uses `dailyTasksProvider` ✅  
**Status:** Keep as-is, verify it still works after backend changes

### Social Screen
**Current:** Uses mock PostModel  
**Update Required:**
```dart
// REPLACE with:
final feedAsync = ref.watch(socialFeedProvider);
feedAsync.whenData((feedItems) {
  // Build list from SocialFeedItemModel
});
```

### Login Screen
**Current:** Mocks auth  
**Update Required:**
```dart
// CALL real endpoint (add to repository):
// Future<AuthState> login(String email, String password);
final auth = await ref.read(clinicalRepositoryProvider)
    .login(email, password);
ref.read(authProvider.notifier).state = auth;
```

---

## SECTION 13: COMMON PATTERNS & BEST PRACTICES

### Pattern 1: Role-Gated Screen Access
```dart
if (!['owner', 'doctor'].contains(ref.watch(authProvider).role)) {
  return Scaffold(
    body: Center(child: Text('Unauthorized')),
  );
}
```

### Pattern 2: Invalidate Provider After Action
```dart
await ref.read(clinicalRepositoryProvider).completeTask(id);
ref.invalidate(dailyTasksProvider);
ref.invalidate(playerStatsProvider); // Refresh stats too
```

### Pattern 3: FutureProvider with Caching
```dart
final userDataProvider = FutureProvider((ref) async {
  return ref.watch(clinicalRepositoryProvider).getMyStaffContext();
});
// Auto-cached by Riverpod until invalidated
```

### Pattern 4: Error Handling in UI
```dart
dataAsync.whenData((data) => /* build */);
dataAsync.whenError((err, st) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text('Error: $err')),
  );
});
```

### Pattern 5: Loading State
```dart
if (dataAsync.isLoading) {
  return Center(child: CircularProgressIndicator());
}
```

---

## SECTION 14: OPEN QUESTIONS & CLARIFICATIONS NEEDED

1. **Login Endpoint**
   - Q: Does backend have `/auth/login` endpoint?
   - Current: Mocked in LoginScreen
   - Action: Clarify endpoint and response format

2. **Token Refresh**
   - Q: Does backend support refresh tokens?
   - Current: No refresh logic
   - Action: Implement if backend supports

3. **Real-time Updates**
   - Q: Should feeds/rankings update in real-time (WebSocket)?
   - Current: Poll-based with FutureProvider
   - Action: Consider WebSocket if needed

4. **Pagination**
   - Q: Do list endpoints support pagination?
   - Current: No pagination in models
   - Action: Add offset/limit params if needed

5. **File Uploads**
   - Q: Does backend support patient profile images or documents?
   - Current: Not modeled
   - Action: Add file upload endpoints if available

6. **Filtering & Sorting**
   - Q: Do list endpoints support filter/sort parameters?
   - Current: No query parameters in repository methods
   - Action: Add query parameter support if needed

---

## SECTION 15: TESTING STRATEGY

### Unit Tests
- Test model JSON serialization/deserialization
- Test repository method signatures
- Test provider creation

### Integration Tests
- Test end-to-end data flow (UI → Repository → API → UI)
- Test role-based access control
- Test error scenarios (network failure, 401, 500)

### Widget Tests
- Test screen rendering with mock providers
- Test user interactions (tap, scroll)
- Test role-based screen hiding

### Backend Integration Tests
- Run against actual backend API
- Verify all endpoints respond correctly
- Test authentication and authorization

---

## SECTION 16: DEPLOYMENT CHECKLIST

- [ ] All endpoints tested against backend
- [ ] No console errors or warnings
- [ ] Mock providers removed or moved to tests
- [ ] Error messages are user-friendly
- [ ] Loading states show appropriate UI
- [ ] Token persistence works across app restarts
- [ ] Role-based access enforced on all screens
- [ ] API_INTEGRATION.md updated with new screens
- [ ] README.md updated with setup instructions
- [ ] All dead code removed
- [ ] Code formatted with `dart format`
- [ ] Performance profiled (no jank)
- [ ] Tested on actual devices

---

## CONCLUSION

Your backend API is **well-designed** with 12 complete resource groups. The frontend **foundation is solid** with correct models, repositories, and providers. 

**Primary work needed:**
1. Create missing models for invitations, audit logs, stats
2. Add missing Riverpod providers
3. Delete mock/gamification screens
4. Create management screens for staff, patients, tenants, rewards, rankings
5. Implement real authentication
6. Update navigation to be role-based

**Timeline:** 4 weeks for full implementation with testing.

**Estimated Complexity:** Medium - straightforward CRUD screens, standard Riverpod patterns, no complex state management needed.

**Risk Level:** Low - changes are incremental, backend contract is stable, existing screens can be kept and enhanced.

---

**Document Version:** 1.0  
**Last Updated:** March 18, 2026  
**Next Review:** After implementation Phase 1
