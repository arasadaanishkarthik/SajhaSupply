import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'core/api.dart';
import 'core/models.dart';
import 'core/providers/locale_provider.dart';
import 'core/services/supabase_service.dart';
import 'core/theme.dart';
import 'features/auth/auth_repository.dart';
import 'features/auth/auth_screen.dart';
import 'features/auth/complete_profile_screen.dart';
import 'features/auth/pending_verification_screen.dart';
import 'features/cart/cart_screen.dart';
import 'features/collective/collective_selling_screen.dart';
import 'features/deliveries/deliveries_screen.dart';
import 'features/favourites/favourites_screen.dart';
import 'features/supplier/supplier_inventory_screen.dart';
import 'features/groups/group_orders_screen.dart';
import 'features/home/home_screen.dart';
import 'features/notifications/notifications_screen.dart';
import 'features/orders/orders_screen.dart';
import 'features/products/product_detail_screen.dart';
import 'features/products/products_screen.dart';
import 'features/profile/profile_screen.dart';
import 'features/shells/role_shells.dart';
import 'features/splash/splash_screen.dart';
import 'features/support/support_tickets_screen.dart';
import 'l10n/app_localizations.dart';

const forest = SajhaColors.forest;

String routeForUser(AppUser? user) {
  if (user == null) return '/login';
  if (user.isBlocked) return '/pending-verification';
  if (user.needsProfileCompletion) return '/complete-profile';
  if (user.isPendingApproval) return '/pending-verification';
  return switch (user.effectiveRole) {
    'supplier' || 'producer' => '/supplier',
    'delivery' => '/delivery',
    'moderator' => '/moderator',
    'super_admin' => '/super-admin',
    'admin' => '/admin',
    _ => '/shopkeeper',
  };
}

class _RouterNotifier extends ChangeNotifier {
  _RouterNotifier(this.ref) {
    ref.listen<AppUser?>(currentUserProvider, (_, __) => notifyListeners());
  }
  final Ref ref;
}

final routerProvider = Provider<GoRouter>((ref) {
  final notifier = _RouterNotifier(ref);
  ref.onDispose(notifier.dispose);

  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: notifier,
    redirect: (context, state) {
      final loc = state.matchedLocation;
      if (loc == '/splash') return null;

      final user = ref.read(currentUserProvider);
      final isAuthRoute = loc == '/login' || loc == '/register';

      if (user == null) {
        return isAuthRoute ? null : '/login';
      }

      if (user.needsProfileCompletion) {
        return loc == '/complete-profile' ? null : '/complete-profile';
      }

      if (user.isBlocked || user.isPendingApproval) {
        return loc == '/pending-verification' ? null : '/pending-verification';
      }

      if (isAuthRoute ||
          loc == '/complete-profile' ||
          loc == '/pending-verification') {
        return routeForUser(user);
      }

      final role = user.effectiveRole;
      final isSuperAdmin = role == 'super_admin';
      final isAdmin = role == 'admin' || isSuperAdmin;
      final isProducer = role == 'supplier' || role == 'producer';
      final isBuyer = role == 'shopkeeper' || role == 'buyer';
      if (loc.startsWith('/super-admin') && !isSuperAdmin) {
        return routeForUser(user);
      }
      if (loc.startsWith('/admin') && !isAdmin) {
        return routeForUser(user);
      }
      if (loc.startsWith('/moderator') && role != 'moderator' && !isAdmin) {
        return routeForUser(user);
      }
      if ((loc.startsWith('/supplier') || loc == '/add-product') &&
          !isProducer &&
          !isAdmin) {
        return routeForUser(user);
      }
      if ((loc.startsWith('/delivery') || loc == '/deliveries') &&
          role != 'delivery' &&
          !isAdmin) {
        return routeForUser(user);
      }
      if ((loc.startsWith('/shopkeeper') || loc == '/cart') &&
          !isBuyer &&
          !isAdmin) {
        return routeForUser(user);
      }
      return null;
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
      GoRoute(path: '/login', builder: (_, __) => const AuthScreen()),
      GoRoute(
        path: '/register',
        builder: (_, __) => const AuthScreen(register: true),
      ),
      GoRoute(
        path: '/complete-profile',
        builder: (_, __) => const CompleteProfileScreen(),
      ),
      GoRoute(
        path: '/pending-verification',
        builder: (_, __) => const PendingVerificationScreen(),
      ),
      GoRoute(path: '/home', builder: (_, __) => const HomeScreen()),
      GoRoute(path: '/shopkeeper', builder: (_, __) => const ShopkeeperShell()),
      GoRoute(path: '/supplier', builder: (_, __) => const SupplierShell()),
      GoRoute(path: '/delivery', builder: (_, __) => const DeliveryShell()),
      GoRoute(path: '/moderator', builder: (_, __) => const ModeratorShell()),
      GoRoute(path: '/admin', builder: (_, __) => const AdminShell()),
      GoRoute(
        path: '/super-admin',
        builder: (_, __) => const SuperAdminShell(),
      ),
      GoRoute(path: '/favourites', builder: (_, __) => const FavouritesScreen()),
      GoRoute(
        path: '/support-tickets',
        builder: (_, __) => const SupportTicketsScreen(),
      ),
      GoRoute(path: '/products', builder: (_, __) => const ProductsScreen()),
      GoRoute(
        path: '/products/:id',
        builder: (_, state) =>
            ProductDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(path: '/groups', builder: (_, __) => const GroupOrdersScreen()),
      GoRoute(
        path: '/collective-selling',
        builder: (_, __) => const CollectiveSellingScreen(),
      ),
      GoRoute(
        path: '/add-product',
        builder: (_, __) => const SupplierInventoryScreen(),
      ),
      GoRoute(path: '/orders', builder: (_, __) => const OrdersScreen()),
      GoRoute(
        path: '/deliveries',
        builder: (_, __) => const DeliveriesScreen(),
      ),
      GoRoute(
        path: '/notifications',
        builder: (_, __) => const NotificationsScreen(),
      ),
      GoRoute(path: '/cart', builder: (_, __) => const CartScreen()),
      GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
    ],
  );
});

class SajhaSupplyApp extends ConsumerStatefulWidget {
  const SajhaSupplyApp({super.key});

  @override
  ConsumerState<SajhaSupplyApp> createState() => _SajhaSupplyAppState();
}

class _SajhaSupplyAppState extends ConsumerState<SajhaSupplyApp> {
  StreamSubscription<AuthState>? _authSub;

  @override
  void initState() {
    super.initState();
    _authSub = SupabaseService.clientOrNull?.auth.onAuthStateChange.listen((
      data,
    ) async {
      final event = data.event;
      final session = data.session;
      if (event == AuthChangeEvent.signedIn && session != null) {
        try {
          // Check if we already have a fully-completed user in state.
          // If so, skip the syncProfile network call to avoid a re-login
          // resetting the router to /complete-profile.
          final existing = ref.read(currentUserProvider);
          if (existing != null &&
              existing.profileCompleted &&
              existing.role != null &&
              existing.role!.isNotEmpty) {
            // Already loaded from me() or previous sync – just route correctly.
            if (mounted) {
              ref.read(routerProvider).go(routeForUser(existing));
            }
            return;
          }

          // Try the backend /auth/me first to get the full profile.
          // Falls back to syncProfile if the user is new (no DB record yet).
          AppUser? user;
          try {
            user = await ref.read(authRepositoryProvider).me();
          } catch (_) {}

          user ??= await ref
              .read(authRepositoryProvider)
              .syncProfile(accessToken: session.accessToken);

          if (mounted) {
            ref.read(currentUserProvider.notifier).state = user;
            ref.read(routerProvider).go(routeForUser(user));
          }
        } catch (_) {}
      } else if (event == AuthChangeEvent.signedOut) {
        final isDemo = await ref
            .read(authRepositoryProvider)
            .isLocalDemoSession();
        if (!isDemo && mounted) {
          ref.read(currentUserProvider.notifier).state = null;
          ref.read(routerProvider).go('/login');
        }
      }
    });
  }

  @override
  void dispose() {
    _authSub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final locale = ref.watch(localeProvider);

    ref.listen<int>(authExpiredSignalProvider, (_, __) {
      ref.read(currentUserProvider.notifier).state = null;
      router.go('/login');
    });

    return MaterialApp.router(
      title: 'SajhaSupply',
      debugShowCheckedModeBanner: false,
      routerConfig: router,
      locale: locale,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      theme: buildSajhaTheme(),
    );
  }
}
