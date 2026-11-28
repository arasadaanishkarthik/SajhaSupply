import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import 'product_repository.dart';

class ProductsScreen extends ConsumerStatefulWidget {
  const ProductsScreen({super.key});
  @override
  ConsumerState<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends ConsumerState<ProductsScreen> {
  String search = '', category = 'All';
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('FMCG Product Catalog')),
    body: ref
        .watch(productsProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => _ErrorState(
            message: apiMessage(e),
            onRetry: () => ref.invalidate(productsProvider),
          ),
          data: (products) {
            final categories = [
              'All',
              ...{for (final p in products) p.category},
            ];
            final filtered = products
                .where(
                  (p) =>
                      (category == 'All' || p.category == category) &&
                      '${p.name} ${p.category}'.toLowerCase().contains(
                        search.toLowerCase(),
                      ),
                )
                .toList();
            return Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
                  child: TextField(
                    onChanged: (value) => setState(() => search = value),
                    decoration: InputDecoration(
                      hintText: 'Search products and categories',
                      prefixIcon: const Icon(Icons.search),
                      filled: true,
                      fillColor: Colors.white,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(13),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
                SizedBox(
                  height: 54,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 8,
                    ),
                    scrollDirection: Axis.horizontal,
                    itemCount: categories.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 8),
                    itemBuilder: (context, i) {
                      final value = categories[i];
                      return ChoiceChip(
                        label: Text(value),
                        selected: category == value,
                        onSelected: (_) => setState(() => category = value),
                      );
                    },
                  ),
                ),
                Expanded(
                  child: filtered.isEmpty
                      ? const Center(
                          child: Text('No products match your search.'),
                        )
                      : GridView.builder(
                          padding: const EdgeInsets.all(14),
                          itemCount: filtered.length,
                          gridDelegate:
                              const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                childAspectRatio: .66,
                                crossAxisSpacing: 12,
                                mainAxisSpacing: 12,
                              ),
                          itemBuilder: (context, index) {
                            final p = filtered[index];
                            return Card(
                              clipBehavior: Clip.antiAlias,
                              elevation: 0,
                              color: Colors.white,
                              child: InkWell(
                                onTap: () => context.push('/products/${p.id}'),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Image.network(
                                        p.image,
                                        width: double.infinity,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, __, ___) =>
                                            const ColoredBox(
                                              color: Color(0xffe8f2ea),
                                              child: Center(
                                                child: Icon(
                                                  Icons.inventory_2_outlined,
                                                  size: 40,
                                                ),
                                              ),
                                            ),
                                      ),
                                    ),
                                    Padding(
                                      padding: const EdgeInsets.all(11),
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            p.category,
                                            style: const TextStyle(
                                              color: Color(0xff64746b),
                                              fontSize: 11,
                                            ),
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            p.name,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                          const SizedBox(height: 8),
                                          Text(
                                            '₹${p.bulkPrice.toStringAsFixed(0)} bulk',
                                            style: const TextStyle(
                                              color: Color(0xff174c38),
                                              fontWeight: FontWeight.w800,
                                            ),
                                          ),
                                          Text(
                                            'Retail ₹${p.price.toStringAsFixed(0)} · MOQ ${p.minQty}',
                                            style: const TextStyle(
                                              fontSize: 11,
                                              color: Color(0xff64746b),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),
              ],
            );
          },
        ),
    floatingActionButton: FloatingActionButton(
      onPressed: () => context.push('/cart'),
      child: const Icon(Icons.shopping_cart_outlined),
    ),
  );
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.cloud_off_outlined, size: 42),
          const SizedBox(height: 12),
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: onRetry, child: const Text('Try again')),
        ],
      ),
    ),
  );
}
