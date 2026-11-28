import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/services/supabase_service.dart';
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

  String _routeForRole(String role) => switch (role) {
    'supplier' => '/supplier',
    'delivery' => '/delivery',
    'admin' => '/admin',
    _ => '/shopkeeper',
  };

  Future<void> _go() async {
    await Future.delayed(const Duration(milliseconds: 800));
    if (!mounted) return;

    final repo = ref.read(authRepositoryProvider);
    final isLocalDemo = await repo.isLocalDemoSession();
    if (isLocalDemo) {
      final cached = await repo.cachedUser();
      if (cached != null && mounted) {
        ref.read(currentUserProvider.notifier).state = cached;
        context.go(_routeForRole(cached.role));
        return;
      }
    }

    final session = SupabaseService.currentSession;
    final storedToken = await tokenStorage.read(key: 'auth_token');
    if (session == null && storedToken == null) {
      if (mounted) context.go('/login');
      return;
    }

    try {
      final user = await repo.me();
      if (!mounted) return;
      if (user == null) {
        context.go('/login');
      } else {
        ref.read(currentUserProvider.notifier).state = user;
        context.go(_routeForRole(user.role));
      }
    } on DioException catch (e) {
      if (!mounted) return;
      if (e.response == null) {
        final cached = await repo.cachedUser();
        if (cached != null && mounted) {
          ref.read(currentUserProvider.notifier).state = cached;
          context.go(_routeForRole(cached.role));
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
            width: 72,
            height: 72,
            decoration: BoxDecoration(
              color: forest,
              borderRadius: BorderRadius.circular(22),
            ),
            child: const Icon(Icons.eco, color: Colors.white, size: 36),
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
                  style: TextStyle(color: forest, fontWeight: FontWeight.w800),
                ),
              ],
            ),
            style: TextStyle(fontSize: 28),
          ),
          const SizedBox(height: 6),
          const Text(
            'Collective Buying. Smarter Living.',
            style: TextStyle(color: Color(0xff64746b)),
          ),
          const SizedBox(height: 28),
          const CircularProgressIndicator(strokeWidth: 2),
        ],
      ),
    ),
  );
}
