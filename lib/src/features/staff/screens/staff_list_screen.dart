import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/staff_role_option.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import '../../../shared/utils/brl_currency.dart';
import '../../../shared/widgets/edit_contact_email_dialog.dart';
import 'staff_create_screen.dart';

class StaffListScreen extends ConsumerWidget {
  final VoidCallback? onBackFallback;

  const StaffListScreen({super.key, this.onBackFallback});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final staffAsync = ref.watch(staffProvider);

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
        title: const Text('Equipe'),
        elevation: 0,
        foregroundColor: Colors.black,
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const StaffCreateScreen()),
          ).then((_) => ref.invalidate(staffProvider));
        },
        backgroundColor: AppColors.primary,
        child: const Icon(Icons.person_add),
      ),
      body: staffAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
          ),
        ),
        data: (staff) {
          if (staff.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.people, size: 64, color: Colors.grey[300]),
                  const SizedBox(height: 16),
                  Text(
                    'Nenhum membro da equipe',
                    style: TextStyle(color: Colors.grey[600], fontSize: 16),
                  ),
                ],
              ),
            );
          }

          return SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: List.generate(staff.length, (index) {
                final member = staff[index];
                final statusColor = member.status == 'active'
                    ? Colors.green
                    : member.status == 'pending'
                    ? Colors.orange
                    : Colors.red;

                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.grey.shade200),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 52,
                        height: 52,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: AppColors.primary.withValues(alpha: 0.1),
                        ),
                        child: const Icon(
                          FontAwesomeIcons.user,
                          color: AppColors.primary,
                          size: 22,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              member.name,
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              staffRoleDisplayLabel(
                                member.role,
                                roleLabel: member.roleLabel,
                              ),
                              style: TextStyle(
                                fontSize: 12,
                                color: Colors.grey[600],
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              member.email,
                              style: TextStyle(
                                fontSize: 12,
                                color: Colors.grey[600],
                              ),
                            ),
                          ],
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: statusColor.withValues(alpha: 0.1),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              member.status,
                              style: TextStyle(
                                color: statusColor,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          IconButton(
                            tooltip: 'Corrigir e-mail de contato',
                            icon: const Icon(Icons.alternate_email),
                            onPressed: () => _editContactEmail(
                              context,
                              ref,
                              member.id,
                              member.email,
                            ),
                          ),
                          IconButton(
                            tooltip: 'Editar preço particular',
                            icon: const Icon(Icons.payments_outlined),
                            onPressed: () => _editConsultationPrice(
                              context,
                              ref,
                              member.id,
                              member.privateConsultationPrice,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                );
              }),
            ),
          );
        },
      ),
    );
  }

  Future<void> _editContactEmail(
    BuildContext context,
    WidgetRef ref,
    String staffId,
    String currentEmail,
  ) async {
    final email = await showEditContactEmailDialog(
      context,
      title: 'E-mail de contato do profissional',
      currentEmail: currentEmail,
    );
    if (email == null) return;
    try {
      await ref.read(clinicalRepositoryProvider).updateStaff(staffId, {
        'email': email,
      });
      ref.invalidate(staffProvider);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('E-mail de contato atualizado.')),
        );
      }
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(ErrorCatalog.messageFor(error))));
      }
    }
  }

  Future<void> _editConsultationPrice(
    BuildContext context,
    WidgetRef ref,
    String staffId,
    double? currentPrice,
  ) async {
    final controller = TextEditingController(
      text: currentPrice == null
          ? ''
          : formatBrlCurrency(currentPrice).substring(3),
    );
    try {
      final price = await showDialog<double>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('Preço particular da consulta'),
          content: TextField(
            controller: controller,
            autofocus: true,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: const [BrlCurrencyInputFormatter()],
            decoration: const InputDecoration(
              labelText: 'Preço',
              prefixText: 'R\$ ',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              onPressed: () {
                final value = parseBrlCurrency(controller.text);
                if (value == null ||
                    !value.isFinite ||
                    value < 0 ||
                    value > 99999999.99) {
                  ScaffoldMessenger.of(dialogContext).showSnackBar(
                    const SnackBar(content: Text('Informe um preço válido.')),
                  );
                  return;
                }
                Navigator.pop(dialogContext, value);
              },
              child: const Text('Salvar'),
            ),
          ],
        ),
      );
      if (price == null) return;

      await ref.read(clinicalRepositoryProvider).updateStaff(staffId, {
        'privateConsultationPrice': price,
      });
      ref.invalidate(staffProvider);
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Preço atualizado.')));
      }
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(ErrorCatalog.messageFor(error))));
      }
    } finally {
      controller.dispose();
    }
  }
}
