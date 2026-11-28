import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/app.dart';
import 'package:sajha_supply/core/models.dart';
import 'package:sajha_supply/features/auth/auth_repository.dart';
import 'package:sajha_supply/features/auth/auth_screen.dart';

void main() {
  testWidgets('shows the SajhaSupply splash screen', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: SajhaSupplyApp()));

    expect(find.text('Collective Buying. Smarter Living.'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(milliseconds: 800));
  });

  testWidgets('shows an API connection message when sign-in is offline', (
    tester,
  ) async {
    final router = GoRouter(
      initialLocation: '/login',
      routes: [GoRoute(path: '/login', builder: (_, __) => const AuthScreen())],
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(_OfflineAuthRepository()),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );

    await tester.enterText(
      find.byType(TextFormField).at(0),
      'offline@example.invalid',
    );
    await tester.enterText(
      find.byType(TextFormField).at(1),
      'not-a-real-password',
    );
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();

    expect(find.textContaining('API_BASE_URL'), findsOneWidget);
  });

  testWidgets(
    'renders Google Sign-In, Local Demo Mode, and Supabase Demo Accounts',
    (tester) async {
      final router = GoRouter(
        initialLocation: '/login',
        routes: [
          GoRoute(path: '/login', builder: (_, __) => const AuthScreen()),
          GoRoute(
            path: '/shopkeeper',
            builder: (_, __) => const Scaffold(body: Text('Shopkeeper Home')),
          ),
        ],
      );
      addTearDown(router.dispose);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authRepositoryProvider.overrideWithValue(_FakeDemoAuthRepository()),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Continue with Google'), findsOneWidget);
      expect(find.text('LOCAL DEMO MODE (OFFLINE BACKUP)'), findsOneWidget);
      expect(find.text('SUPABASE DEMO ACCOUNTS (REAL AUTH)'), findsOneWidget);

      await tester.ensureVisible(find.text('🏪 Shopkeeper'));
      await tester.tap(find.text('🏪 Shopkeeper'));
      await tester.pumpAndSettle();
      expect(find.text('Shopkeeper Home'), findsOneWidget);
    },
  );
}

class _OfflineAuthRepository extends AuthRepository {
  _OfflineAuthRepository() : super(Dio());

  @override
  Future<List<DemoAccount>> getDemoAccounts() async => [];

  @override
  Future<void> submit({
    required String email,
    required String password,
    String? name,
    String? phone,
    String? village,
    String role = 'shopkeeper',
    String? district,
    String? state,
    String? shopName,
    String? company,
    String? vehicleType,
    String? vehicleNumber,
  }) async {
    throw DioException(
      requestOptions: RequestOptions(path: '/auth/sync-profile'),
      type: DioExceptionType.connectionError,
    );
  }
}

class _FakeDemoAuthRepository extends AuthRepository {
  _FakeDemoAuthRepository() : super(Dio());

  @override
  Future<List<DemoAccount>> getDemoAccounts() async => [
    DemoAccount.fromJson({
      'role': 'shopkeeper',
      'label': 'Supabase Shopkeeper Demo',
      'shortLabel': 'Shopkeeper',
      'email': 'shopkeeper@sajhasupply.demo',
      'name': 'Ramesh Kumar Yadav',
      'icon': '🏪',
      'description': 'Shopkeeper demo',
    }),
  ];

  @override
  Future<AppUser> localDemoBackupLogin(String role) async => AppUser(
    id: 'u1',
    name: 'Ramesh Kumar Yadav',
    email: 'ramesh@demo.com',
    role: role,
    isEmailVerified: true,
    isDemo: true,
  );
}
