import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';
import 'claim_reward_screen.dart';

class RewardsListScreen extends ConsumerWidget {
  const RewardsListScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rewardsAsync = ref.watch(rewardsProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          'COFRE DE CONQUISTAS',
          style: GoogleFonts.outfit(
            fontWeight: FontWeight.bold,
            letterSpacing: 2.0,
            fontSize: 18,
            color: isDark ? Colors.white : Colors.black87,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
      ),
      body: rewardsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, st) => _buildErrorState(err),
        data: (rewards) {
          if (rewards.isEmpty) {
            return _buildEmptyState();
          }

          return ListView.builder(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
            physics: const BouncingScrollPhysics(),
            itemCount: rewards.length,
            itemBuilder: (context, index) {
              final reward = rewards[index];
              return _RewardVaultCard(reward: reward);
            },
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
          Icon(FontAwesomeIcons.vault, size: 64, color: Colors.white10),
          const SizedBox(height: 24),
          Text(
            'Seu cofre está vazio.\nComplete missões para desbloquear loots.',
            textAlign: TextAlign.center,
            style: GoogleFonts.outfit(color: Colors.white38),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorState(dynamic err) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Text(ErrorCatalog.messageFor(err), textAlign: TextAlign.center),
      ),
    );
  }
}

class _RewardVaultCard extends StatelessWidget {
  final dynamic reward;

  const _RewardVaultCard({required this.reward});

  Color _getRarityColor() {
    if (reward.requiredDamage >= 10000 || reward.goldCost >= 500) {
      return AppColors.accentHealth; // Lendário (Verde)
    }
    if (reward.requiredDamage >= 5000 || reward.goldCost >= 200) {
      return Colors.amber; // Épico (Dourado)
    }
    if (reward.requiredDamage >= 1000 || reward.goldCost >= 50) {
      return AppColors.primary; // Raro (Roxo)
    }
    return Colors.blueAccent; // Comum (Azul)
  }

  String _getRarityLabel() {
    if (reward.requiredDamage >= 10000 || reward.goldCost >= 500) {
      return 'LENDÁRIO';
    }
    if (reward.requiredDamage >= 5000 || reward.goldCost >= 200) {
      return 'ÉPICO';
    }
    if (reward.requiredDamage >= 1000 || reward.goldCost >= 50) {
      return 'RARO';
    }
    return 'COMUM';
  }

  @override
  Widget build(BuildContext context) {
    final canClaim = reward.unlocked && !reward.claimed;
    final rarityColor = _getRarityColor();
    final rarityLabel = _getRarityLabel();

    return Opacity(
      opacity: reward.claimed ? 0.5 : 1.0,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        decoration: BoxDecoration(
          color: const Color(0xFF161618),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: canClaim
                ? rarityColor.withValues(alpha: 0.4)
                : Colors.white.withValues(alpha: 0.05),
            width: canClaim ? 1.5 : 1.0,
          ),
          boxShadow: [
            if (canClaim)
              BoxShadow(
                color: rarityColor.withValues(alpha: 0.1),
                blurRadius: 10,
                spreadRadius: 1,
              ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: canClaim
                  ? () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ClaimRewardScreen(reward: reward),
                        ),
                      );
                    }
                  : null,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    // Icon/Loot Box Visual
                    Container(
                      width: 60,
                      height: 60,
                      decoration: BoxDecoration(
                        color: rarityColor.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: rarityColor.withValues(alpha: 0.2),
                        ),
                      ),
                      child: Center(
                        child: Icon(
                          reward.claimed
                              ? FontAwesomeIcons.boxOpen
                              : FontAwesomeIcons.box,
                          color: rarityColor,
                          size: 24,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    // Info
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                rarityLabel,
                                style: GoogleFonts.outfit(
                                  fontSize: 9,
                                  fontWeight: FontWeight.bold,
                                  color: rarityColor,
                                  letterSpacing: 1.0,
                                ),
                              ),
                              const SizedBox(width: 8),
                              if (reward.claimed)
                                const Icon(
                                  Icons.check_circle,
                                  color: AppColors.accentHealth,
                                  size: 10,
                                ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            reward.title,
                            style: GoogleFonts.outfit(
                              fontSize: 15,
                              fontWeight: FontWeight.bold,
                              color: Colors.white,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 4),
                          // Stats Badges
                          Row(
                            children: [
                              _buildMiniBadge(
                                '${reward.progress}%',
                                Icons.trending_up,
                                Colors.white24,
                              ),
                              const SizedBox(width: 6),
                              _buildMiniBadge(
                                reward.requiredDamage > 0
                                    ? '${reward.requiredDamage} DMG'
                                    : 'FREE',
                                FontAwesomeIcons.bolt,
                                Colors.white24,
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    // Action/Status
                    Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        if (canClaim)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: rarityColor,
                              borderRadius: BorderRadius.circular(12),
                              boxShadow: [
                                BoxShadow(
                                  color: rarityColor.withValues(alpha: 0.3),
                                  blurRadius: 8,
                                ),
                              ],
                            ),
                            child: const Text(
                              'ABRIR',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          )
                        else if (!reward.claimed)
                          const Icon(
                            FontAwesomeIcons.lock,
                            color: Colors.white12,
                            size: 16,
                          )
                        else
                          Text(
                            'COLETADO',
                            style: GoogleFonts.outfit(
                              fontSize: 9,
                              fontWeight: FontWeight.bold,
                              color: Colors.white24,
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildMiniBadge(String text, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Row(
        children: [
          Icon(icon, size: 8, color: Colors.white38),
          const SizedBox(width: 4),
          Text(
            text,
            style: const TextStyle(
              fontSize: 9,
              color: Colors.white38,
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }
}
