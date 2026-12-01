import 'package:flutter/material.dart';
import 'app_colors.dart';

class AppTypography {
  const AppTypography._();

  static const String headingFont = 'Poppins';
  static const String bodyFont = 'Inter';

  static const List<String> fontFallback = [
    'Noto Sans Telugu',
    'Noto Sans Devanagari',
    'Roboto',
    'sans-serif',
  ];

  static const TextTheme textTheme = TextTheme(
    headlineMedium: TextStyle(
      fontFamily: headingFont,
      fontFamilyFallback: fontFallback,
      fontSize: 26,
      fontWeight: FontWeight.w700,
      color: AppColors.ink,
      height: 1.2,
      letterSpacing: -0.3,
    ),
    headlineSmall: TextStyle(
      fontFamily: headingFont,
      fontFamilyFallback: fontFallback,
      fontSize: 22,
      fontWeight: FontWeight.w700,
      color: AppColors.ink,
      height: 1.25,
      letterSpacing: -0.2,
    ),
    titleLarge: TextStyle(
      fontFamily: headingFont,
      fontFamilyFallback: fontFallback,
      fontSize: 18,
      fontWeight: FontWeight.w700,
      color: AppColors.ink,
      height: 1.3,
    ),
    titleMedium: TextStyle(
      fontFamily: headingFont,
      fontFamilyFallback: fontFallback,
      fontSize: 16,
      fontWeight: FontWeight.w600,
      color: AppColors.ink,
      height: 1.35,
    ),
    titleSmall: TextStyle(
      fontFamily: headingFont,
      fontFamilyFallback: fontFallback,
      fontSize: 14,
      fontWeight: FontWeight.w600,
      color: AppColors.ink,
      height: 1.35,
    ),
    bodyLarge: TextStyle(
      fontFamily: bodyFont,
      fontFamilyFallback: fontFallback,
      fontSize: 15,
      fontWeight: FontWeight.w400,
      color: AppColors.ink,
      height: 1.45,
    ),
    bodyMedium: TextStyle(
      fontFamily: bodyFont,
      fontFamilyFallback: fontFallback,
      fontSize: 14,
      fontWeight: FontWeight.w400,
      color: AppColors.ink,
      height: 1.45,
    ),
    bodySmall: TextStyle(
      fontFamily: bodyFont,
      fontFamilyFallback: fontFallback,
      fontSize: 12,
      fontWeight: FontWeight.w400,
      color: AppColors.muted,
      height: 1.4,
    ),
    labelLarge: TextStyle(
      fontFamily: bodyFont,
      fontFamilyFallback: fontFallback,
      fontSize: 14,
      fontWeight: FontWeight.w600,
      color: AppColors.white,
    ),
    labelSmall: TextStyle(
      fontFamily: bodyFont,
      fontFamilyFallback: fontFallback,
      fontSize: 11,
      fontWeight: FontWeight.w600,
      color: AppColors.muted,
      letterSpacing: 0.3,
    ),
  );
}
