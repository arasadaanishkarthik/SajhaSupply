import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/core/models.dart';
import 'package:sajha_supply/core/platform_repository.dart';
import 'package:sajha_supply/features/products/product_detail_screen.dart';
import 'package:sajha_supply/features/products/product_repository.dart';
import 'package:sajha_supply/l10n/app_localizations.dart';

void main() {
  testWidgets('keeps product details loaded while quantity changes', (
    tester,
  ) async {
    final repository = _CountingProductRepository(
      Product(
        id: 'product-1',
        name: 'Rice',
        category: 'Grains',
        unit: 'kg',
        price: 100,
        wholesalePrice: 80,
        moq: 1,
        stock: 10,
      ),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [productRepositoryProvider.overrideWithValue(repository)],
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const ProductDetailScreen(id: 'product-1'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(repository.detailCalls, 1);
    expect(find.text('Rice'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.add_rounded));
    await tester.pumpAndSettle();

    expect(find.text('2 kg'), findsOneWidget);
    expect(repository.detailCalls, 1);
  });
}

class _CountingProductRepository extends ProductRepository {
  _CountingProductRepository(this.product) : super(PlatformRepository(Dio()));

  final Product product;
  int detailCalls = 0;

  @override
  Future<Product> detail(String id) async {
    detailCalls++;
    return product;
  }
}
