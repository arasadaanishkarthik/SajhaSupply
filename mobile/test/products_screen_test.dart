import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/core/models.dart';
import 'package:sajha_supply/features/cart/cart_repository.dart';
import 'package:sajha_supply/features/products/product_repository.dart';
import 'package:sajha_supply/features/products/products_screen.dart';
import 'package:sajha_supply/l10n/app_localizations.dart';

void main() {
  testWidgets('combines catalog search with village filtering', (tester) async {
    final products = [
      _product(
        id: 'rice',
        name: 'Rice',
        village: 'Supplier Village',
        serviceVillages: ['Rampur'],
      ),
      _product(
        id: 'oil',
        name: 'Oil',
        village: 'Supplier Village',
        serviceVillages: ['Shivpur'],
      ),
    ];

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          productsProvider.overrideWith((ref) async => products),
          cartProvider.overrideWith(
            (ref) async => CartSummary(
              items: const [],
              totalRetail: 0,
              totalBulk: 0,
              savings: 0,
              totalItems: 0,
              qualifiesWholesale: false,
            ),
          ),
        ],
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: const ProductsScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).at(1), 'Rampur');
    await tester.pumpAndSettle();
    expect(find.text('Rice'), findsOneWidget);
    expect(find.text('Oil'), findsNothing);

    await tester.enterText(find.byType(TextField).at(0), 'oil');
    await tester.pumpAndSettle();
    expect(find.text('Rice'), findsNothing);
    expect(find.text('Oil'), findsNothing);
  });
}

Product _product({
  required String id,
  required String name,
  required String village,
  List<String> serviceVillages = const [],
}) {
  return Product(
    id: id,
    name: name,
    category: 'Groceries',
    unit: 'kg',
    price: 100,
    wholesalePrice: 80,
    moq: 1,
    stock: 10,
    supplierName: 'Local Supplier',
    supplierVillage: village,
    serviceVillages: serviceVillages,
  );
}
