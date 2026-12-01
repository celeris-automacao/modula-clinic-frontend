import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:percent_indicator/percent_indicator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/record_stats_model.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import 'metric_detail_screen.dart';

class RecordStatsScreen extends ConsumerWidget {
  const RecordStatsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statsAsync = ref.watch(recordStatsProvider);
    final colors = Theme.of(context).colorScheme;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          'Bio-Performance',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            color: colors.onSurface,
          ),
        ),
        backgroundColor: Theme.of(context).appBarTheme.backgroundColor,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new, color: colors.onSurface, size: 20),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: statsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
            style: TextStyle(color: colors.onSurface),
          ),
        ),
        data: (stats) => _StatsContent(stats: stats),
      ),
    );
  }
}

class _StatsContent extends StatelessWidget {
  final RecordStatsModel stats;

  const _StatsContent({required this.stats});

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _CircularLevelHero(stats: stats),
          const SizedBox(height: 32),
          _HealthInsightPanel(stats: stats),
          const SizedBox(height: 32),
          Text(
            'Índices de Vitalidade',
            style: GoogleFonts.outfit(
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: colors.onSurface,
              letterSpacing: 0.5,
            ),
          ),
          const SizedBox(height: 16),
          _PerformanceIndicatorList(stats: stats),
          const SizedBox(height: 40),
        ],
      ),
    );
  }
}

class _CircularLevelHero extends StatelessWidget {
  final RecordStatsModel stats;

  const _CircularLevelHero({required this.stats});

  @override
  Widget build(BuildContext context) {
    final progress = (stats.progressPercentage / 100).clamp(0.0, 1.0);
    final colors = Theme.of(context).colorScheme;

    return Center(
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: colors.surface,
          borderRadius: BorderRadius.circular(32),
          boxShadow: [
            BoxShadow(
              color: AppColors.primary.withValues(alpha: 0.05),
              blurRadius: 30,
              spreadRadius: 5,
            ),
          ],
        ),
        child: Column(
          children: [
            CircularPercentIndicator(
              radius: 90.0,
              lineWidth: 12.0,
              animation: true,
              percent: progress,
              center: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'TIER ${stats.currentLevel}',
                    style: GoogleFonts.outfit(
                      color: colors.onSurface,
                      fontSize: 26,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  Text(
                    'Em evolução',
                    style: GoogleFonts.outfit(
                      color: colors.onSurface.withValues(alpha: 0.6),
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
              circularStrokeCap: CircularStrokeCap.round,
              backgroundColor: colors.onSurface.withValues(alpha: 0.12),
              linearGradient: LinearGradient(
                colors: [
                  AppColors.primary,
                  const Color(0xFF00D29D), // Emerald accent
                ],
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
              ),
            ),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _HeroStatItem(
                  label: 'STATUS',
                  value: stats.rank.toUpperCase(),
                  color: const Color(0xFF00D29D),
                ),
                Container(
                  height: 30,
                  width: 1,
                  margin: const EdgeInsets.symmetric(horizontal: 24),
                  color: colors.onSurface.withValues(alpha: 0.12),
                ),
                _HeroStatItem(
                  label: 'PROGRESSO',
                  value: '${stats.progressPercentage}%',
                  color: AppColors.primary,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _HeroStatItem extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _HeroStatItem({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final textColor = Theme.of(context).colorScheme.onSurface;
    return Column(
      children: [
        Text(
          label,
          style: GoogleFonts.outfit(
            color: textColor.withValues(alpha: 0.55),
            fontSize: 10,
            fontWeight: FontWeight.bold,
            letterSpacing: 1.5,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: GoogleFonts.outfit(
            color: color,
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
      ],
    );
  }
}

class _HealthInsightPanel extends StatelessWidget {
  final RecordStatsModel stats;

  const _HealthInsightPanel({required this.stats});

  String _generateInsight() {
    if (stats.recordsCount == 0) {
      return 'Inicie sua jornada para gerar insights biométricos.';
    }
    if (stats.totalWeightLoss > 0) {
      return 'Destaque: Você está ${stats.totalWeightLoss.toStringAsFixed(1)}kg mais leve. Seu impacto biométrico indica uma adaptação celular positiva.';
    }
    return 'Você completou ${stats.recordsCount} verificações. Consistência é a chave para a longevidade celular.';
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final insightColor = Theme.of(context).brightness == Brightness.light
        ? const Color(0xFF008F6B)
        : const Color(0xFF00D29D);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            insightColor.withValues(alpha: 0.1),
            Colors.transparent,
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: insightColor.withValues(alpha: 0.18),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.psychology_outlined,
                color: insightColor,
                size: 18,
              ),
              const SizedBox(width: 8),
              Text(
                'INSIGHT DE PERFORMANCE',
                style: GoogleFonts.outfit(
                  color: insightColor,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.0,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            _generateInsight(),
            style: GoogleFonts.outfit(
              color: colors.onSurface.withValues(alpha: 0.85),
              fontSize: 14,
              height: 1.6,
              fontWeight: FontWeight.w400,
            ),
          ),
        ],
      ),
    );
  }
}

class _PerformanceIndicatorList extends StatelessWidget {
  final RecordStatsModel stats;

  const _PerformanceIndicatorList({required this.stats});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _IndicatorActionCard(
          onTap: () => _openMetricDetail(
            context,
            title: 'Impacto Biometrico',
            value: stats.totalDamage.toStringAsFixed(0),
            summary:
                'Representa a intensidade acumulada da evolucao clinica com base nos registros.',
            howCalculated:
                'A metrica considera variacoes positivas de composicao corporal ao longo do tempo.',
            practicalTips: const [
              'Mantenha frequencia de registros semanais.',
              'Siga consistencia alimentar e de treino.',
              'Revise metas periodicamente com seu profissional.',
            ],
            color: AppColors.primary,
            icon: Icons.electric_bolt_rounded,
          ),
          child: _IndicatorCard(
            label: 'Impacto Biometrico',
            value: stats.totalDamage.toStringAsFixed(0),
            subValue: 'Baseado na intensidade clinica',
            color: AppColors.primary,
            icon: Icons.electric_bolt_rounded,
          ),
        ),
        _IndicatorActionCard(
          onTap: () => _openMetricDetail(
            context,
            title: 'Reducao de Massa Adiposa',
            value: '${stats.totalWeightLoss.toStringAsFixed(1)} kg',
            summary:
                'Mostra a reducao acumulada de gordura/massa relacionada aos registros biometricos.',
            howCalculated:
                'Compara medicoes sucessivas e soma ganhos de evolucao corporal na jornada.',
            practicalTips: const [
              'Associe treino de forca e rotina aerobica.',
              'Priorize qualidade do sono e hidratacao.',
              'Evite longos periodos sem registro.',
            ],
            color: Color(0xFF01BFFB),
            icon: Icons.compress_rounded,
          ),
          child: _IndicatorCard(
            label: 'Reducao de Massa Adiposa',
            value: '${stats.totalWeightLoss.toStringAsFixed(1)} kg',
            subValue: 'Evolucao acumulada total',
            color: const Color(0xFF01BFFB),
            icon: Icons.compress_rounded,
          ),
        ),
        _IndicatorActionCard(
          onTap: () => _openMetricDetail(
            context,
            title: 'Vitality Score (Historico)',
            value: '${stats.recordsCount}',
            summary:
                'Indica volume historico de medicoes e consistencia de acompanhamento.',
            howCalculated:
                'Composto pela quantidade de registros clinicos validos acumulados.',
            practicalTips: const [
              'Mantenha cadencia fixa de acompanhamento.',
              'Registre em condicoes semelhantes para comparar melhor.',
              'Use os dados para ajustar plano com o profissional.',
            ],
            color: Color(0xFFFFB300),
            icon: Icons.data_usage_rounded,
          ),
          child: _IndicatorCard(
            label: 'Vitality Score (Historico)',
            value: '${stats.recordsCount}',
            subValue: 'Medicoes biometricas realizadas',
            color: const Color(0xFFFFB300),
            icon: Icons.data_usage_rounded,
          ),
        ),
        _IndicatorActionCard(
          onTap: () => _openMetricDetail(
            context,
            title: 'Janela de Acompanhamento',
            value: '${stats.daysTracked} dias',
            summary:
                'Reflete por quantos dias houve monitoramento ativo com dados registrados.',
            howCalculated:
                'Considera o intervalo entre primeiro e ultimo registro valido da jornada.',
            practicalTips: const [
              'Evite pausas longas sem acompanhamento.',
              'Planeje revisoes regulares com a equipe clinica.',
              'Use o historico para identificar padroes de evolucao.',
            ],
            color: Color(0xFFE91E63),
            icon: Icons.calendar_month_rounded,
          ),
          child: _IndicatorCard(
            label: 'Janela de Acompanhamento',
            value: '${stats.daysTracked} dias',
            subValue: 'Tempo total de otimizacao ativa',
            color: const Color(0xFFE91E63),
            icon: Icons.calendar_month_rounded,
          ),
        ),
      ],
    );
  }

  void _openMetricDetail(
    BuildContext context, {
    required String title,
    required String value,
    required String summary,
    required String howCalculated,
    required List<String> practicalTips,
    required Color color,
    required IconData icon,
  }) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => MetricDetailScreen(
          title: title,
          value: value,
          summary: summary,
          howCalculated: howCalculated,
          practicalTips: practicalTips,
          accentColor: color,
          icon: icon,
        ),
      ),
    );
  }
}

class _IndicatorActionCard extends StatelessWidget {
  final VoidCallback onTap;
  final Widget child;

  const _IndicatorActionCard({required this.onTap, required this.child});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: child,
    );
  }
}

class _IndicatorCard extends StatelessWidget {
  final String label;
  final String value;
  final String subValue;
  final Color color;
  final IconData icon;

  const _IndicatorCard({
    required this.label,
    required this.value,
    required this.subValue,
    required this.color,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: colors.onSurface.withValues(alpha: 0.08),
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Icon(icon, color: color, size: 24),
          ),
          const SizedBox(width: 20),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: GoogleFonts.outfit(
                    color: colors.onSurface.withValues(alpha: 0.68),
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  value,
                  style: GoogleFonts.outfit(
                    color: colors.onSurface,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subValue,
                  style: GoogleFonts.outfit(
                    color: colors.onSurface.withValues(alpha: 0.5),
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          Icon(
            Icons.chevron_right_rounded,
            color: colors.onSurface.withValues(alpha: 0.3),
          ),
        ],
      ),
    );
  }
}
