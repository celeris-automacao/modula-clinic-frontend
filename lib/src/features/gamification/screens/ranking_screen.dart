import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/theme/app_colors.dart';
import '../../doctor/screens/patient_history_screen.dart';
import '../../../shared/providers/auth_provider.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class RankingScreen extends ConsumerWidget {
  const RankingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rankingAsync = ref.watch(taskRankingProvider);
    final role = ref.watch(authProvider).role;
    final isClinicalViewer = role == 'doctor' || role == 'assistant';
    final inactivePatientsAsync = isClinicalViewer
        ? ref.watch(inactivePatientsProvider)
        : null;
    final patientsAsync = isClinicalViewer ? ref.watch(patientsProvider) : null;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          isClinicalViewer ? 'ENGAJAMENTO DOS PACIENTES' : 'ARENA DE ELITE',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            letterSpacing: 2.0,
            fontSize: isClinicalViewer ? 16 : 18,
            color: isDark ? Colors.white : Colors.black87,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
      ),
      body: rankingAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => _buildErrorState(err),
        data: (rankingList) {
          if (rankingList.isEmpty) {
            return Center(
              child: Text(
                isClinicalViewer
                    ? 'Sem dados de adesao para a carteira no momento.'
                    : 'Nenhum dado de ranking ainda.',
              ),
            );
          }
          if (isClinicalViewer) {
            return patientsAsync!.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (_, _) => _buildClinicalRankingView(
                context,
                rankingList,
                const [],
                const [],
              ),
              data: (patients) => inactivePatientsAsync!.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (_, _) => _buildClinicalRankingView(
                  context,
                  rankingList,
                  const [],
                  patients,
                ),
                data: (inactivePatients) => _buildClinicalRankingView(
                  context,
                  rankingList,
                  inactivePatients,
                  patients,
                ),
              ),
            );
          }

          // Separate Top 3 from the rest
          final top3 = rankingList.take(3).toList();
          final theRest = rankingList.skip(3).toList();

          // Current User simulation (finding by a specific flag or mapping)
          // For now we'll just show the last one in the list as "You" if requested
          // In a real app we'd find the user's ID
          final currentUserRank = rankingList.firstWhere(
            (r) => r.username.contains(
              'Guerreiro',
            ), // Exemplo: Mock do usuario logado
            orElse: () => rankingList.first,
          );

          return Stack(
            children: [
              CustomScrollView(
                physics: const BouncingScrollPhysics(),
                slivers: [
                  SliverToBoxAdapter(
                    child: _buildFuturisticPodium(context, top3),
                  ),
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 24, 16, 100),
                    sliver: SliverList(
                      delegate: SliverChildBuilderDelegate((context, index) {
                        final rank = theRest[index];
                        return _buildRankingCard(rank, isDark);
                      }, childCount: theRest.length),
                    ),
                  ),
                ],
              ),
              _buildStickyUserRank(context, currentUserRank),
            ],
          );
        },
      ),
    );
  }

  Widget _buildClinicalRankingView(
    BuildContext context,
    List<dynamic> rankingList,
    List<dynamic> inactivePatients,
    List<dynamic> patients,
  ) {
    final topPatients = rankingList.take(3).toList();
    final inactiveById = {for (final p in inactivePatients) p.id as String: p};
    final patientById = <String, dynamic>{};
    final patientByName = <String, dynamic>{};
    for (final p in patients) {
      final id = (p.id as String?) ?? '';
      final supabaseId = (p.supabaseId as String?) ?? '';
      final name = ((p.name as String?) ?? '').toLowerCase().trim();
      if (id.isNotEmpty) patientById[id] = p;
      if (supabaseId.isNotEmpty) patientById[supabaseId] = p;
      if (name.isNotEmpty) patientByName[name] = p;
    }
    final patientsAtRisk = rankingList.where((r) {
      final inactivity = inactiveById[r.userId];
      final patient =
          patientById[r.userId] ??
          patientByName[(r.username as String).toLowerCase().trim()];
      final daysInactive = inactivity?.daysSinceActivity as int? ?? 0;
      final completedTasks = r.completedTasks as int;
      final enrolledDays = _enrolledDays(patient?.createdAt as DateTime?);
      final risk = _computeRisk(
        daysInactive: daysInactive,
        completedTasks: completedTasks,
        enrolledDays: enrolledDays,
      );
      return risk == _RiskLevel.moderate || risk == _RiskLevel.high;
    }).length;
    final avgXp = rankingList.isEmpty
        ? 0
        : (rankingList.fold<int>(0, (sum, r) => sum + (r.totalXp as int)) /
                  rankingList.length)
              .round();

    return CustomScrollView(
      physics: const BouncingScrollPhysics(),
      slivers: [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: Column(
              children: [
                _buildClinicalBanner(
                  title: 'Visao de adesao da sua carteira',
                  subtitle: patientsAtRisk > 0
                      ? '$patientsAtRisk pacientes com risco de baixa adesao. Priorize contato clinico.'
                      : 'Carteira estavel. Nenhum paciente em alerta critico hoje.',
                  icon: FontAwesomeIcons.stethoscope,
                  color: patientsAtRisk > 0 ? Colors.orange : AppColors.success,
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _buildKpiCard(
                        label: 'Pacientes monitorados',
                        value: '${rankingList.length}',
                        color: AppColors.primary,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildKpiCard(
                        label: 'Media de XP',
                        value: '$avgXp',
                        color: AppColors.accentGamification,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildKpiCard(
                        label: 'Em alerta',
                        value: '$patientsAtRisk',
                        color: patientsAtRisk > 0
                            ? Colors.orange
                            : AppColors.success,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Text(
              'Pacientes com maior consistencia',
              style: GoogleFonts.outfit(
                fontWeight: FontWeight.bold,
                color: Colors.white,
                fontSize: 16,
              ),
            ),
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          sliver: SliverList(
            delegate: SliverChildBuilderDelegate((context, index) {
              final rank = rankingList[index];
              final isTop3 = topPatients.any((p) => p.userId == rank.userId);
              final inactivity = inactiveById[rank.userId];
              final patient =
                  patientById[rank.userId] ??
                  patientByName[(rank.username as String).toLowerCase().trim()];
              final internalId = (patient?.id as String?) ?? '';
              return _buildClinicalRankingCard(
                rank,
                inactivity: inactivity,
                patient: patient,
                isTop3: isTop3,
                onTap: () {
                  if (internalId.isEmpty || internalId.startsWith('ranking-')) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'Nao foi possivel abrir o prontuario. Atualize os dados e tente novamente.',
                        ),
                      ),
                    );
                    return;
                  }
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => PatientHistoryScreen(
                        patientId: internalId,
                        patientName: rank.username as String,
                      ),
                    ),
                  );
                },
              );
            }, childCount: rankingList.length),
          ),
        ),
      ],
    );
  }

  Widget _buildClinicalBanner({
    required String title,
    required String subtitle,
    required IconData icon,
    required Color color,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF161618),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 18),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: GoogleFonts.outfit(
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: GoogleFonts.outfit(
                    color: Colors.white70,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildKpiCard({
    required String label,
    required String value,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
      decoration: BoxDecoration(
        color: const Color(0xFF161618),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: GoogleFonts.outfit(
              color: color,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            textAlign: TextAlign.center,
            style: GoogleFonts.outfit(
              color: Colors.white70,
              fontSize: 10,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildClinicalRankingCard(
    dynamic rank, {
    required dynamic inactivity,
    required dynamic patient,
    required bool isTop3,
    VoidCallback? onTap,
  }) {
    final completedTasks = rank.completedTasks as int;
    final daysInactive = inactivity?.daysSinceActivity as int? ?? 0;
    final enrolledDays = _enrolledDays(patient?.createdAt as DateTime?);
    final risk = _computeRisk(
      daysInactive: daysInactive,
      completedTasks: completedTasks,
      enrolledDays: enrolledDays,
    );
    final isAtRisk = risk == _RiskLevel.moderate || risk == _RiskLevel.high;
    final statusText = _riskLabel(risk);
    final statusColor = _riskColor(risk);
    final subtitle = enrolledDays < 3
        ? 'Paciente em adaptacao inicial (dia ${enrolledDays + 1})'
        : daysInactive > 0
        ? 'Sem atividade ha $daysInactive dia(s) • Nivel ${rank.level}'
        : 'Tarefas concluidas: $completedTasks • Nivel ${rank.level}';

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color(0xFF161618),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isAtRisk
                ? statusColor.withValues(alpha: 0.45)
                : (isTop3
                      ? AppColors.success.withValues(alpha: 0.45)
                      : Colors.white12),
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: Colors.white10,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Center(
                child: Text(
                  '#${rank.position}',
                  style: GoogleFonts.outfit(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    rank.username,
                    style: GoogleFonts.outfit(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      fontSize: 14,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: GoogleFonts.outfit(
                      color: Colors.white70,
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: statusColor.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                statusText,
                style: GoogleFonts.outfit(
                  color: statusColor,
                  fontWeight: FontWeight.w700,
                  fontSize: 11,
                ),
              ),
            ),
            const SizedBox(width: 8),
            const Icon(
              FontAwesomeIcons.chevronRight,
              color: Colors.white38,
              size: 12,
            ),
          ],
        ),
      ),
    );
  }

  _RiskLevel _computeRisk({
    required int daysInactive,
    required int completedTasks,
    required int enrolledDays,
  }) {
    // Grace period: novos pacientes nao entram em risco imediatamente.
    if (enrolledDays < 3) return _RiskLevel.onboarding;
    if (daysInactive >= 7 || completedTasks == 0) return _RiskLevel.high;
    if (daysInactive >= 3 || completedTasks <= 1) return _RiskLevel.moderate;
    return _RiskLevel.low;
  }

  int _enrolledDays(DateTime? createdAt) {
    // Safe fallback: se nao temos data de entrada, tratamos como recem-entrante
    // para evitar falso positivo de risco alto.
    if (createdAt == null) return 0;
    return DateTime.now().difference(createdAt).inDays;
  }

  String _riskLabel(_RiskLevel risk) {
    switch (risk) {
      case _RiskLevel.high:
        return 'Alto';
      case _RiskLevel.moderate:
        return 'Moderado';
      case _RiskLevel.low:
        return 'Baixo';
      case _RiskLevel.onboarding:
        return 'Adaptacao';
    }
  }

  Color _riskColor(_RiskLevel risk) {
    switch (risk) {
      case _RiskLevel.high:
        return Colors.redAccent;
      case _RiskLevel.moderate:
        return Colors.orange;
      case _RiskLevel.low:
        return AppColors.success;
      case _RiskLevel.onboarding:
        return const Color(0xFF4FC3F7);
    }
  }

  Widget _buildFuturisticPodium(BuildContext context, List<dynamic> top3) {
    if (top3.isEmpty) return const SizedBox.shrink();

    // Alinha na ordem: 2Âº, 1Âº, 3Âº
    final sortedTop3 = [
      if (top3.length > 1) top3[1] else null,
      if (top3.isNotEmpty) top3[0] else null,
      if (top3.length > 2) top3[2] else null,
    ];

    return Container(
      height: 320,
      padding: const EdgeInsets.symmetric(horizontal: 20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            AppColors.primary.withValues(alpha: 0.15),
            Colors.transparent,
          ],
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: sortedTop3.map((rank) {
          if (rank == null) return const Expanded(child: SizedBox());

          final isFirst = rank.position == 1;
          final heightMultiplier = isFirst
              ? 1.0
              : (rank.position == 2 ? 0.75 : 0.65);
          final color = isFirst
              ? Colors.amber
              : (rank.position == 2
                    ? const Color(0xFFC0C0C0)
                    : const Color(0xFFCD7F32));

          return Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _buildPodiumAvatar(rank, color, isFirst),
                const SizedBox(height: 12),
                Container(
                  width: 80,
                  height: 140 * heightMultiplier,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        color.withValues(alpha: 0.3),
                        color.withValues(alpha: 0.05),
                      ],
                    ),
                    borderRadius: const BorderRadius.only(
                      topLeft: Radius.circular(12),
                      topRight: Radius.circular(12),
                    ),
                    border: Border.all(
                      color: color.withValues(alpha: 0.3),
                      width: 1.5,
                    ),
                  ),
                  child: Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.all(8.0),
                        child: Text(
                          '#${rank.position}',
                          style: GoogleFonts.outfit(
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                            color: color,
                          ),
                        ),
                      ),
                      const Spacer(),
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 4,
                          vertical: 8,
                        ),
                        child: Text(
                          rank.username.split(' ').first,
                          style: GoogleFonts.outfit(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                          textAlign: TextAlign.center,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      Text(
                        '${rank.totalXp} XP',
                        style: GoogleFonts.outfit(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: color,
                        ),
                      ),
                      const SizedBox(height: 8),
                    ],
                  ),
                ),
              ],
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildPodiumAvatar(dynamic rank, Color color, bool isFirst) {
    return Stack(
      alignment: Alignment.center,
      children: [
        if (isFirst)
          Positioned(
            top: -20,
            child: Icon(FontAwesomeIcons.crown, color: color, size: 20),
          ),
        Container(
          padding: const EdgeInsets.all(3),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: color, width: 2),
            boxShadow: [
              BoxShadow(
                color: color.withValues(alpha: 0.3),
                blurRadius: 15,
                spreadRadius: 2,
              ),
            ],
          ),
          child: CircleAvatar(
            radius: isFirst ? 35 : 28,
            backgroundColor: const Color(0xFF1E1E21),
            child: Icon(
              FontAwesomeIcons.userAstronaut,
              size: isFirst ? 30 : 24,
              color: Colors.white,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildRankingCard(dynamic rank, bool isDark) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF161618),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.05),
              shape: BoxShape.circle,
            ),
            child: Center(
              child: Text(
                '${rank.position}',
                style: GoogleFonts.outfit(
                  fontWeight: FontWeight.bold,
                  fontSize: 14,
                  color: Colors.white38,
                ),
              ),
            ),
          ),
          const SizedBox(width: 16),
          CircleAvatar(
            radius: 20,
            backgroundColor: AppColors.primary.withValues(alpha: 0.1),
            child: const Icon(
              FontAwesomeIcons.user,
              size: 16,
              color: Colors.white54,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  rank.username,
                  style: GoogleFonts.outfit(
                    fontWeight: FontWeight.bold,
                    fontSize: 15,
                    color: Colors.white,
                  ),
                ),
                Text(
                  'Lvl ${rank.level} â€¢ EficiÃªncia: ${rank.damage}',
                  style: GoogleFonts.outfit(
                    fontSize: 11,
                    color: Colors.white38,
                  ),
                ),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${rank.totalXp}',
                style: GoogleFonts.outfit(
                  fontWeight: FontWeight.bold,
                  fontSize: 16,
                  color: AppColors.primary,
                ),
              ),
              Text(
                'XP',
                style: GoogleFonts.outfit(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: AppColors.primary.withValues(alpha: 0.5),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStickyUserRank(BuildContext context, dynamic userRank) {
    return Positioned(
      bottom: 20,
      left: 20,
      right: 20,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.primary,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [
            BoxShadow(
              color: AppColors.primary.withValues(alpha: 0.4),
              blurRadius: 20,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: const BoxDecoration(
                color: Colors.white24,
                shape: BoxShape.circle,
              ),
              child: Center(
                child: Text(
                  '#${userRank.position}',
                  style: GoogleFonts.outfit(
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 16),
            const Text(
              'VOCÊ ESTÁ NO CAMINHO!',
              style: TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 14,
              ),
            ),
            const Spacer(),
            Text(
              '${userRank.totalXp} XP',
              style: GoogleFonts.outfit(
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorState(dynamic err) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              FontAwesomeIcons.triangleExclamation,
              size: 50,
              color: Colors.redAccent,
            ),
            const SizedBox(height: 16),
            Text(ErrorCatalog.messageFor(err), textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}

enum _RiskLevel { onboarding, low, moderate, high }
