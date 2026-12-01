import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class PatientClinicalNotesScreen extends ConsumerStatefulWidget {
  final String patientId;
  final String patientName;

  const PatientClinicalNotesScreen({
    super.key,
    required this.patientId,
    required this.patientName,
  });

  @override
  ConsumerState<PatientClinicalNotesScreen> createState() =>
      _PatientClinicalNotesScreenState();
}

class _PatientClinicalNotesScreenState
    extends ConsumerState<PatientClinicalNotesScreen> {
  Future<void> _showCreateDialog() async {
    final encounterType = ValueNotifier<String>('initial');
    final subjectiveCtrl = TextEditingController();
    final objectiveCtrl = TextEditingController();
    final assessmentCtrl = TextEditingController();
    final planCtrl = TextEditingController();
    final nextStepsCtrl = TextEditingController();
    final riskLevel = ValueNotifier<String>('low');
    final scrollController = ScrollController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.obsidianSurface,
        title: Text(
          'Nova Evolucao Clinica',
          style: GoogleFonts.outfit(
            color: Colors.white,
            fontWeight: FontWeight.bold,
          ),
        ),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420, maxHeight: 420),
          child: RawScrollbar(
            controller: scrollController,
            thumbVisibility: true,
            trackVisibility: true,
            thickness: 8,
            radius: const Radius.circular(8),
            child: SingleChildScrollView(
              controller: scrollController,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _buildDropdown('Tipo de consulta', encounterType, const [
                    'initial',
                    'followup',
                    'intercurrence',
                  ]),
                  const SizedBox(height: 10),
                  _buildTextField(
                    subjectiveCtrl,
                    'Subjetivo (queixa/sintomas)',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 10),
                  _buildTextField(
                    objectiveCtrl,
                    'Objetivo (achados/sinais)',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 10),
                  _buildTextField(
                    assessmentCtrl,
                    'Avaliacao clinica',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 10),
                  _buildTextField(planCtrl, 'Plano/conduta', maxLines: 3),
                  const SizedBox(height: 10),
                  _buildTextField(
                    nextStepsCtrl,
                    'Proximos passos',
                    maxLines: 2,
                  ),
                  const SizedBox(height: 10),
                  _buildDropdown('Risco', riskLevel, const [
                    'low',
                    'moderate',
                    'high',
                  ]),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancelar'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                await ref.read(clinicalRepositoryProvider).createClinicalNote({
                  'patientId': widget.patientId,
                  'encounterType': encounterType.value,
                  'subjective': subjectiveCtrl.text,
                  'objective': objectiveCtrl.text,
                  'assessment': assessmentCtrl.text,
                  'plan': planCtrl.text,
                  'nextSteps': nextStepsCtrl.text,
                  'riskLevel': riskLevel.value,
                  'consultationAt': DateTime.now().toIso8601String(),
                });
                ref.invalidate(patientClinicalNotesProvider(widget.patientId));
                if (ctx.mounted) Navigator.pop(ctx);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(ErrorCatalog.messageFor(e))),
                  );
                }
              }
            },
            child: const Text('Salvar'),
          ),
        ],
      ),
    );
  }

  Future<void> _showEditDialog(Map<String, dynamic> note) async {
    final encounterType = ValueNotifier<String>(
      (note['encounterType'] ?? 'followup').toString(),
    );
    final subjectiveCtrl = TextEditingController(
      text: (note['subjective'] ?? '').toString(),
    );
    final objectiveCtrl = TextEditingController(
      text: (note['objective'] ?? '').toString(),
    );
    final assessmentCtrl = TextEditingController(
      text: (note['assessment'] ?? '').toString(),
    );
    final planCtrl = TextEditingController(
      text: (note['plan'] ?? '').toString(),
    );
    final nextStepsCtrl = TextEditingController(
      text: (note['nextSteps'] ?? '').toString(),
    );
    final riskLevel = ValueNotifier<String>(
      (note['riskLevel'] ?? 'low').toString(),
    );
    final scrollController = ScrollController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.obsidianSurface,
        title: Text(
          'Editar Evolucao Clinica',
          style: GoogleFonts.outfit(
            color: Colors.white,
            fontWeight: FontWeight.bold,
          ),
        ),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420, maxHeight: 420),
          child: RawScrollbar(
            controller: scrollController,
            thumbVisibility: true,
            trackVisibility: true,
            thickness: 8,
            radius: const Radius.circular(8),
            child: SingleChildScrollView(
              controller: scrollController,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _buildDropdown('Tipo de consulta', encounterType, const [
                    'initial',
                    'followup',
                    'intercurrence',
                  ]),
                  const SizedBox(height: 10),
                  _buildTextField(
                    subjectiveCtrl,
                    'Subjetivo (queixa/sintomas)',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 10),
                  _buildTextField(
                    objectiveCtrl,
                    'Objetivo (achados/sinais)',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 10),
                  _buildTextField(
                    assessmentCtrl,
                    'Avaliacao clinica',
                    maxLines: 3,
                  ),
                  const SizedBox(height: 10),
                  _buildTextField(planCtrl, 'Plano/conduta', maxLines: 3),
                  const SizedBox(height: 10),
                  _buildTextField(
                    nextStepsCtrl,
                    'Proximos passos',
                    maxLines: 2,
                  ),
                  const SizedBox(height: 10),
                  _buildDropdown('Risco', riskLevel, const [
                    'low',
                    'moderate',
                    'high',
                  ]),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancelar'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                await ref
                    .read(clinicalRepositoryProvider)
                    .updateClinicalNote((note['id'] ?? '').toString(), {
                      'encounterType': encounterType.value,
                      'subjective': subjectiveCtrl.text,
                      'objective': objectiveCtrl.text,
                      'assessment': assessmentCtrl.text,
                      'plan': planCtrl.text,
                      'nextSteps': nextStepsCtrl.text,
                      'riskLevel': riskLevel.value,
                    });
                ref.invalidate(patientClinicalNotesProvider(widget.patientId));
                if (ctx.mounted) Navigator.pop(ctx);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(ErrorCatalog.messageFor(e))),
                  );
                }
              }
            },
            child: const Text('Atualizar'),
          ),
        ],
      ),
    );
  }

  Widget _buildDropdown(
    String label,
    ValueNotifier<String> value,
    List<String> items,
  ) {
    return ValueListenableBuilder<String>(
      valueListenable: value,
      builder: (_, selected, child) {
        return DropdownButtonFormField<String>(
          initialValue: selected,
          dropdownColor: AppColors.obsidianSurface,
          decoration: InputDecoration(
            labelText: label,
            labelStyle: const TextStyle(color: Colors.white70),
            border: const OutlineInputBorder(),
          ),
          style: const TextStyle(color: Colors.white),
          items: items
              .map((i) => DropdownMenuItem(value: i, child: Text(i)))
              .toList(),
          onChanged: (v) {
            if (v != null) value.value = v;
          },
        );
      },
    );
  }

  Widget _buildTextField(
    TextEditingController ctrl,
    String label, {
    int maxLines = 1,
  }) {
    return TextField(
      controller: ctrl,
      maxLines: maxLines,
      style: const TextStyle(color: Colors.white),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: Colors.white70),
        border: const OutlineInputBorder(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final notesAsync = ref.watch(
      patientClinicalNotesProvider(widget.patientId),
    );

    return Scaffold(
      backgroundColor: AppColors.obsidianBackground,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Colors.white),
          onPressed: () => Navigator.of(context).pop(),
          tooltip: 'Voltar',
        ),
        title: Text(
          'Evolucao Clinica',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            color: Colors.white,
          ),
        ),
        backgroundColor: AppColors.obsidianBackground,
        actions: [
          IconButton(
            onPressed: _showCreateDialog,
            icon: const Icon(
              Icons.add_circle_outline,
              color: Colors.cyanAccent,
            ),
            tooltip: 'Nova evolucao',
          ),
        ],
      ),
      body: notesAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            style: const TextStyle(color: Colors.redAccent),
          ),
        ),
        data: (notes) {
          if (notes.isEmpty) {
            return Center(
              child: Text(
                'Sem evolucoes ainda para ${widget.patientName}.',
                style: const TextStyle(color: Colors.white70),
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async =>
                ref.invalidate(patientClinicalNotesProvider(widget.patientId)),
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: notes.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final n = notes[i];
                final date = DateTime.tryParse(
                  (n['consultationAt'] ?? n['createdAt']).toString(),
                );
                final createdAt = DateTime.tryParse(
                  (n['createdAt'] ?? '').toString(),
                );
                final updatedAt = DateTime.tryParse(
                  (n['updatedAt'] ?? '').toString(),
                );
                final wasEdited =
                    createdAt != null &&
                    updatedAt != null &&
                    updatedAt.difference(createdAt).inSeconds.abs() > 1;
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.obsidianSurface,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.white12),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            (n['encounterType'] ?? '-')
                                .toString()
                                .toUpperCase(),
                            style: GoogleFonts.outfit(
                              color: Colors.cyanAccent,
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                          const Spacer(),
                          IconButton(
                            tooltip: 'Editar evolucao',
                            onPressed: () => _showEditDialog(n),
                            icon: const Icon(
                              Icons.edit_outlined,
                              color: Colors.amberAccent,
                              size: 18,
                            ),
                          ),
                          Text(
                            date != null
                                ? '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}'
                                : '-',
                            style: const TextStyle(
                              color: Colors.white54,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      _section('S', n['subjective']),
                      _section('O', n['objective']),
                      _section('A', n['assessment']),
                      _section('P', n['plan']),
                      if ((n['nextSteps'] ?? '').toString().isNotEmpty)
                        _section('Proximos passos', n['nextSteps']),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          if (createdAt != null)
                            _auditChip(
                              Icons.event_note_outlined,
                              'Criado em ${_fmtDateTime(createdAt)}',
                              Colors.white54,
                            ),
                          if (wasEdited)
                            _auditChip(
                              Icons.history_toggle_off,
                              'Ultima edicao ${_fmtDateTime(updatedAt)}',
                              Colors.amberAccent,
                            ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            ),
          );
        },
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _showCreateDialog,
        backgroundColor: AppColors.primary,
        child: const Icon(Icons.note_add_outlined),
      ),
    );
  }

  Widget _section(String label, dynamic value) {
    final text = (value ?? '').toString();
    if (text.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: RichText(
        text: TextSpan(
          children: [
            TextSpan(
              text: '$label: ',
              style: GoogleFonts.outfit(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 12,
              ),
            ),
            TextSpan(
              text: text,
              style: GoogleFonts.outfit(color: Colors.white70, fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }

  Widget _auditChip(IconData icon, String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: color),
          const SizedBox(width: 6),
          Text(
            text,
            style: GoogleFonts.outfit(
              color: color,
              fontSize: 10,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  String _fmtDateTime(DateTime dt) {
    final day = dt.day.toString().padLeft(2, '0');
    final month = dt.month.toString().padLeft(2, '0');
    final year = dt.year;
    final hour = dt.hour.toString().padLeft(2, '0');
    final minute = dt.minute.toString().padLeft(2, '0');
    return '$day/$month/$year $hour:$minute';
  }
}
