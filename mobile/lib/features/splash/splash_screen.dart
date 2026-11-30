import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/providers/locale_provider.dart';
import '../../core/services/supabase_service.dart';
import '../../core/theme.dart';
import '../auth/auth_repository.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _go();
  }

  Future<void> _go() async {
    await Future.delayed(const Duration(milliseconds: 650));
    if (!mounted) return;

    final repo = ref.read(authRepositoryProvider);
    final isLocalDemo = await repo.isLocalDemoSession();
    if (isLocalDemo) {
      // Restore the demo data flag so all API calls return static data
      PlatformRepository.isLocalDemo = true;
      final cached = await repo.cachedUser();
      if (cached != null && mounted) {
        PlatformRepository.localDemoRole = cached.effectiveRole;
        ref.read(currentUserProvider.notifier).state = cached;
        context.go(routeForUser(cached));
        return;
      }
    }

    final session = SupabaseService.currentSession;
    final storedToken = await tokenStorage.read(key: 'auth_token');
    if (session == null && (storedToken == null || storedToken.isEmpty)) {
      if (mounted) context.go('/login');
      return;
    }

    try {
      final user = await repo.me();
      if (!mounted) return;
      if (user == null) {
        context.go('/login');
      } else {
        if (['en', 'te', 'hi'].contains(user.preferredLanguage)) {
          await ref
              .read(localeProvider.notifier)
              .setLocale(user.preferredLanguage, syncBackend: false);
        }
        ref.read(currentUserProvider.notifier).state = user;
        if (mounted) context.go(routeForUser(user));
      }
    } on DioException catch (e) {
      if (!mounted) return;
      if (e.response == null) {
        final cached = await repo.cachedUser();
        if (cached != null && mounted) {
          ref.read(currentUserProvider.notifier).state = cached;
          context.go(routeForUser(cached));
          return;
        }
      }
      await tokenStorage.deleteAll();
      if (mounted) context.go('/login');
    } catch (_) {
      await tokenStorage.deleteAll();
      if (mounted) context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 76,
            height: 76,
            decoration: BoxDecoration(
              color: SajhaColors.forest,
              borderRadius: BorderRadius.circular(24),
              boxShadow: [
                BoxShadow(
                  color: SajhaColors.forest.withValues(alpha: 0.25),
                  blurRadius: 20,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: const Icon(Icons.eco_rounded, color: Colors.white, size: 38),
          ),
          const SizedBox(height: 16),
          const Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: 'Sajha',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
                TextSpan(
                  text: 'Supply',
                  style: TextStyle(
                    color: SajhaColors.forest,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
            style: TextStyle(fontSize: 28, color: SajhaColors.ink),
          ),
          const SizedBox(height: 6),
          const Text(
            'Collective Buying. Smarter Living.',
            style: TextStyle(color: SajhaColors.muted),
          ),
          const SizedBox(height: 28),
          const CircularProgressIndicator(
            strokeWidth: 2.5,
            color: SajhaColors.forest,
          ),
        ],
      ),
    ),
  );
}
