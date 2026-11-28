import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import 'core/api.dart';
import 'features/auth/auth_screen.dart';
import 'features/cart/cart_screen.dart';
import 'features/deliveries/deliveries_screen.dart';
import 'features/groups/group_orders_screen.dart';
import 'features/home/home_screen.dart';
import 'features/notifications/notifications_screen.dart';
import 'features/orders/orders_screen.dart';
import 'features/products/product_detail_screen.dart';
import 'features/products/products_screen.dart';
import 'features/profile/profile_screen.dart';
import 'features/shells/role_shells.dart';
import 'features/splash/splash_screen.dart';

const forest = Color(0xff174c38);
final router = GoRouter(
  initialLocation: '/splash',
  routes: [
    GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
    GoRoute(path: '/login', builder: (_, __) => const AuthScreen()),
    GoRoute(
      path: '/register',
      builder: (_, __) => const AuthScreen(register: true),
    ),
    GoRoute(path: '/home', builder: (_, __) => const HomeScreen()),
    GoRoute(path: '/shopkeeper', builder: (_, __) => const ShopkeeperShell()),
    GoRoute(path: '/supplier', builder: (_, __) => const SupplierShell()),
    GoRoute(path: '/delivery', builder: (_, __) => const DeliveryShell()),
    GoRoute(path: '/admin', builder: (_, __) => const AdminShell()),
    GoRoute(path: '/products', builder: (_, __) => const ProductsScreen()),
    GoRoute(
      path: '/products/:id',
      builder: (_, state) =>
          ProductDetailScreen(id: state.pathParameters['id']!),
    ),
    GoRoute(path: '/groups', builder: (_, __) => const GroupOrdersScreen()),
    GoRoute(path: '/orders', builder: (_, __) => const OrdersScreen()),
    GoRoute(path: '/deliveries', builder: (_, __) => const DeliveriesScreen()),
    GoRoute(
      path: '/notifications',
      builder: (_, __) => const NotificationsScreen(),
    ),
    GoRoute(path: '/cart', builder: (_, __) => const CartScreen()),
    GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
  ],
);

class SajhaSupplyApp extends ConsumerWidget {
  const SajhaSupplyApp({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen<int>(authExpiredSignalProvider, (_, __) {
      router.go('/login');
    });

    return MaterialApp.router(
      title: 'SajhaSupply',
      debugShowCheckedModeBanner: false,
      routerConfig: router,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(seedColor: forest, primary: forest),
        scaffoldBackgroundColor: const Color(0xfff8faf8),
        fontFamily: 'Inter',
      ),
    );
  }
}
