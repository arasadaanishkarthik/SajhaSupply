import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sajha_supply/app.dart';
import 'package:sajha_supply/core/models.dart';
import 'package:sajha_supply/core/providers/locale_provider.dart';
import 'package:sajha_supply/features/auth/auth_repository.dart';
import 'package:sajha_supply/features/auth/auth_screen.dart';
import 'package:sajha_supply/l10n/app_localizations.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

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
        child: MaterialApp.router(
          routerConfig: router,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byType(TextFormField).at(0),
      'offline@example.invalid',
    );
    await tester.enterText(
      find.byType(TextFormField).at(1),
      'not-a-real-password',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();

    expect(
      find.textContaining('Unable to reach SajhaSupply server'),
      findsOneWidget,
    );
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
          child: MaterialApp.router(
            routerConfig: router,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
          ),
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

  testWidgets('supports English, Telugu, and Hindi localization switching', (
    tester,
  ) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: Consumer(
          builder: (context, ref, _) => MaterialApp(
            locale: ref.watch(localeProvider),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: Builder(
              builder: (ctx) => Scaffold(
                body: Text(AppLocalizations.of(ctx)!.continueWithGoogle),
              ),
            ),
          ),
        ),
      ),
    );

    expect(find.text('Continue with Google'), findsOneWidget);

    await container
        .read(localeProvider.notifier)
        .setLocale('te', syncBackend: false);
    await tester.pumpAndSettle();
    expect(find.text('Google తో కొనసాగండి'), findsOneWidget);

    await container
        .read(localeProvider.notifier)
        .setLocale('hi', syncBackend: false);
    await tester.pumpAndSettle();
    expect(find.text('Google से जारी रखें'), findsOneWidget);
  });

  test(
    'routeForUser enforces onboarding and supplier pending approval gates',
    () {
      expect(routeForUser(null), '/login');
      expect(
        routeForUser(
          AppUser(
            id: 'u1',
            name: 'New Google User',
            email: 'google@example.com',
            role: null,
            profileCompleted: false,
          ),
        ),
        '/complete-profile',
      );
      expect(
        routeForUser(
          AppUser(
            id: 'u2',
            name: 'Supplier Pending',
            email: 'sup@example.com',
            role: 'supplier',
            profileCompleted: true,
            accountStatus: 'pending',
            isVerified: false,
          ),
        ),
        '/pending-verification',
      );
      expect(
        routeForUser(
          AppUser(
            id: 'u3',
            name: 'Verified Supplier',
            email: 'sup2@example.com',
            role: 'supplier',
            profileCompleted: true,
            accountStatus: 'active',
            isVerified: true,
          ),
        ),
        '/supplier',
      );
      expect(
        routeForUser(
          AppUser(
            id: 'u4',
            name: 'Active Shopkeeper',
            email: 'sk@example.com',
            role: 'shopkeeper',
            profileCompleted: true,
            accountStatus: 'active',
          ),
        ),
        '/shopkeeper',
      );
    },
  );
}

class _OfflineAuthRepository extends AuthRepository {
  _OfflineAuthRepository() : super(Dio());

  @override
  Future<List<DemoAccount>> getDemoAccounts() async => [];

  @override
  Future<AppUser?> submit({
    required String email,
    required String password,
    String? name,
    String? username,
    String? phone,
    String? village,
    String role = 'shopkeeper',
    String? district,
    String? state,
    String? shopName,
    String? company,
    String? preferredLanguage,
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
      'email': 'shopkeeper@sajhasupply.demo',
      'name': 'Ramesh Kumar Yadav',
      'icon': '🏪',
    }),
  ];

  @override
  Future<AppUser> localDemoBackupLogin(String role) async => AppUser(
    id: 'u1',
    name: 'Ramesh Kumar Yadav',
    email: 'ramesh@demo.com',
    role: role,
    profileCompleted: true,
    accountStatus: 'active',
    emailVerified: true,
    isVerified: true,
    isDemo: true,
  );
}
