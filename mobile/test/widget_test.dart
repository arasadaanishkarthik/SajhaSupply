import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/app.dart';

void main() {
  testWidgets('shows the SajhaSupply splash screen', (tester) async {
    await tester.pumpWidget(const SajhaSupplyApp());

    expect(find.text('Collective Buying. Smarter Living.'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(milliseconds: 800));
  });
}
