import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/domain_models.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../../shared/utils/brl_currency.dart';
import '../../../shared/utils/error_catalog.dart';
import 'plan_detail_screen.dart';

class PlanListScreen extends ConsumerWidget {
  final VoidCallback? onBackFallback;

  const PlanListScreen({super.key, this.onBackFallback});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);
    final tenantId = authState.tenantId;

    final plansAsync = ref.watch(plansProvider);
    final tenantAsync = tenantId != null
        ? ref.watch(tenantProvider(tenantId))
        : const AsyncValue.loading();
    final upgradeRequestAsync = ref.watch(pendingUpgradeRequestProvider);

    final currentPlanId = tenantAsync.valueOrNull?.planId;
    final pendingTargetPlanId = upgradeRequestAsync.valueOrNull?.targetPlanId;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          tooltip: 'Voltar',
          onPressed: () async {
            final didPop = await Navigator.of(context).maybePop();
            if (!didPop) {
              onBackFallback?.call();
            }
          },
        ),
        title: const Text('Planos de Saúde'),
        backgroundColor: AppColors.primary,
        elevation: 0,
      ),
      body: plansAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, stack) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
          ),
        ),
        data: (plans) {
          if (plans.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    FontAwesomeIcons.clipboardList,
                    size: 64,
                    color: Colors.grey.withValues(alpha: 0.3),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Nenhum plano criado',
                    style: TextStyle(fontSize: 18, color: Colors.grey),
                  ),
                ],
              ),
            );
          }

          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: plans.length,
            itemBuilder: (context, index) {
              final plan = plans[index];
              final isCurrent = plan.id == currentPlanId;
              final isPending = plan.id == pendingTargetPlanId;

              return _PlanCard(
                plan: plan,
                isCurrent: isCurrent,
                isPending: isPending,
                hasAnyPending: pendingTargetPlanId != null,
                onTap: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => PlanDetailScreen(plan: plan),
                    ),
                  );
                },
                onRequestUpgrade: () async {
                  try {
                    await ref
                        .read(clinicalRepositoryProvider)
                        .requestPlanUpgrade(plan.id);
                    ref.invalidate(pendingUpgradeRequestProvider);
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Solicitação enviada com sucesso!'),
                        ),
                      );
                    }
                  } catch (e) {
                    if (context.mounted) {
                      final errorMessage = ErrorCatalog.messageFor(e);
                      ScaffoldMessenger.of(
                        context,
                      ).showSnackBar(SnackBar(content: Text(errorMessage)));
                    }
                  }
                },
              );
            },
          );
        },
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  final PlanModel plan;
  final bool isCurrent;
  final bool isPending;
  final bool hasAnyPending;
  final VoidCallback onTap;
  final VoidCallback onRequestUpgrade;

  const _PlanCard({
    required this.plan,
    required this.isCurrent,
    required this.isPending,
    required this.hasAnyPending,
    required this.onTap,
    required this.onRequestUpgrade,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: ListTile(
        onTap: onTap,
        contentPadding: const EdgeInsets.all(16),
        leading: Container(
          width: 50,
          height: 50,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: AppColors.primary.withValues(alpha: 0.1),
          ),
          child: Icon(
            FontAwesomeIcons.heartPulse,
            color: AppColors.primary,
            size: 20,
          ),
        ),
        title: Text(
          plan.name,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(height: 4),
            Text(
              plan.description,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, color: Colors.grey[600]),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.blue.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    formatBrlCurrency(plan.monthlyPrice),
                    style: const TextStyle(
                      color: Colors.blue,
                      fontWeight: FontWeight.w600,
                      fontSize: 12,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.green.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    '${plan.maxPatients} pacientes',
                    style: const TextStyle(
                      color: Colors.green,
                      fontWeight: FontWeight.w600,
                      fontSize: 12,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (isCurrent)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 8),
                decoration: BoxDecoration(
                  color: Colors.green.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.green.shade200),
                ),
                alignment: Alignment.center,
                child: const Text(
                  'Seu Plano Atual',
                  style: TextStyle(
                    color: Colors.green,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              )
            else if (isPending)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 8),
                decoration: BoxDecoration(
                  color: Colors.orange.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.orange.shade200),
                ),
                alignment: Alignment.center,
                child: const Text(
                  'Solicitação em Análise (Pendente)',
                  style: TextStyle(
                    color: Colors.orange,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              )
            else
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: hasAnyPending ? null : onRequestUpgrade,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  child: const Text('Solicitar Mudança'),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
