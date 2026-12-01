import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/record_model.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class WeightInputSheet extends ConsumerStatefulWidget {
  const WeightInputSheet({super.key});

  @override
  ConsumerState<WeightInputSheet> createState() => _WeightInputSheetState();
}

class _WeightInputSheetState extends ConsumerState<WeightInputSheet> {
  final _weightController = TextEditingController();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.only(
        // Isso garante que o teclado não cubra o campo
        bottom: MediaQuery.of(context).viewInsets.bottom,
        left: 24,
        right: 24,
        top: 24,
      ),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
      ),
      // CORREÇÃO: Removemos o 'mainAxisSize' daqui, pois Container não aceita.
      child: Column(
        mainAxisSize: MainAxisSize.min, // Aqui sim, no Column, é necessário
        children: [
          // "Puxador" visual (Handle)
          Container(
            width: 40,
            height: 5,
            decoration: BoxDecoration(
              color: Colors.grey[300],
              borderRadius: BorderRadius.circular(10),
            ),
          ),
          const SizedBox(height: 30),

          const Text(
            "Balança Semanal",
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ),
          const SizedBox(height: 10),
          const Text(
            "Registre seu peso hoje para atualizar o gráfico.",
            style: TextStyle(color: Colors.grey, fontSize: 14),
          ),

          const SizedBox(height: 40),

          // INPUT GIGANTE (Foco no Número)
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              IntrinsicWidth(
                child: TextField(
                  controller: _weightController,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  textAlign: TextAlign.center,
                  autofocus: true, // Abre o teclado automaticamente
                  cursorColor: AppColors.primary,
                  style: const TextStyle(
                    fontSize: 60, // Bem grande
                    fontWeight: FontWeight.bold,
                    color: AppColors.primary,
                    height: 1,
                  ),
                  decoration: const InputDecoration(
                    hintText: "00.0",
                    hintStyle: TextStyle(color: Colors.black12),
                    border: InputBorder.none,
                    contentPadding: EdgeInsets.zero,
                  ),
                ),
              ),
              const SizedBox(width: 5),
              const Text(
                "kg",
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                  color: Colors.grey,
                ),
              ),
            ],
          ),

          const SizedBox(height: 40),

          // BOTÃO SALVAR
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () async {
                if (_weightController.text.isEmpty) return;

                final weight = double.tryParse(
                  _weightController.text.replaceAll(',', '.'),
                );
                if (weight == null) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Peso inválido'),
                      backgroundColor: AppColors.danger,
                    ),
                  );
                  return;
                }

                // build record with all biometric fields
                final newRecord = RecordModel(
                  weight: weight,
                  skeletalMuscleMass: 0,
                  bodyFatMass: 0,
                  percentBodyFat: 0,
                  visceralFatLevel: 0,
                  basalMetabolicRate: 0,
                );

                try {
                  await ref
                      .read(clinicalRepositoryProvider)
                      .createRecord(newRecord);
                  if (!context.mounted) return;
                  Navigator.pop(context); // Fecha o modal

                  // Invalidate cache to refresh records
                  ref.invalidate(myRecordsProvider);

                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        "Peso de ${_weightController.text}kg registrado! Gráfico atualizado.",
                      ),
                      backgroundColor: AppColors.success,
                      behavior: SnackBarBehavior.floating,
                    ),
                  );
                } catch (e) {
                  if (!context.mounted) return;
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(ErrorCatalog.messageFor(e)),
                      backgroundColor: AppColors.danger,
                    ),
                  );
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                padding: const EdgeInsets.symmetric(vertical: 18),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                elevation: 0,
              ),
              child: const Text(
                "CONFIRMAR REGISTRO",
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              ),
            ),
          ),
          const SizedBox(height: 30),
        ],
      ),
    );
  }
}
