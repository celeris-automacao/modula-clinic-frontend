import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/brazilian_date.dart';
import '../../../shared/utils/error_catalog.dart';
import '../../../shared/models/record_model.dart';
import 'record_create_screen.dart';

class RecordListScreen extends ConsumerWidget {
  const RecordListScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final recordsAsync = ref.watch(myRecordsProvider);

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          'Jornada Biométrica',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            color: isDark ? Colors.white : Colors.black87,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const RecordCreateScreen()),
          ).then((_) => ref.invalidate(myRecordsProvider));
        },
        backgroundColor: AppColors.primary,
        child: const Icon(Icons.add_chart_rounded),
      ),
      body: recordsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
          ),
        ),
        data: (records) {
          if (records.isEmpty) {
            return _buildEmptyState();
          }

          // Ordenar por data (mais recente primeiro para a lista, antigo primeiro para o gráfico)
          final sortedRecords = List<RecordModel>.from(records)
            ..sort(
              (a, b) => (b.createdAt ?? DateTime.now()).compareTo(
                a.createdAt ?? DateTime.now(),
              ),
            );

          return SingleChildScrollView(
            child: Column(
              children: [
                _TrendChartHeader(records: sortedRecords.reversed.toList()),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Histórico Detalhado',
                        style: GoogleFonts.outfit(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 16),
                      ...List.generate(sortedRecords.length, (index) {
                        final record = sortedRecords[index];
                        final previousRecord =
                            (index + 1 < sortedRecords.length)
                            ? sortedRecords[index + 1]
                            : null;

                        return _RecordCard(
                          record: record,
                          previousRecord: previousRecord,
                        );
                      }),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.auto_graph_rounded, size: 80, color: Colors.grey[300]),
          const SizedBox(height: 16),
          Text(
            'Sua jornada começa aqui',
            style: GoogleFonts.outfit(
              color: Colors.grey[600],
              fontSize: 18,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Adicione seu primeiro registro biométrico',
            style: GoogleFonts.outfit(color: Colors.grey[500]),
          ),
        ],
      ),
    );
  }
}

class _TrendChartHeader extends StatelessWidget {
  final List<RecordModel> records;

  const _TrendChartHeader({required this.records});

  @override
  Widget build(BuildContext context) {
    // Pegar apenas os últimos 7 para não poluir
    final chartData = records.length > 7
        ? records.sublist(records.length - 7)
        : records;

    return Container(
      height: 300, // Aumentado levemente para dar mais ar
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardTheme.color ?? Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Visão Geral de Progresso',
                style: GoogleFonts.outfit(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: Colors.grey[800],
                ),
              ),
              _buildChartLegend(),
            ],
          ),
          const SizedBox(height: 32),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(right: 16, left: 0),
              child: LineChart(
                LineChartData(
                  gridData: FlGridData(show: false),
                  titlesData: FlTitlesData(show: false),
                  borderData: FlBorderData(show: false),
                  lineTouchData: LineTouchData(
                    touchTooltipData: LineTouchTooltipData(
                      getTooltipColor: (_) => const Color(0xFF2E3440),
                      tooltipBorderRadius: BorderRadius.circular(8),
                      tooltipMargin: 12,
                      tooltipPadding: const EdgeInsets.all(12),
                      fitInsideHorizontally: true,
                      fitInsideVertically: true,
                      maxContentWidth: 150,
                      getTooltipItems: (List<LineBarSpot> touchedSpots) {
                        return touchedSpots.map((barSpot) {
                          final flSpot = barSpot;
                          String label = '';
                          Color color = Colors.white;
                          if (barSpot.barIndex == 0) {
                            label = 'Peso: ';
                            color = AppColors.primary;
                          } else if (barSpot.barIndex == 1) {
                            label = 'Músc: ';
                            color = const Color(0xFF00D29D);
                          } else {
                            label = 'Gord: ';
                            color = Colors.deepOrangeAccent;
                          }

                          return LineTooltipItem(
                            '',
                            const TextStyle(),
                            children: [
                              TextSpan(
                                text: label,
                                style: GoogleFonts.outfit(
                                  color: Colors.white70,
                                  fontSize: 12,
                                ),
                              ),
                              TextSpan(
                                text: '${flSpot.y.toStringAsFixed(1)} kg',
                                style: GoogleFonts.outfit(
                                  color: color,
                                  fontSize: 13,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ],
                          );
                        }).toList();
                      },
                    ),
                  ),
                  lineBarsData: [
                    _lineData(chartData, (r) => r.weight, AppColors.primary),
                    _lineData(
                      chartData,
                      (r) => r.skeletalMuscleMass,
                      const Color(0xFF00D29D),
                    ),
                    _lineData(
                      chartData,
                      (r) => r.bodyFatMass,
                      Colors.deepOrangeAccent,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildChartLegend() {
    return Row(
      children: [
        _LegendItem(color: AppColors.primary, label: 'Peso'),
        const SizedBox(width: 8),
        _LegendItem(color: const Color(0xFF00D29D), label: 'Músc'),
        const SizedBox(width: 8),
        _LegendItem(color: Colors.deepOrangeAccent, label: 'Gord'),
      ],
    );
  }

  LineChartBarData _lineData(
    List<RecordModel> data,
    double Function(RecordModel) prop,
    Color color,
  ) {
    return LineChartBarData(
      spots: List.generate(
        data.length,
        (i) => FlSpot(i.toDouble(), prop(data[i])),
      ),
      isCurved: true,
      color: color,
      barWidth: 3,
      dotData: FlDotData(show: data.length < 10),
      belowBarData: BarAreaData(
        show: true,
        color: color.withValues(alpha: 0.1),
      ),
    );
  }
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;

  const _LegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 4),
        Text(
          label,
          style: GoogleFonts.outfit(fontSize: 10, color: Colors.grey[600]),
        ),
      ],
    );
  }
}

class _RecordCard extends StatelessWidget {
  final RecordModel record;
  final RecordModel? previousRecord;

  const _RecordCard({required this.record, this.previousRecord});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardTheme.color ?? Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'PESO TOTAL',
                    style: GoogleFonts.outfit(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.2,
                      color: Colors.grey,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        record.weight.toStringAsFixed(1),
                        style: GoogleFonts.outfit(
                          fontSize: 24,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(
                          'kg',
                          style: GoogleFonts.outfit(
                            fontSize: 14,
                            color: Colors.grey,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      _DeltaBadge(
                        current: record.weight,
                        previous: previousRecord?.weight,
                        inverse: true, // Perder peso é bom
                      ),
                    ],
                  ),
                ],
              ),
              _DateBadge(date: record.createdAt),
            ],
          ),
          const Divider(height: 32),
          Row(
            children: [
              Expanded(
                child: _MetricTile(
                  label: 'Músculo',
                  value: record.skeletalMuscleMass,
                  previous: previousRecord?.skeletalMuscleMass,
                  color: const Color(0xFF00D29D),
                  icon: Icons.fitness_center_rounded,
                ),
              ),
              Container(height: 40, width: 1, color: Colors.grey[100]),
              Expanded(
                child: _MetricTile(
                  label: 'Gordura',
                  value: record.bodyFatMass,
                  previous: previousRecord?.bodyFatMass,
                  color: Colors.deepOrangeAccent,
                  icon: Icons.water_drop_rounded,
                  inverse: true, // Perder gordura é bom
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _MetricTile extends StatelessWidget {
  final String label;
  final double value;
  final double? previous;
  final Color color;
  final IconData icon;
  final bool inverse;

  const _MetricTile({
    required this.label,
    required this.value,
    this.previous,
    required this.color,
    required this.icon,
    this.inverse = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 14, color: color.withValues(alpha: 0.5)),
            const SizedBox(width: 6),
            Text(
              label,
              style: GoogleFonts.outfit(fontSize: 12, color: Colors.grey),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              '${value.toStringAsFixed(1)} kg',
              style: GoogleFonts.outfit(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
            const SizedBox(width: 6),
            _DeltaBadge(
              current: value,
              previous: previous,
              inverse: inverse,
              compact: true,
            ),
          ],
        ),
      ],
    );
  }
}

class _DeltaBadge extends StatelessWidget {
  final double current;
  final double? previous;
  final bool inverse;
  final bool compact;

  const _DeltaBadge({
    required this.current,
    this.previous,
    this.inverse = false,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    if (previous == null) return const SizedBox.shrink();

    final delta = current - previous!;
    if (delta == 0) return const SizedBox.shrink();

    final isPositiveEvolution = inverse ? delta < 0 : delta > 0;
    final color = isPositiveEvolution ? Colors.green : Colors.red;
    final icon = delta > 0 ? Icons.arrow_drop_up : Icons.arrow_drop_down;
    final absDelta = delta.abs().toStringAsFixed(1);

    if (compact) {
      return Row(
        children: [
          Icon(icon, size: 16, color: color),
          Text(
            absDelta,
            style: GoogleFonts.outfit(
              fontSize: 10,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
        ],
      );
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Row(
        children: [
          Icon(icon, size: 16, color: color),
          Text(
            absDelta,
            style: GoogleFonts.outfit(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _DateBadge extends StatelessWidget {
  final DateTime? date;

  const _DateBadge({this.date});

  @override
  Widget build(BuildContext context) {
    final recordDate = date;
    if (recordDate == null) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.grey[100],
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        formatBrazilianDate(recordDate.toUtc().toIso8601String()),
        style: GoogleFonts.outfit(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: Colors.grey[600],
        ),
      ),
    );
  }
}
