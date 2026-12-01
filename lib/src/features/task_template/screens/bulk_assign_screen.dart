import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/domain_models.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import '../../../shared/widgets/edit_contact_email_dialog.dart';

class BulkAssignScreen extends ConsumerStatefulWidget {
  final TaskTemplateModel template;

  const BulkAssignScreen({required this.template, super.key});

  @override
  ConsumerState<BulkAssignScreen> createState() => _BulkAssignScreenState();
}

class _BulkAssignScreenState extends ConsumerState<BulkAssignScreen> {
  final _formKey = GlobalKey<FormState>();
  final _dueDateController = TextEditingController();
  final List<String> _selectedPatients = [];
  bool _isLoading = false;

  @override
  void dispose() {
    _dueDateController.dispose();
    super.dispose();
  }

  Future<void> _selectDueDate() async {
    final selected = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 1)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (selected != null) {
      setState(
        () => _dueDateController.text = selected.toString().split(' ')[0],
      );
    }
  }

  Future<void> _submitForm() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedPatients.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selecione pelo menos um paciente')),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      final dueDate = DateTime.parse(_dueDateController.text);
      final repository = ref.read(clinicalRepositoryProvider);

      await repository.bulkAssignTaskTemplate(
        widget.template.id,
        _selectedPatients,
        dueDate,
      );

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tarefas atribuídas com sucesso!')),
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

  @override
  Widget build(BuildContext context) {
    final patientsAsync = ref.watch(patientsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Atribuir Tarefa em Massa'),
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
              // Template Info Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.05),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: AppColors.primary.withValues(alpha: 0.2),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Template',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.grey,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.template.title,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Due Date
              TextFormField(
                controller: _dueDateController,
                readOnly: true,
                decoration: InputDecoration(
                  labelText: 'Data de Vencimento',
                  prefixIcon: const Icon(Icons.calendar_today),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.date_range),
                    onPressed: _selectDueDate,
                  ),
                ),
                onTap: _selectDueDate,
                validator: (v) =>
                    v?.isEmpty ?? true ? 'Selecione uma data' : null,
              ),
              const SizedBox(height: 24),

              // Select Patients
              const Text(
                'Selecione os Pacientes',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),

              patientsAsync.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (err, st) => Text(ErrorCatalog.messageFor(err)),
                data: (patients) {
                  return Column(
                    children: List.generate(patients.length, (index) {
                      final patient = patients[index];
                      final isSelected = _selectedPatients.contains(patient.id);

                      return CheckboxListTile(
                        value: isSelected,
                        secondary: IconButton(
                          tooltip: 'Corrigir e-mail de contato',
                          icon: const Icon(Icons.edit_outlined),
                          onPressed: () async {
                            final email = await showEditContactEmailDialog(
                              context,
                              title: 'E-mail de contato do paciente',
                              currentEmail: patient.email,
                            );
                            if (email == null || !context.mounted) return;
                            try {
                              await ref
                                  .read(clinicalRepositoryProvider)
                                  .updatePatientContactEmail(patient.id, email);
                              ref.invalidate(patientsProvider);
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text(
                                      'E-mail de contato atualizado.',
                                    ),
                                  ),
                                );
                              }
                            } catch (error) {
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text(
                                      ErrorCatalog.messageFor(error),
                                    ),
                                  ),
                                );
                              }
                            }
                          },
                        ),
                        onChanged: (selected) {
                          setState(() {
                            if (selected ?? false) {
                              _selectedPatients.add(patient.id);
                            } else {
                              _selectedPatients.remove(patient.id);
                            }
                          });
                        },
                        title: Text(patient.name),
                        subtitle: Text(patient.email),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      );
                    }),
                  );
                },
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
                      : Text(
                          'Atribuir a ${_selectedPatients.length} paciente${_selectedPatients.length != 1 ? 's' : ''}',
                          style: const TextStyle(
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
