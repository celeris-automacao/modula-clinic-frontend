import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class OwnerDashboardScreen extends ConsumerWidget {
  final void Function(int)? onNavigate;

  const OwnerDashboardScreen({super.key, this.onNavigate});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final plansAsync = ref.watch(plansProvider);
    final tenantsAsync = ref.watch(tenantsProvider);
    final staffAsync = ref.watch(staffProvider);

    final plansCount = plansAsync.valueOrNull?.length ?? 0;
    final tenants = tenantsAsync.valueOrNull ?? const [];
    final staff = staffAsync.valueOrNull ?? const [];

    final activeTenants = tenants
        .where((tenant) => tenant.status == 'active')
        .length;
    final pendingTenants = tenants
        .where((tenant) => tenant.status == 'pending')
        .length;
    final activeStaff = staff
        .where((member) => member.status == 'active')
        .length;

    final isLoading =
        plansAsync.isLoading || tenantsAsync.isLoading || staffAsync.isLoading;
    final firstError =
        plansAsync.error ?? tenantsAsync.error ?? staffAsync.error;

    if (isLoading &&
        plansAsync.valueOrNull == null &&
        tenantsAsync.valueOrNull == null &&
        staffAsync.valueOrNull == null) {
      return const Center(child: CircularProgressIndicator());
    }

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(plansProvider);
        ref.invalidate(tenantsProvider);
        ref.invalidate(staffProvider);
      },
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  AppColors.primary,
                  AppColors.primary.withValues(alpha: 0.72),
                ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(18),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Painel do Owner',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Acompanhe a operação da plataforma sem misturar contexto clínico.',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          if (firstError != null)
            Container(
              margin: const EdgeInsets.only(bottom: 16),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.orange.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.orange.shade200),
              ),
              child: Text(
                'Alguns dados não puderam ser carregados. '
                '${ErrorCatalog.messageFor(firstError)}',
                style: TextStyle(color: Colors.orange.shade900),
              ),
            ),
          const Text(
            'Resumo',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _MetricCard(
                  label: 'Clínicas ativas',
                  value: '$activeTenants',
                  color: Colors.green,
                  icon: Icons.local_hospital_outlined,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _MetricCard(
                  label: 'Clínicas pendentes',
                  value: '$pendingTenants',
                  color: Colors.orange,
                  icon: Icons.hourglass_bottom_rounded,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _MetricCard(
                  label: 'Planos',
                  value: '$plansCount',
                  color: Colors.blue,
                  icon: Icons.medical_services_outlined,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _MetricCard(
                  label: 'Equipe ativa',
                  value: '$activeStaff',
                  color: Colors.purple,
                  icon: Icons.groups_2_outlined,
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),
          const Text(
            'Ações rápidas',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          _QuickTip(
            title: 'Clínicas',
            description:
                'Ative tenants pendentes e acompanhe o status operacional.',
            onTap: () => onNavigate?.call(1),
          ),
          const SizedBox(height: 10),
          _QuickTip(
            title: 'Planos',
            description:
                'Revise preços e limites sem entrar na experiência clínica.',
            onTap: () => onNavigate?.call(2),
          ),
          const SizedBox(height: 10),
          _QuickTip(
            title: 'Equipe',
            description:
                'Gerencie profissionais e convites em um fluxo administrativo.',
            onTap: () => onNavigate?.call(3),
          ),
        ],
      ),
    );
  }
}

class _MetricCard extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  final IconData icon;

  const _MetricCard({
    required this.label,
    required this.value,
    required this.color,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.grey.shade200),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 22),
          const SizedBox(height: 14),
          Text(
            value,
            style: TextStyle(
              color: color,
              fontSize: 24,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            label,
            style: TextStyle(color: Colors.grey.shade700, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _QuickTip extends StatelessWidget {
  final String title;
  final String description;
  final VoidCallback? onTap;

  const _QuickTip({required this.title, required this.description, this.onTap});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: onTap == null ? Colors.grey.shade50 : Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Text(
                  description,
                  style: TextStyle(color: Colors.grey.shade700, height: 1.35),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
