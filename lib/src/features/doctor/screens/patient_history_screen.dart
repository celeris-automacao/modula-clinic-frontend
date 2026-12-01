import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../core/theme/app_colors.dart';
import '../../../shared/models/record_model.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import 'patient_clinical_notes_screen.dart';

class PatientHistoryScreen extends ConsumerWidget {
  final String patientId;
  final String patientName;

  const PatientHistoryScreen({
    super.key,
    required this.patientId,
    required this.patientName,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final recordsAsync = ref.watch(patientRecordsForDoctorProvider(patientId));

    return Scaffold(
      backgroundColor: AppColors.obsidianBackground,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Prontuário Biométrico',
              style: GoogleFonts.outfit(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
                letterSpacing: 0.5,
              ),
            ),
            Text(
              patientName,
              style: GoogleFonts.outfit(
                fontSize: 12,
                color: Colors.cyanAccent.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
        backgroundColor: AppColors.obsidianBackground,
        elevation: 0,
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          IconButton(
            icon: const Icon(
              Icons.description_outlined,
              color: Colors.orangeAccent,
            ),
            tooltip: 'Evolução clínica',
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => PatientClinicalNotesScreen(
                  patientId: patientId,
                  patientName: patientName,
                ),
              ),
            ),
          ),
          IconButton(
            icon: const Icon(
              FontAwesomeIcons.circlePlus,
              color: Colors.cyanAccent,
            ),
            tooltip: 'Adicionar medição',
            onPressed: () => _showAddRecordDialog(context, ref),
          ),
        ],
      ),
      body: recordsAsync.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.primary),
        ),
        error: (err, _) => _ErrorView(message: ErrorCatalog.messageFor(err)),
        data: (records) {
          if (records.isEmpty) {
            return const _EmptyHistory();
          }

          // Ordenar do mais recente ao mais antigo
          final sorted = List<Map<String, dynamic>>.from(records)
            ..sort((a, b) {
              final aDate =
                  DateTime.tryParse(a['recordedAt'] as String? ?? '') ??
                  DateTime(0);
              final bDate =
                  DateTime.tryParse(b['recordedAt'] as String? ?? '') ??
                  DateTime(0);
              return bDate.compareTo(aDate);
            });

          return RefreshIndicator(
            color: AppColors.primary,
            backgroundColor: AppColors.obsidianSurface,
            onRefresh: () async =>
                ref.invalidate(patientRecordsForDoctorProvider(patientId)),
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: sorted.length,
              itemBuilder: (context, index) {
                final record = sorted[index];
                final isLast = index == 0;
                final previous = index + 1 < sorted.length
                    ? sorted[index + 1]
                    : null;

                return Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: _RecordCard(
                    record: record,
                    previous: previous,
                    isEditable: isLast,
                    onEdit: isLast
                        ? () => _showEditDialog(context, ref, record)
                        : null,
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }

  void _showAddRecordDialog(BuildContext context, WidgetRef ref) {
    final weightCtrl = TextEditingController();
    final muscleCtrl = TextEditingController();
    final fatCtrl = TextEditingController();

    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.obsidianSurface,
        title: Text(
          'Nova Medição Clínica',
          style: GoogleFonts.outfit(
            color: Colors.white,
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _RecordField(
              controller: weightCtrl,
              label: 'Peso (kg)',
              hint: '82.5',
            ),
            const SizedBox(height: 12),
            _RecordField(
              controller: muscleCtrl,
              label: 'Músculo (kg)',
              hint: '33.0',
            ),
            const SizedBox(height: 12),
            _RecordField(
              controller: fatCtrl,
              label: 'Gordura (kg)',
              hint: '17.0',
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('Cancelar', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary),
            onPressed: () async {
              final weight = double.tryParse(weightCtrl.text);
              if (weight == null) return;

              try {
                await ref
                    .read(clinicalRepositoryProvider)
                    .createRecord(
                      // Cria como médico em nome do paciente
                      // ignore: deprecated_member_use
                      _buildRecordModel(
                        patientId,
                        weight,
                        muscleCtrl.text,
                        fatCtrl.text,
                      ),
                    );
                ref.invalidate(patientRecordsForDoctorProvider(patientId));
                if (ctx.mounted) Navigator.pop(ctx);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(ErrorCatalog.messageFor(e))),
                  );
                }
              }
            },
            child: Text(
              'Salvar',
              style: GoogleFonts.outfit(fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
    );
  }

  void _showEditDialog(
    BuildContext context,
    WidgetRef ref,
    Map<String, dynamic> record,
  ) {
    final weightCtrl = TextEditingController(
      text: (record['weight'] as num?)?.toStringAsFixed(1) ?? '',
    );
    final muscleCtrl = TextEditingController(
      text: (record['skeletalMuscleMass'] as num?)?.toStringAsFixed(1) ?? '',
    );
    final fatCtrl = TextEditingController(
      text: (record['bodyFatMass'] as num?)?.toStringAsFixed(1) ?? '',
    );

    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.obsidianSurface,
        title: Row(
          children: [
            const Icon(
              FontAwesomeIcons.penToSquare,
              color: Colors.amberAccent,
              size: 18,
            ),
            const SizedBox(width: 10),
            Text(
              'Editar Último Registro',
              style: GoogleFonts.outfit(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 15,
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Colors.amberAccent.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                'Apenas o registro mais recente pode ser alterado.',
                style: TextStyle(color: Colors.amberAccent, fontSize: 12),
              ),
            ),
            const SizedBox(height: 16),
            _RecordField(
              controller: weightCtrl,
              label: 'Peso (kg)',
              hint: '82.5',
            ),
            const SizedBox(height: 12),
            _RecordField(
              controller: muscleCtrl,
              label: 'Músculo (kg)',
              hint: '33.0',
            ),
            const SizedBox(height: 12),
            _RecordField(
              controller: fatCtrl,
              label: 'Gordura (kg)',
              hint: '17.0',
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('Cancelar', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.amberAccent,
            ),
            onPressed: () async {
              try {
                await ref
                    .read(clinicalRepositoryProvider)
                    .updateLastRecord(record['id'] as String, patientId, {
                      if (weightCtrl.text.isNotEmpty)
                        'weight': double.tryParse(weightCtrl.text),
                      if (muscleCtrl.text.isNotEmpty)
                        'skeletalMuscleMass': double.tryParse(muscleCtrl.text),
                      if (fatCtrl.text.isNotEmpty)
                        'bodyFatMass': double.tryParse(fatCtrl.text),
                    });
                ref.invalidate(patientRecordsForDoctorProvider(patientId));
                if (ctx.mounted) Navigator.pop(ctx);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(ErrorCatalog.messageFor(e))),
                  );
                }
              }
            },
            child: Text(
              'Confirmar',
              style: GoogleFonts.outfit(
                fontWeight: FontWeight.bold,
                color: Colors.black,
              ),
            ),
          ),
        ],
      ),
    );
  }

  RecordModel _buildRecordModel(
    String pId,
    double weight,
    String muscle,
    String fat,
  ) {
    return RecordModel(
      patientId: pId,
      id: null,
      weight: weight,
      skeletalMuscleMass: double.tryParse(muscle) ?? 0,
      bodyFatMass: double.tryParse(fat) ?? 0,
      percentBodyFat: 0,
      visceralFatLevel: 0,
      basalMetabolicRate: 0,
    );
  }
}

class _RecordCard extends StatelessWidget {
  final Map<String, dynamic> record;
  final Map<String, dynamic>? previous;
  final bool isEditable;
  final VoidCallback? onEdit;

  const _RecordCard({
    required this.record,
    this.previous,
    required this.isEditable,
    this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
    final weight = (record['weight'] as num?)?.toDouble() ?? 0;
    final muscle = (record['skeletalMuscleMass'] as num?)?.toDouble();
    final fat = (record['bodyFatMass'] as num?)?.toDouble();
    final isSelf = record['isSelfRegistered'] as bool? ?? true;
    final dateStr = record['recordedAt'] as String? ?? '';
    final date = DateTime.tryParse(dateStr);

    final prevWeight = (previous?['weight'] as num?)?.toDouble();

    return Container(
      decoration: BoxDecoration(
        color: AppColors.obsidianSurface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: isEditable
              ? Colors.amberAccent.withValues(alpha: 0.3)
              : Colors.white.withValues(alpha: 0.05),
          width: isEditable ? 1.5 : 1,
        ),
      ),
      child: Column(
        children: [
          // Header Row
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 8, 0),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                // Date
                Row(
                  children: [
                    Icon(
                      FontAwesomeIcons.calendarCheck,
                      color: Colors.white38,
                      size: 12,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      date != null
                          ? '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}'
                          : '-',
                      style: GoogleFonts.outfit(
                        color: Colors.white54,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
                Row(
                  children: [
                    // Badge de autor
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: isSelf
                            ? Colors.greenAccent.withValues(alpha: 0.12)
                            : Colors.cyanAccent.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: isSelf
                              ? Colors.greenAccent.withValues(alpha: 0.4)
                              : Colors.cyanAccent.withValues(alpha: 0.4),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isSelf
                                ? FontAwesomeIcons.mobileScreen
                                : FontAwesomeIcons.userDoctor,
                            size: 10,
                            color: isSelf
                                ? Colors.greenAccent
                                : Colors.cyanAccent,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            isSelf ? 'Auto-Registro' : 'Avaliação Clínica',
                            style: GoogleFonts.outfit(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: isSelf
                                  ? Colors.greenAccent
                                  : Colors.cyanAccent,
                            ),
                          ),
                        ],
                      ),
                    ),
                    // Edit button (only most recent)
                    if (isEditable)
                      IconButton(
                        padding: const EdgeInsets.all(6),
                        constraints: const BoxConstraints(),
                        icon: const Icon(
                          FontAwesomeIcons.penToSquare,
                          color: Colors.amberAccent,
                          size: 16,
                        ),
                        tooltip: 'Editar último registro',
                        onPressed: onEdit,
                      ),
                  ],
                ),
              ],
            ),
          ),
          const Divider(color: Colors.white12, height: 20),
          // Metrics Row
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _MetricColumn(
                  label: 'PESO',
                  value: '${weight.toStringAsFixed(1)} kg',
                  icon: FontAwesomeIcons.weightScale,
                  color: AppColors.primary,
                  delta: prevWeight != null ? weight - prevWeight : null,
                  inversePositive: true,
                ),
                if (muscle != null)
                  _MetricColumn(
                    label: 'MÚSCULO',
                    value: '${muscle.toStringAsFixed(1)} kg',
                    icon: FontAwesomeIcons.personRunning,
                    color: AppColors.accentHealth,
                  ),
                if (fat != null)
                  _MetricColumn(
                    label: 'GORDURA',
                    value: '${fat.toStringAsFixed(1)} kg',
                    icon: FontAwesomeIcons.droplet,
                    color: Colors.orangeAccent,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MetricColumn extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  final double? delta;
  final bool inversePositive;

  const _MetricColumn({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    this.delta,
    this.inversePositive = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(icon, color: color.withValues(alpha: 0.7), size: 16),
        const SizedBox(height: 6),
        Text(
          label,
          style: GoogleFonts.outfit(
            color: Colors.white38,
            fontSize: 9,
            fontWeight: FontWeight.w700,
            letterSpacing: 1.2,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: GoogleFonts.outfit(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        if (delta != null && delta != 0)
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                delta! < 0 ? Icons.arrow_drop_down : Icons.arrow_drop_up,
                color: (inversePositive ? delta! < 0 : delta! > 0)
                    ? Colors.greenAccent
                    : Colors.redAccent,
                size: 16,
              ),
              Text(
                delta!.abs().toStringAsFixed(1),
                style: TextStyle(
                  fontSize: 10,
                  color: (inversePositive ? delta! < 0 : delta! > 0)
                      ? Colors.greenAccent
                      : Colors.redAccent,
                ),
              ),
            ],
          ),
      ],
    );
  }
}

class _RecordField extends StatelessWidget {
  final TextEditingController controller;
  final String label;
  final String hint;

  const _RecordField({
    required this.controller,
    required this.label,
    required this.hint,
  });

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      style: const TextStyle(color: Colors.white),
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        labelStyle: const TextStyle(color: Colors.white54),
        hintStyle: const TextStyle(color: Colors.white24),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: Colors.white24),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppColors.primary),
        ),
      ),
    );
  }
}

class _EmptyHistory extends StatelessWidget {
  const _EmptyHistory();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            FontAwesomeIcons.fileCircleXmark,
            color: Colors.white24,
            size: 48,
          ),
          const SizedBox(height: 16),
          Text(
            'Nenhuma medição registrada',
            style: GoogleFonts.outfit(color: Colors.white54, fontSize: 16),
          ),
          const SizedBox(height: 8),
          Text(
            'Use o + acima para inserir a primeira avaliação.',
            style: GoogleFonts.outfit(color: Colors.white24, fontSize: 13),
          ),
        ],
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  final String message;
  const _ErrorView({required this.message});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Text(
          'Erro ao carregar: $message',
          style: const TextStyle(color: Colors.redAccent),
          textAlign: TextAlign.center,
        ),
      ),
    );
  }
}
