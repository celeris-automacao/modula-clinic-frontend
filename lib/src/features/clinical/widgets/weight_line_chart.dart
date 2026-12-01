import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';

class WeightLineChart extends StatelessWidget {
  const WeightLineChart({super.key});

  @override
  Widget build(BuildContext context) {
    // LISTA DE DATAS
    final List<String> dates = [
      "01/11", "08/11", "15/11", "22/11", "29/11", "06/12", "13/12", "20/12"
    ];

    // DADOS MOCKADOS
    final List<FlSpot> spots = const [
      FlSpot(0, 82.0),
      FlSpot(1, 81.2),
      FlSpot(2, 80.5),
      FlSpot(3, 79.8),
      FlSpot(4, 79.0),
      FlSpot(5, 78.5),
      FlSpot(6, 78.6),
      FlSpot(7, 77.0),
    ];

    return AspectRatio(
      aspectRatio: 1.70,
      child: Container(
        decoration: const BoxDecoration(
          borderRadius: BorderRadius.all(Radius.circular(18)),
          color: Colors.white,
        ),
        child: Padding(
          padding: const EdgeInsets.only(right: 18, left: 12, top: 24, bottom: 12),
          child: LineChart(
            LineChartData(
              // --- CONFIGURAÇÃO CORRIGIDA PARA FL_CHART 1.1.1 ---
              lineTouchData: LineTouchData(
                touchTooltipData: LineTouchTooltipData(
                  // 1. Função para cor de fundo
                  getTooltipColor: (touchedSpot) => Colors.blueGrey.shade800,
                  
                  // 2. Padding interno do tooltip (opcional, mas fica bonito)
                  tooltipPadding: const EdgeInsets.all(8),

                  // 3. Texto do tooltip
                  getTooltipItems: (List<LineBarSpot> touchedBarSpots) {
                    return touchedBarSpots.map((barSpot) {
                      return LineTooltipItem(
                        '${barSpot.y.toStringAsFixed(1)} kg',
                        const TextStyle(
                          color: Colors.white, 
                          fontWeight: FontWeight.bold,
                          fontSize: 14,
                        ),
                      );
                    }).toList();
                  },
                ),
                handleBuiltInTouches: true,
              ),
              // ---------------------------------------------------
              
              gridData: FlGridData(
                show: true,
                drawVerticalLine: false,
                horizontalInterval: 1,
                getDrawingHorizontalLine: (value) {
                  return FlLine(
                    color: Colors.grey.withValues(alpha: 0.1),
                    strokeWidth: 1,
                  );
                },
              ),
              titlesData: FlTitlesData(
                show: true,
                rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                bottomTitles: AxisTitles(
                  sideTitles: SideTitles(
                    showTitles: true,
                    reservedSize: 30,
                    interval: 1,
                    getTitlesWidget: (value, meta) {
                      final index = value.toInt();
                      if (index < 0 || index >= dates.length) return const SizedBox();
                      return Padding(
                        padding: const EdgeInsets.only(top: 8.0),
                        child: Text(
                          dates[index],
                          style: const TextStyle(
                            fontWeight: FontWeight.bold, 
                            fontSize: 10,
                            color: Colors.grey
                          ),
                        ),
                      );
                    },
                  ),
                ),
                leftTitles: AxisTitles(
                  sideTitles: SideTitles(
                    showTitles: true,
                    interval: 1,
                    getTitlesWidget: leftTitleWidgets,
                    reservedSize: 42,
                  ),
                ),
              ),
              borderData: FlBorderData(show: false),
              minX: 0,
              maxX: 7,
              minY: 76,
              maxY: 83,
              lineBarsData: [
                LineChartBarData(
                  spots: spots,
                  isCurved: true,
                  gradient: const LinearGradient(
                    colors: [AppColors.primary, AppColors.success],
                  ),
                  barWidth: 4,
                  isStrokeCapRound: true,
                  dotData: const FlDotData(show: true),
                  belowBarData: BarAreaData(
                    show: true,
                    gradient: LinearGradient(
                      colors: [
                        AppColors.primary.withValues(alpha: 0.3),
                        AppColors.success.withValues(alpha: 0.0),
                      ],
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget leftTitleWidgets(double value, TitleMeta meta) {
    const style = TextStyle(fontWeight: FontWeight.bold, fontSize: 12, color: Colors.grey);
    return Text('${value.toInt()}kg', style: style, textAlign: TextAlign.left);
  }
}
