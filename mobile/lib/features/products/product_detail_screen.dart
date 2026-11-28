import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../cart/cart_repository.dart';
import 'product_repository.dart';

class ProductDetailScreen extends ConsumerWidget {
  const ProductDetailScreen({super.key, required this.id});
  final String id;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Product details')),
    body: FutureBuilder(
      future: ref.read(productRepositoryProvider).detail(id),
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError) {
          return Center(child: Text(apiMessage(snapshot.error!)));
        }
        final p = snapshot.data!;
        return ListView(
          padding: const EdgeInsets.all(18),
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: Image.network(
                p.image,
                height: 250,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const SizedBox(
                  height: 220,
                  child: Icon(Icons.inventory_2_outlined, size: 60),
                ),
              ),
            ),
            const SizedBox(height: 18),
            Text(p.category, style: const TextStyle(color: Color(0xff64746b))),
            Text(
              p.name,
              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
            ),
            Text(p.supplier, style: const TextStyle(color: Color(0xff64746b))),
            const SizedBox(height: 12),
            Text(
              '₹${p.bulkPrice.toStringAsFixed(0)} / ${p.unit}  ·  Retail ₹${p.price.toStringAsFixed(0)}',
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Color(0xff174c38),
              ),
            ),
            const SizedBox(height: 14),
            Text(p.description),
            const SizedBox(height: 14),
            Text(
              'Minimum collective quantity: ${p.minQty} units\nAvailable stock: ${p.stock} units',
            ),
            const SizedBox(height: 24),
            FilledButton.icon(
              onPressed: () async {
                try {
                  await ref.read(cartRepositoryProvider).add(p.id);
                  ref.invalidate(cartProvider);
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Added to collective cart')),
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context)
                        .showSnackBar(SnackBar(content: Text(apiMessage(e))));
                  }
                }
              },
              icon: const Icon(Icons.add_shopping_cart),
              label: const Text('Add to Cart'),
            ),
          ],
        );
      },
    ),
  );
}
