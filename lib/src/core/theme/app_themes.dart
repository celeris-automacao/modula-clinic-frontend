import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'app_colors.dart';

class AppThemes {
  static ThemeData get light {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      primaryColor: AppColors.primary,
      scaffoldBackgroundColor: AppColors.lightBackground,
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppColors.primary,
        brightness: Brightness.light,
        surface: AppColors.lightSurface,
        onSurface: AppColors.lightText,
      ),
      textTheme: GoogleFonts.interTextTheme().apply(
        bodyColor: AppColors.lightText,
        displayColor: AppColors.lightText,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: AppColors.lightSurface,
        elevation: 0,
        centerTitle: true,
        titleTextStyle: GoogleFonts.outfit(
          color: AppColors.lightText,
          fontSize: 18,
          fontWeight: FontWeight.bold,
        ),
        iconTheme: const IconThemeData(color: AppColors.lightText),
      ),
      cardTheme: CardThemeData(
        color: AppColors.lightSurface,
        elevation: 2,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      extensions: [
        const SectionColors(
          health: AppColors.accentHealth,
          tasks: AppColors.accentTasks,
          gamification: AppColors.accentGamification,
          social: AppColors.accentSocial,
          admin: AppColors.accentAdmin,
        ),
      ],
    );
  }

  static ThemeData get obsidian {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      primaryColor: AppColors.primary,
      scaffoldBackgroundColor: AppColors.obsidianBackground,
      colorScheme: const ColorScheme.dark(
        primary: AppColors.primary,
        surface: AppColors.obsidianSurface,
        onSurface: AppColors.obsidianText,
      ),
      textTheme: GoogleFonts.interTextTheme(ThemeData.dark().textTheme).apply(
        bodyColor: AppColors.obsidianText,
        displayColor: AppColors.obsidianText,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        titleTextStyle: GoogleFonts.outfit(
          color: AppColors.obsidianText,
          fontSize: 18,
          fontWeight: FontWeight.bold,
        ),
        iconTheme: const IconThemeData(color: AppColors.obsidianText),
      ),
      cardTheme: CardThemeData(
        color: AppColors.obsidianCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: Colors.white.withValues(alpha: 0.05)),
        ),
      ),
      extensions: [
        const SectionColors(
          health: AppColors.accentHealth,
          tasks: AppColors.accentTasks,
          gamification: AppColors.accentGamification,
          social: AppColors.accentSocial,
          admin: AppColors.accentAdmin,
        ),
      ],
    );
  }
}

class SectionColors extends ThemeExtension<SectionColors> {
  final Color health;
  final Color tasks;
  final Color gamification;
  final Color social;
  final Color admin;

  const SectionColors({
    required this.health,
    required this.tasks,
    required this.gamification,
    required this.social,
    required this.admin,
  });

  @override
  ThemeExtension<SectionColors> copyWith({
    Color? health,
    Color? tasks,
    Color? gamification,
    Color? social,
    Color? admin,
  }) {
    return SectionColors(
      health: health ?? this.health,
      tasks: tasks ?? this.tasks,
      gamification: gamification ?? this.gamification,
      social: social ?? this.social,
      admin: admin ?? this.admin,
    );
  }

  @override
  ThemeExtension<SectionColors> lerp(ThemeExtension<SectionColors>? other, double t) {
    if (other is! SectionColors) return this;
    return SectionColors(
      health: Color.lerp(health, other.health, t)!,
      tasks: Color.lerp(tasks, other.tasks, t)!,
      gamification: Color.lerp(gamification, other.gamification, t)!,
      social: Color.lerp(social, other.social, t)!,
      admin: Color.lerp(admin, other.admin, t)!,
    );
  }
}

