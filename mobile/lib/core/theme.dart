import 'package:flutter/material.dart';

class SajhaColors {
  static const forest = Color(0xFF174C38);
  static const forestMid = Color(0xFF2F7655);
  static const moss = forestMid;
  static const sage = Color(0xFF4B836B);
  static const forestSoft = Color(0xFFE8F2EA);
  static const softMint = forestSoft;
  static const amber = Color(0xFFD97706);
  static const amberSoft = Color(0xFFFFF8E6);
  static const canvas = Color(0xFFF8FAF8);
  static const surface = canvas;
  static const ink = Color(0xFF17251F);
  static const muted = Color(0xFF64746B);
  static const border = Color(0xFFE2EBE4);
  static const danger = Color(0xFFDC2626);
  static const info = Color(0xFF2563EB);
}

ThemeData buildSajhaTheme() {
  return ThemeData(
    useMaterial3: true,
    fontFamilyFallback: const [
      'Noto Sans Telugu',
      'Noto Sans Devanagari',
      'Roboto',
      'sans-serif',
    ],
    colorScheme: ColorScheme.fromSeed(
      seedColor: SajhaColors.forest,
      primary: SajhaColors.forest,
      secondary: SajhaColors.forestMid,
      surface: Colors.white,
    ),
    scaffoldBackgroundColor: SajhaColors.canvas,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: SajhaColors.ink,
      elevation: 0,
      scrolledUnderElevation: 1,
      centerTitle: false,
      titleTextStyle: TextStyle(
        color: SajhaColors.ink,
        fontSize: 18,
        fontWeight: FontWeight.w700,
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: SajhaColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: SajhaColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: SajhaColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: SajhaColors.forest, width: 1.5),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: SajhaColors.forest,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 46),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: SajhaColors.forest,
        side: const BorderSide(color: SajhaColors.forest),
        minimumSize: const Size(48, 44),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
  );
}
