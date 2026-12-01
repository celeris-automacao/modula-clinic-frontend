import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/core/theme/app_themes.dart';
import 'package:iclinic_front/src/features/record/screens/metric_detail_screen.dart';
import 'package:iclinic_front/src/features/record/screens/record_stats_screen.dart';
import 'package:iclinic_front/src/shared/models/record_stats_model.dart';
import 'package:iclinic_front/src/shared/providers/clinical_providers.dart';

void main() {
  const lightBackground = Color(0xFFF9F9F9);
  const lightText = Color(0xFF1A1A1A);

  testWidgets('tela de estatísticas usa cores do tema claro', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          recordStatsProvider.overrideWith(
            (ref) async => RecordStatsModel(
              recordsCount: 3,
              totalDamage: 0,
              totalWeightLoss: 0,
              currentLevel: 2,
              progressPercentage: 40,
              nextLevelThreshold: 500,
              rank: 'Recruta',
            ),
          ),
        ],
        child: MaterialApp(
          theme: AppThemes.light,
          home: const RecordStatsScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));
    expect(scaffold.backgroundColor, lightBackground);
    expect(find.text('Índices de Vitalidade'), findsOneWidget);
    expect(find.text('TIER 2'), findsOneWidget);

    final levelText = tester.widget<Text>(find.text('TIER 2'));
    expect(levelText.style?.color, lightText);
  });

  testWidgets('detalhe da métrica respeita o tema claro', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppThemes.light,
        home: const MetricDetailScreen(
          title: 'Indicador',
          value: '12',
          summary: 'Resumo',
          howCalculated: 'Cálculo',
          practicalTips: ['Dica'],
          accentColor: Color(0xFF6C63FF),
          icon: Icons.insights,
        ),
      ),
    );
    await tester.pumpAndSettle();

    final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));
    expect(scaffold.backgroundColor, lightBackground);

    final valueText = tester.widget<Text>(find.text('12'));
    expect(valueText.style?.color, lightText);
    expect(find.text('Dica'), findsOneWidget);
  });
}
