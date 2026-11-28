import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import 'features/auth/auth_screen.dart';
import 'features/cart/cart_screen.dart';
import 'features/home/home_screen.dart';
import 'features/products/product_detail_screen.dart';
import 'features/products/products_screen.dart';
import 'features/profile/profile_screen.dart';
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
    GoRoute(path: '/products', builder: (_, __) => const ProductsScreen()),
    GoRoute(
      path: '/products/:id',
      builder: (_, state) =>
          ProductDetailScreen(id: state.pathParameters['id']!),
    ),
    GoRoute(path: '/cart', builder: (_, __) => const CartScreen()),
    GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
  ],
);

class SajhaSupplyApp extends StatelessWidget {
  const SajhaSupplyApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp.router(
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
