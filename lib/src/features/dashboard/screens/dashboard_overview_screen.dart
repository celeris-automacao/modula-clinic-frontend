import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class DashboardOverviewScreen extends ConsumerWidget {
  const DashboardOverviewScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final overviewAsync = ref.watch(dashboardOverviewProvider);
    final inactiveAsync = ref.watch(inactivePatientsProvider);

    return Scaffold(
      backgroundColor: AppColors.obsidianBackground,
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            title: Text(
              'Centro de Comando',
              style: GoogleFonts.outfit(
                fontWeight: FontWeight.bold,
                letterSpacing: 1.2,
                color: Colors.white,
              ),
            ),
            backgroundColor: AppColors.obsidianBackground,
            elevation: 0,
            floating: true,
            iconTheme: const IconThemeData(color: Colors.white),
          ),
          SliverToBoxAdapter(
            child: overviewAsync.when(
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.all(40.0),
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              ),
              error: (err, st) =>
                  _ErrorView(error: ErrorCatalog.messageFor(err)),
              data: (overview) {
                final inactivePatients = inactiveAsync.valueOrNull?.length ?? 0;
                final rankingPatients = overview.ranking.length;
                final totalPatients = overview.totalPatients > 0
                    ? overview.totalPatients
                    : rankingPatients + inactivePatients;
                final activePatients = overview.activePatients > 0
                    ? overview.activePatients
                    : overview.activeToday;
                final achievements = overview.recentAchievements.length;
                final engagement = overview.avgEngagementRate.round();

                return Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16.0,
                    vertical: 8.0,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Header Hero Card
                      Container(
                        padding: const EdgeInsets.all(24),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [AppColors.primary, Color(0xFF0F172A)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(24),
                          border: Border.all(
                            color: AppColors.primary.withValues(alpha: 0.3),
                            width: 1,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.primary.withValues(alpha: 0.2),
                              blurRadius: 20,
                              spreadRadius: -5,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  FontAwesomeIcons.shieldHeart,
                                  color: Colors.cyanAccent,
                                  size: 28,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    'Painel de Controle Biológico',
                                    style: GoogleFonts.outfit(
                                      color: Colors.white,
                                      fontSize: 18,
                                      fontWeight: FontWeight.bold,
                                      letterSpacing: 1.1,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            Text(
                              'Monitoramento ativo do engajamento em saúde da sua equipe de pacientes associados.',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.7),
                                fontSize: 13,
                                height: 1.4,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 32),

                      Text(
                        'TELEMETRIA DA CLÍNICA',
                        style: GoogleFonts.outfit(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 2.0,
                          color: Colors.white54,
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Estatísticas em Lista (padrão consistente com visão paciente)
                      _StatListCard(
                        label: 'Pacientes monitorados',
                        value: '$totalPatients',
                        unit: 'TOTAL',
                        icon: FontAwesomeIcons.userAstronaut,
                        color: Colors.blueAccent,
                        info:
                            'Total de pacientes atualmente vinculados à sua carteira de acompanhamento.',
                      ),
                      _StatListCard(
                        label: 'Sinais vitais ativos',
                        value: '$activePatients',
                        unit: 'ATIVOS',
                        icon: FontAwesomeIcons.heartPulse,
                        color: Colors.greenAccent,
                        info:
                            'Pacientes com atividade recente registrada no período monitorado.',
                      ),
                      _StatListCard(
                        label: 'Conquistas recentes',
                        value: '$achievements',
                        unit: 'EVENTOS',
                        icon: FontAwesomeIcons.medal,
                        color: Colors.amberAccent,
                        info:
                            'Quantidade de marcos/recompensas recentes alcançados pelos pacientes.',
                      ),
                      _StatListCard(
                        label: 'Engajamento médio',
                        value: '$engagement',
                        unit: '%',
                        icon: FontAwesomeIcons.chartLine,
                        color: Colors.purpleAccent,
                        info:
                            'Percentual médio de adesão da carteira com base em registros e tarefas.',
                      ),

                      const SizedBox(height: 32),

                      // Alerta Informativo Obsidian
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.cyanAccent.withValues(alpha: 0.05),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: Colors.cyanAccent.withValues(alpha: 0.2),
                          ),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(
                              FontAwesomeIcons.circleInfo,
                              color: Colors.cyanAccent,
                              size: 18,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                'A telemetria exibe os dados dos pacientes associados a você através do link multiprofissional.',
                                style: TextStyle(
                                  color: Colors.cyanAccent.withValues(
                                    alpha: 0.8,
                                  ),
                                  fontSize: 12,
                                  height: 1.4,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 32),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _StatListCard extends StatelessWidget {
  final String label;
  final String value;
  final String unit;
  final IconData icon;
  final Color color;
  final String info;

  const _StatListCard({
    required this.label,
    required this.value,
    required this.unit,
    required this.icon,
    required this.color,
    required this.info,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: AppColors.obsidianSurface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.05),
            blurRadius: 15,
            spreadRadius: 2,
          ),
        ],
      ),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color.withValues(alpha: 0.9), size: 18),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: GoogleFonts.outfit(
                    color: Colors.white54,
                    fontSize: 10,
                    letterSpacing: 1.1,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 2),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      value,
                      style: GoogleFonts.outfit(
                        color: Colors.white,
                        fontSize: 26,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(width: 5),
                    Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Text(
                        unit,
                        style: GoogleFonts.outfit(
                          color: Colors.white38,
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Tooltip(
            message: info,
            preferBelow: false,
            waitDuration: const Duration(milliseconds: 250),
            textStyle: const TextStyle(color: Colors.white, fontSize: 12),
            decoration: BoxDecoration(
              color: const Color(0xFF1F1F22),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: color.withValues(alpha: 0.4)),
            ),
            child: Icon(
              Icons.info_outline,
              color: Colors.white.withValues(alpha: 0.25),
              size: 18,
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  final String error;
  const _ErrorView({required this.error});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24.0),
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.redAccent.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.redAccent.withValues(alpha: 0.3)),
        ),
        child: Column(
          children: [
            const Icon(
              FontAwesomeIcons.triangleExclamation,
              color: Colors.redAccent,
              size: 32,
            ),
            const SizedBox(height: 16),
            Text(
              'Falha na Sincronização Telemetrica',
              style: GoogleFonts.outfit(
                color: Colors.redAccent,
                fontWeight: FontWeight.bold,
                fontSize: 16,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              error,
              style: const TextStyle(color: Colors.white70, fontSize: 13),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
