import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/models/record_model.dart';
import '../../../shared/utils/error_catalog.dart';

class RecordCreateScreen extends ConsumerStatefulWidget {
  const RecordCreateScreen({super.key});

  @override
  ConsumerState<RecordCreateScreen> createState() => _RecordCreateScreenState();
}

class _RecordCreateScreenState extends ConsumerState<RecordCreateScreen> {
  final _formKey = GlobalKey<FormState>();
  final _weightController = TextEditingController();
  final _muscleController = TextEditingController();
  final _fatController = TextEditingController();
  final _boneController = TextEditingController();
  final _waterController = TextEditingController();
  bool _isLoading = false;

  @override
  void dispose() {
    _weightController.dispose();
    _muscleController.dispose();
    _fatController.dispose();
    _boneController.dispose();
    _waterController.dispose();
    super.dispose();
  }

  Future<void> _submitForm() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    try {
      final record = RecordModel(
        weight: double.parse(_weightController.text),
        skeletalMuscleMass: double.parse(_muscleController.text),
        bodyFatMass: double.parse(_fatController.text),
        visceralFatLevel: int.parse(_boneController.text),
        basalMetabolicRate: int.parse(_waterController.text),
        percentBodyFat: double.parse(_fatController.text),
      );

      final repository = ref.read(clinicalRepositoryProvider);
      await repository.createRecord(record);

      ref.invalidate(myRecordsProvider);
      ref.invalidate(recordStatsProvider);

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Registro criado com sucesso!')),
      );
      Navigator.pop(context);
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(ErrorCatalog.messageFor(e))));
    } finally {
      setState(() => _isLoading = false);
    }
  }

  String? _validateNumber(String? value) {
    if (value?.isEmpty ?? true) return 'Campo obrigatório';
    final number = double.tryParse(value!);
    if (number == null) return 'Valor inválido';
    if (number < 0) return 'Valor não pode ser negativo';
    return null;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Novo Registro'),
        elevation: 0,
        foregroundColor: Colors.black,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      AppColors.primary,
                      AppColors.primary.withValues(alpha: 0.7),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Registre suas medidas',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Acompanhe sua evolução física ao longo do tempo',
                      style: TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Weight
              TextFormField(
                controller: _weightController,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurface,
                ),
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: 'Peso (kg)',
                  hintText: 'Ex: 75.5',
                  prefixIcon: const Icon(Icons.scale),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                validator: _validateNumber,
              ),
              const SizedBox(height: 16),

              // Muscle
              TextFormField(
                controller: _muscleController,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurface,
                ),
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: 'Músculo (%)',
                  hintText: 'Ex: 35.2',
                  prefixIcon: const Icon(Icons.fitness_center),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                validator: _validateNumber,
              ),
              const SizedBox(height: 16),

              // Fat
              TextFormField(
                controller: _fatController,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurface,
                ),
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: 'Gordura (%)',
                  hintText: 'Ex: 20.5',
                  prefixIcon: const Icon(Icons.opacity),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                validator: _validateNumber,
              ),
              const SizedBox(height: 16),

              // Bone
              TextFormField(
                controller: _boneController,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurface,
                ),
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: 'Gordura Visceral',
                  hintText: 'Ex: 15',
                  prefixIcon: const Icon(Icons.opacity),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                validator: _validateNumber,
              ),
              const SizedBox(height: 16),

              // Water
              TextFormField(
                controller: _waterController,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurface,
                ),
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: 'Taxa Metabólica Basal',
                  hintText: 'Ex: 1500',
                  prefixIcon: const Icon(Icons.local_fire_department),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                validator: _validateNumber,
              ),
              const SizedBox(height: 32),

              // Submit Button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _submitForm,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  child: _isLoading
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            valueColor: AlwaysStoppedAnimation(Colors.white),
                          ),
                        )
                      : const Text(
                          'Registrar Medidas',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
