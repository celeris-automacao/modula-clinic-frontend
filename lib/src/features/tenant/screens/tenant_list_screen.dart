import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/domain_models.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import '../../../shared/widgets/edit_contact_email_dialog.dart';
import 'tenant_setup_screen.dart';

class TenantListScreen extends ConsumerWidget {
  final VoidCallback? onBackFallback;

  const TenantListScreen({super.key, this.onBackFallback});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tenantsAsync = ref.watch(tenantsProvider);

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
        title: const Text('Clínicas'),
        backgroundColor: AppColors.primary,
        elevation: 0,
      ),
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppColors.primary,
        onPressed: () {
          Navigator.of(
            context,
          ).push(MaterialPageRoute(builder: (_) => const TenantSetupScreen()));
        },
        child: const Icon(FontAwesomeIcons.plus),
      ),
      body: tenantsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, stack) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
          ),
        ),
        data: (tenants) {
          if (tenants.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    FontAwesomeIcons.buildingNgo,
                    size: 64,
                    color: Colors.grey.withValues(alpha: 0.3),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Nenhuma clínica criada',
                    style: TextStyle(fontSize: 18, color: Colors.grey),
                  ),
                ],
              ),
            );
          }

          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: tenants.length,
            itemBuilder: (context, index) {
              final tenant = tenants[index];
              return _TenantCard(tenant: tenant);
            },
          );
        },
      ),
    );
  }
}

class _TenantCard extends ConsumerWidget {
  final TenantModel tenant;

  const _TenantCard({required this.tenant});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statusColor = tenant.status == 'active'
        ? Colors.green
        : tenant.status == 'pending'
        ? Colors.orange
        : Colors.red;

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.primary.withValues(alpha: 0.1),
                  ),
                  child: Icon(
                    FontAwesomeIcons.buildingNgo,
                    color: AppColors.primary,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        tenant.name,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        tenant.responsibleEmail,
                        style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Corrigir e-mail de contato',
                  icon: const Icon(Icons.edit_outlined),
                  onPressed: () async {
                    final email = await showEditContactEmailDialog(
                      context,
                      title: 'E-mail de contato da clínica',
                      currentEmail: tenant.responsibleEmail,
                    );
                    if (email == null || !context.mounted) return;
                    try {
                      await ref
                          .read(clinicalRepositoryProvider)
                          .updateTenantContactEmail(tenant.id, email);
                      ref.invalidate(tenantsProvider);
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('E-mail de contato atualizado.'),
                          ),
                        );
                      }
                    } catch (error) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(ErrorCatalog.messageFor(error)),
                          ),
                        );
                      }
                    }
                  },
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    switch (tenant.status) {
                      'active' => 'ATIVA',
                      'pending' => 'PENDENTE',
                      'inactive' => 'INATIVA',
                      _ => 'DESCONHECIDO',
                    },
                    style: TextStyle(
                      color: statusColor,
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Icon(
                  FontAwesomeIcons.mapPin,
                  size: 12,
                  color: Colors.grey[600],
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '${tenant.address.street}, ${tenant.address.number} - ${tenant.address.city}',
                    style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (tenant.status == 'pending')
              SizedBox(
                width: double.infinity,
                height: 40,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    try {
                      final repository = ref.read(clinicalRepositoryProvider);
                      await repository.activateTenant(tenant.id);
                      ref.invalidate(tenantsProvider);
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Clínica ativada com sucesso!'),
                          ),
                        );
                      }
                    } catch (e) {
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(ErrorCatalog.messageFor(e))),
                        );
                      }
                    }
                  },
                  icon: const Icon(FontAwesomeIcons.circleCheck, size: 14),
                  label: const Text('Ativar Clínica'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.green,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
