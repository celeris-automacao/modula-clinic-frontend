import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:percent_indicator/percent_indicator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class PlayerProfileScreen extends ConsumerWidget {
  const PlayerProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statsAsync = ref.watch(playerStatsProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          'Meu painel',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            color: isDark ? Colors.white : Colors.black87,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
      ),
      body: statsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => Center(
          child: Text(
            ErrorCatalog.messageFor(err),
            textAlign: TextAlign.center,
          ),
        ),
        data: (stats) {
          final progress = (stats.totalXp / stats.nextLevelXp).clamp(0.0, 1.0);

          return SingleChildScrollView(
            physics: const BouncingScrollPhysics(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildHeroProfile(context, stats, progress),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 32, 20, 100),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'EFICIÊNCIA BIOLÓGICA',
                            style: GoogleFonts.outfit(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: AppColors.accentHealth,
                              letterSpacing: 1.5,
                            ),
                          ),
                          const Icon(
                            Icons.auto_awesome,
                            color: Colors.amber,
                            size: 14,
                          ),
                        ],
                      ),
                      const SizedBox(height: 20),
                      ...[
                        _buildStatCard(
                          label: 'Pontuação de vitalidade',
                          value: '${stats.totalXp}',
                          unit: 'pontos',
                          icon: FontAwesomeIcons.boltLightning,
                          color: Colors.amber,
                          info:
                              'Sua pontuação total acumulada através de missões e hábitos saudáveis.',
                        ),
                        _buildStatCard(
                          label: 'Impacto biológico',
                          value: '${stats.totalDamageDealt}',
                          unit: 'dano',
                          icon: FontAwesomeIcons.fireFlameCurved,
                          color: Colors.redAccent,
                          info:
                              'Representa a intensidade das suas atividades de alto impacto.',
                        ),
                        _buildStatCard(
                          label: 'Nível de Maestria',
                          value: '${stats.level}',
                          unit: 'nível',
                          icon: FontAwesomeIcons.shieldHalved,
                          color: AppColors.primary,
                          info: 'Seu patamar atual na jornada HealthQuest.',
                        ),
                        _buildStatCard(
                          label: 'Próxima Meta',
                          value: '${stats.nextLevelXp}',
                          unit: 'XP',
                          icon: FontAwesomeIcons.chartLine,
                          color: AppColors.accentTasks,
                          info:
                              'Pontuação necessária para atingir o próximo nível de bio-evolução.',
                        ),
                      ],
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

  Widget _buildHeroProfile(
    BuildContext context,
    dynamic stats,
    double progress,
  ) {
    return Stack(
      alignment: Alignment.bottomCenter,
      clipBehavior: Clip.none,
      children: [
        // Mesh Gradient Background Simulation
        Container(
          height: 220, // Reduzido levemente
          width: double.infinity,
          decoration: const BoxDecoration(color: Color(0xFF161618)),
          child: Stack(
            children: [
              Positioned(
                top: -50,
                right: -50,
                child: Container(
                  width: 200,
                  height: 200,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        AppColors.primary.withValues(alpha: 0.3),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
              Positioned(
                bottom: -30,
                left: -20,
                child: Container(
                  width: 150,
                  height: 150,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        AppColors.accentHealth.withValues(alpha: 0.2),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      Theme.of(context).scaffoldBackgroundColor,
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),

        // Avatar & Info
        Positioned(
          bottom: -10, // Subido levemente
          child: Column(
            children: [
              CircularPercentIndicator(
                radius: 55, // Reduzido levemente para compacidade
                lineWidth: 7,
                percent: progress,
                animation: true,
                circularStrokeCap: CircularStrokeCap.round,
                backgroundColor: Colors.white.withValues(alpha: 0.05),
                linearGradient: const LinearGradient(
                  colors: [AppColors.primary, Color(0xFF918AFF)],
                ),
                center: Container(
                  width: 95,
                  height: 95,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    color: Color(0xFF1E1E21),
                  ),
                  child: Center(
                    child: Icon(
                      FontAwesomeIcons.userAstronaut,
                      size: 40,
                      color: Colors.white.withValues(alpha: 0.8),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'EXPLORADOR DE DESEMPENHO',
                style: GoogleFonts.outfit(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 4),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: AppColors.primary.withValues(alpha: 0.3),
                  ),
                ),
                child: Text(
                  'NÍVEL ${stats.level}',
                  style: GoogleFonts.outfit(
                    color: AppColors.primary,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.0,
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStatCard({
    required String label,
    required String value,
    required String unit,
    required IconData icon,
    required Color color,
    required String info,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      decoration: BoxDecoration(
        color: const Color(0xFF161618),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: color, size: 20),
          ),
          const SizedBox(width: 20),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label.toUpperCase(),
                  style: GoogleFonts.outfit(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: Colors.white38,
                    letterSpacing: 1.0,
                  ),
                ),
                const SizedBox(height: 2),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      value,
                      style: GoogleFonts.outfit(
                        fontSize: 22,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Text(
                        unit,
                        style: GoogleFonts.outfit(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: Colors.white24,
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
            child: const Icon(
              Icons.info_outline,
              color: Colors.white12,
              size: 18,
            ),
          ),
        ],
      ),
    );
  }
}
