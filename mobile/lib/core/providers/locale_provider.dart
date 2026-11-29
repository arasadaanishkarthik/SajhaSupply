import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../features/auth/auth_repository.dart';

const _localePrefKey = 'sajha_language';

const supportedLanguageOptions = [
  (code: 'en', nativeName: 'English'),
  (code: 'te', nativeName: 'తెలుగు'),
  (code: 'hi', nativeName: 'हिन्दी'),
];

class LocaleNotifier extends StateNotifier<Locale> {
  LocaleNotifier(this.ref) : super(const Locale('en')) {
    _loadSaved();
  }

  final Ref ref;

  Future<void> _loadSaved() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final code = prefs.getString(_localePrefKey);
      if (code != null && ['en', 'te', 'hi'].contains(code)) {
        state = Locale(code);
      }
    } catch (_) {}
  }

  Future<void> setLocale(String code, {bool syncBackend = true}) async {
    final safe = ['en', 'te', 'hi'].contains(code) ? code : 'en';
    state = Locale(safe);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_localePrefKey, safe);
    } catch (_) {}

    if (syncBackend) {
      final user = ref.read(currentUserProvider);
      if (user != null && !user.isDemo) {
        try {
          await ref.read(authRepositoryProvider).updateProfile({
            'preferredLanguage': safe,
          });
        } catch (_) {}
      }
    }
  }
}

final localeProvider = StateNotifierProvider<LocaleNotifier, Locale>(
  (ref) => LocaleNotifier(ref),
);
