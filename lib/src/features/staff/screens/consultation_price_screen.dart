import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/brl_currency.dart';
import '../../../shared/utils/error_catalog.dart';

class ConsultationPriceScreen extends ConsumerWidget {
  const ConsultationPriceScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final staffAsync = ref.watch(myStaffContextProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Preço da consulta')),
      body: staffAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              ErrorCatalog.messageFor(error),
              textAlign: TextAlign.center,
            ),
          ),
        ),
        data: (staff) {
          if (staff == null) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Seu cadastro profissional ainda não está vinculado à clínica. '
                  'Peça ao administrador para concluir o cadastro.',
                  textAlign: TextAlign.center,
                ),
              ),
            );
          }

          final price = staff.privateConsultationPrice;
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const ListTile(
                leading: Icon(Icons.lock_outline),
                title: Text('Valor particular'),
                subtitle: Text(
                  'Consulte o valor cadastrado pela administração da clínica.',
                ),
              ),
              const Divider(),
              ListTile(
                title: const Text('Preço particular da consulta'),
                trailing: Text(
                  price == null ? 'Não informado' : formatBrlCurrency(price),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
