import 'package:flutter/material.dart';
import 'theme/app_colors.dart';
import 'theme/app_theme.dart';

export 'theme/app_colors.dart';
export 'theme/app_spacing.dart';
export 'theme/app_theme.dart';
export 'theme/app_typography.dart';

class SajhaColors {
  static const forest = AppColors.forest;
  static const forestMid = AppColors.grass;
  static const moss = AppColors.moss;
  static const sage = AppColors.moss;
  static const forestSoft = AppColors.softLime;
  static const softMint = AppColors.softLime;
  static const amber = AppColors.amber;
  static const amberSoft = AppColors.amberSoft;
  static const canvas = AppColors.warmWhite;
  static const surface = AppColors.warmWhite;
  static const ink = AppColors.ink;
  static const muted = AppColors.muted;
  static const border = AppColors.border;
  static const danger = AppColors.danger;
  static const info = AppColors.info;
}

ThemeData buildSajhaTheme() => buildAppTheme();
