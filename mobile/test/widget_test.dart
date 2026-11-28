import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/app.dart';
import 'package:sajha_supply/features/auth/auth_repository.dart';
import 'package:sajha_supply/features/auth/auth_screen.dart';

void main() {
  testWidgets('shows the SajhaSupply splash screen', (tester) async {
    await tester.pumpWidget(const SajhaSupplyApp());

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
}

class _OfflineAuthRepository extends AuthRepository {
  _OfflineAuthRepository() : super(Dio());

  @override
  Future<void> submit({
    required String email,
    required String password,
    String? name,
    String? phone,
    String? village,
  }) async {
    throw DioException(
      requestOptions: RequestOptions(path: '/auth/login'),
      type: DioExceptionType.connectionError,
    );
  }
}
