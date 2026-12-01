import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import '../../../shared/widgets/edit_contact_email_dialog.dart';
import 'patient_history_screen.dart';

class DoctorPatientsScreen extends ConsumerStatefulWidget {
  const DoctorPatientsScreen({super.key});

  @override
  ConsumerState<DoctorPatientsScreen> createState() =>
      _DoctorPatientsScreenState();
}

class _DoctorPatientsScreenState extends ConsumerState<DoctorPatientsScreen> {
  final _searchController = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final rankingAsync = ref.watch(taskRankingProvider);
    final inactiveAsync = ref.watch(inactivePatientsProvider);
    final patientsAsync = ref.watch(patientsProvider);

    final ranking = rankingAsync.valueOrNull ?? const [];
    final inactive = inactiveAsync.valueOrNull ?? const [];

    // Mapa: supabaseId → patient.id (UUID interno)
    // Usado para resolver o ID correto ao navegar para o histórico
    final patientsList = patientsAsync.valueOrNull ?? const [];
    final supabaseIdToInternalId = {
      for (final p in patientsList) p.supabaseId: p.id,
    };

    final query = _query.trim().toLowerCase();

    final filteredRanking = ranking.where((item) {
      return item.username.toLowerCase().contains(query);
    }).toList();

    final filteredInactive = inactive.where((item) {
      return item.name.toLowerCase().contains(query) ||
          item.email.toLowerCase().contains(query);
    }).toList();

    return Scaffold(
      backgroundColor: AppColors.obsidianBackground,
      appBar: AppBar(
        title: Text(
          'Pacientes',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            letterSpacing: 1.2,
            color: Colors.white,
          ),
        ),
        backgroundColor: AppColors.obsidianBackground,
        elevation: 0,
        iconTheme: const IconThemeData(color: Colors.white),
      ),
      body: RefreshIndicator(
        color: AppColors.primary,
        backgroundColor: AppColors.obsidianSurface,
        onRefresh: () async {
          ref.invalidate(taskRankingProvider);
          ref.invalidate(inactivePatientsProvider);
          ref.invalidate(patientsProvider);
        },
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Search Bar
                    Container(
                      decoration: BoxDecoration(
                        color: AppColors.obsidianSurface,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.1),
                        ),
                      ),
                      child: TextField(
                        controller: _searchController,
                        onChanged: (value) => setState(() => _query = value),
                        style: const TextStyle(color: Colors.white),
                        decoration: InputDecoration(
                          hintText: 'Buscar na sua carteira...',
                          hintStyle: TextStyle(
                            color: Colors.white.withValues(alpha: 0.4),
                          ),
                          prefixIcon: Icon(
                            FontAwesomeIcons.magnifyingGlass,
                            color: Colors.white.withValues(alpha: 0.5),
                            size: 18,
                          ),
                          suffixIcon: _query.isEmpty
                              ? null
                              : IconButton(
                                  onPressed: () {
                                    _searchController.clear();
                                    setState(() => _query = '');
                                  },
                                  icon: const Icon(
                                    FontAwesomeIcons.xmark,
                                    color: Colors.white54,
                                  ),
                                ),
                          border: InputBorder.none,
                          contentPadding: const EdgeInsets.symmetric(
                            vertical: 16,
                            horizontal: 20,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),

            // Header Pacientes Monitores
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Text(
                  'PACIENTES MONITORADOS',
                  style: GoogleFonts.outfit(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 2.0,
                    color: Colors.cyanAccent,
                  ),
                ),
              ),
            ),

            // Active Patients List
            if (rankingAsync.isLoading && ranking.isEmpty)
              const SliverToBoxAdapter(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 40),
                  child: Center(
                    child: CircularProgressIndicator(color: AppColors.primary),
                  ),
                ),
              )
            else if (filteredRanking.isEmpty)
              const SliverToBoxAdapter(
                child: _EmptySection(
                  icon: FontAwesomeIcons.userGroup,
                  title: 'Vazio Holográfico',
                  subtitle:
                      'Não há registros vinculados a sua central no momento.',
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.all(16.0),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate((context, index) {
                    final item = filteredRanking[index];
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: _TrackedPatientCard(
                        name: item.username,
                        level: item.level,
                        xp: item.totalXp,
                        damage: item.damage,
                        onTap: () {
                          // Resolve o UUID interno pelo supabaseId do ranking
                          final internalId =
                              supabaseIdToInternalId[item.userId] ??
                              item.userId;
                          if (internalId.isEmpty ||
                              internalId.startsWith('ranking-')) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text(
                                  'Nao foi possivel resolver o ID do paciente. Atualize os dados e tente novamente.',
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
                                patientName: item.username,
                              ),
                            ),
                          );
                        },
                      ),
                    );
                  }, childCount: filteredRanking.length),
                ),
              ),

            // Header Alertas Inativos
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16.0,
                  vertical: 8.0,
                ),
                child: Text(
                  'ATENÇÃO: SINAIS INATIVOS',
                  style: GoogleFonts.outfit(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 2.0,
                    color: Colors.orangeAccent,
                  ),
                ),
              ),
            ),

            // Inactive Patients List
            if (inactiveAsync.isLoading && inactive.isEmpty)
              const SliverToBoxAdapter(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Center(
                    child: CircularProgressIndicator(
                      color: Colors.orangeAccent,
                    ),
                  ),
                ),
              )
            else if (filteredInactive.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16.0,
                    vertical: 8.0,
                  ),
                  child: _EmptySection(
                    icon: FontAwesomeIcons.checkDouble,
                    title: 'Todos Ativos',
                    subtitle:
                        'Sua carteira consta com status verde. Nenhuma ausência.',
                    color: Colors.greenAccent.withValues(alpha: 0.2),
                    iconColor: Colors.greenAccent,
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.all(16.0),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate((context, index) {
                    final patient = filteredInactive[index];
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: _InactivePatientCard(
                        name: patient.name,
                        email: patient.email,
                        daysSinceActivity: patient.daysSinceActivity,
                        onEditEmail: () => _editPatientEmail(
                          context,
                          ref,
                          patient.id,
                          patient.email,
                        ),
                        onTap: () => Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => PatientHistoryScreen(
                              patientId: patient.id,
                              patientName: patient.name,
                            ),
                          ),
                        ),
                      ),
                    );
                  }, childCount: filteredInactive.length),
                ),
              ),
            const SliverToBoxAdapter(child: SizedBox(height: 40)),
          ],
        ),
      ),
    );
  }

  Future<void> _editPatientEmail(
    BuildContext context,
    WidgetRef ref,
    String patientId,
    String currentEmail,
  ) async {
    final email = await showEditContactEmailDialog(
      context,
      title: 'E-mail de contato do paciente',
      currentEmail: currentEmail,
    );
    if (email == null || !context.mounted) return;
    try {
      await ref
          .read(clinicalRepositoryProvider)
          .updatePatientContactEmail(patientId, email);
      ref.invalidate(inactivePatientsProvider);
      ref.invalidate(patientsProvider);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('E-mail de contato atualizado.')),
        );
      }
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(ErrorCatalog.messageFor(error))));
      }
    }
  }
}

class _TrackedPatientCard extends StatelessWidget {
  final String name;
  final int level;
  final int xp;
  final int damage;
  final VoidCallback? onTap;

  const _TrackedPatientCard({
    required this.name,
    required this.level,
    required this.xp,
    required this.damage,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.obsidianSurface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.2),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF00E5FF), Color(0xFF0288D1)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(12),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF00E5FF).withValues(alpha: 0.3),
                    blurRadius: 8,
                    spreadRadius: 1,
                  ),
                ],
              ),
              alignment: Alignment.center,
              child: Text(
                name.isEmpty ? '?' : name.substring(0, 1).toUpperCase(),
                style: GoogleFonts.outfit(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: GoogleFonts.outfit(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _InfoChip(
                        icon: FontAwesomeIcons.layerGroup,
                        label: 'Nível $level',
                        color: AppColors.primary,
                      ),
                      _InfoChip(
                        icon: FontAwesomeIcons.star,
                        label: '$xp XP',
                        color: Colors.amberAccent,
                      ),
                      _InfoChip(
                        icon: FontAwesomeIcons.burst,
                        label: '$damage DMG',
                        color: Colors.redAccent,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ), // Row
      ), // Container
    ); // InkWell
  }
}

class _InactivePatientCard extends StatelessWidget {
  final String name;
  final String email;
  final int daysSinceActivity;
  final VoidCallback? onTap;
  final VoidCallback? onEditEmail;

  const _InactivePatientCard({
    required this.name,
    required this.email,
    required this.daysSinceActivity,
    this.onTap,
    this.onEditEmail,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.orangeAccent.withValues(alpha: 0.05),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.orangeAccent.withValues(alpha: 0.2)),
        ),
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: Colors.orangeAccent.withValues(alpha: 0.1),
                shape: BoxShape.circle,
                border: Border.all(
                  color: Colors.orangeAccent.withValues(alpha: 0.5),
                ),
              ),
              alignment: Alignment.center,
              child: const Icon(
                FontAwesomeIcons.userClock,
                color: Colors.orangeAccent,
                size: 16,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: GoogleFonts.outfit(
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    email,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.5),
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Corrigir e-mail de contato',
              onPressed: onEditEmail,
              icon: const Icon(
                Icons.edit_outlined,
                color: Colors.white70,
                size: 18,
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: Colors.orangeAccent.withValues(alpha: 0.2),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                '${daysSinceActivity}d',
                style: GoogleFonts.outfit(
                  color: Colors.orangeAccent,
                  fontWeight: FontWeight.bold,
                  fontSize: 14,
                ),
              ),
            ),
          ],
        ), // Row
      ), // Container
    ); // InkWell
  }
}

class _InfoChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;

  const _InfoChip({
    required this.icon,
    required this.label,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 10, color: color),
          const SizedBox(width: 6),
          Text(
            label,
            style: GoogleFonts.outfit(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _EmptySection extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color? color;
  final Color? iconColor;

  const _EmptySection({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.color,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16.0),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(32),
        decoration: BoxDecoration(
          color: color ?? AppColors.obsidianSurface,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
        ),
        child: Column(
          children: [
            Icon(
              icon,
              size: 40,
              color: iconColor ?? Colors.white.withValues(alpha: 0.3),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              style: GoogleFonts.outfit(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              subtitle,
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.5),
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
