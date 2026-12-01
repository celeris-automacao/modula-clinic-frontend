import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/record_model.dart';

class BioRadarChart extends StatelessWidget {
  final RecordModel currentData;
  final RecordModel? previousData; // Opcional: para comparar com o mês anterior

  const BioRadarChart({
    super.key, 
    required this.currentData, 
    this.previousData
  });

  @override
  Widget build(BuildContext context) {
    // Cores definidas para contraste em telas LCD (Android barato) e OLED (iPhone/Samsung Top)
    const gridColor = Color(0xFFE0E0E0);
    const labelColor = Colors.black87;

    return AspectRatio(
      aspectRatio: 1.3,
      child: Padding(
        padding: const EdgeInsets.all(10.0),
        child: RadarChart(
          RadarChartData(
            // Configurações do Radar (Tamanho, lados, etc)
            radarTouchData: RadarTouchData(enabled: true),
            dataSets: _buildDataSets(),
            radarBackgroundColor: Colors.transparent,
            borderData: FlBorderData(show: false),
            radarBorderData: const BorderSide(color: Colors.transparent),
            titlePositionPercentageOffset: 0.2, // Afasta o texto do gráfico
            titleTextStyle: GoogleFonts.inter(
              color: labelColor, 
              fontSize: 12, 
              fontWeight: FontWeight.w600
            ),
            tickCount: 1,
            ticksTextStyle: const TextStyle(color: Colors.transparent),
            gridBorderData: const BorderSide(color: gridColor, width: 2),
            
            // Definição dos Títulos (Pentágono)
            getTitle: (index, angle) {
              final titles = _toRadarMap(currentData).keys.toList();
              return RadarChartTitle(text: titles[index]);
            },
            tickBorderData: const BorderSide(color: gridColor, width: 1),
          ),
          duration: const Duration(milliseconds: 1000), // Animação suave
          curve: Curves.linearToEaseOut,
        ),
      ),
    );
  }

  List<RadarDataSet> _buildDataSets() {
    final currentMap = _toRadarMap(currentData);
    final previousMap = previousData != null ? _toRadarMap(previousData!) : null;

    List<RadarDataSet> sets = [];

    // 1. Dados Anteriores (Sombra cinza no fundo para comparação)
    if (previousMap != null) {
      sets.add(RadarDataSet(
        fillColor: Colors.grey.withValues(alpha: 0.2),
        borderColor: Colors.grey.withValues(alpha: 0.5),
        entryRadius: 2,
        dataEntries: previousMap.values.map((e) => RadarEntry(value: e)).toList(),
        borderWidth: 2,
      ));
    }

    // 2. Dados Atuais (Destaque Roxo/Azul)
    sets.add(RadarDataSet(
      fillColor: AppColors.primary.withValues(alpha: 0.4),
      borderColor: AppColors.primary,
      entryRadius: 4, // Bolinhas nas pontas
      dataEntries: currentMap.values.map((e) => RadarEntry(value: e)).toList(),
      borderWidth: 3,
    ));

    return sets;
  }

  /// Converte o RecordModel para o mapa usado no gráfico.
  /// Normaliza ou mapeia os campos para exibição.
  Map<String, double> _toRadarMap(RecordModel data) {
    return {
      'Peso': data.weight,
      'Músculo': data.skeletalMuscleMass,
      'Gordura (kg)': data.bodyFatMass,
      'Gordura (%)': data.percentBodyFat,
      'Visceral': data.visceralFatLevel.toDouble(),
      'TMB': data.basalMetabolicRate.toDouble() / 100, // Escala para caber no gráfico
    };
  }
}

