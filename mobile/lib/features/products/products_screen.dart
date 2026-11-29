import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import '../cart/cart_repository.dart';
import 'product_repository.dart';

class ProductsScreen extends ConsumerStatefulWidget {
  const ProductsScreen({super.key});

  @override
  ConsumerState<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends ConsumerState<ProductsScreen> {
  String _search = '';
  String _category = 'All';
  String _sort = 'default';
  bool _inStockOnly = false;
  String? _addingId;

  Future<void> _quickAdd(String productId, int qty, String name) async {
    setState(() => _addingId = productId);
    try {
      await ref.read(cartRepositoryProvider).add(productId, qty);
      ref.invalidate(cartProvider);
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Added $qty × $name to cart')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _addingId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final cartAsync = ref.watch(cartProvider);
    final cartCount = cartAsync.valueOrNull?.items.length ?? 0;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.navCatalog),
        actions: [
          Stack(
            alignment: Alignment.center,
            children: [
              IconButton(
                tooltip: l10n.navCart,
                icon: const Icon(Icons.shopping_cart_outlined),
                onPressed: () => context.push('/cart'),
              ),
              if (cartCount > 0)
                Positioned(
                  right: 6,
                  top: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 5,
                      vertical: 1,
                    ),
                    decoration: BoxDecoration(
                      color: SajhaColors.forest,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      '$cartCount',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
      body: ref
          .watch(productsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(productsProvider),
            ),
            data: (products) {
              final categories = [
                'All',
                ...{for (final p in products) p.category},
              ];
              var filtered = products.where((p) {
                if (!p.isActive) return false;
                if (_inStockOnly && p.stock <= 0) return false;
                if (_category != 'All' && p.category != _category) return false;
                final q = _search.trim().toLowerCase();
                if (q.isNotEmpty) {
                  return '${p.name} ${p.category} ${p.supplierName} ${p.supplierVillage}'
                      .toLowerCase()
                      .contains(q);
                }
                return true;
              }).toList();

              if (_sort == 'price_asc') {
                filtered.sort(
                  (a, b) => a.wholesalePrice.compareTo(b.wholesalePrice),
                );
              } else if (_sort == 'price_desc') {
                filtered.sort(
                  (a, b) => b.wholesalePrice.compareTo(a.wholesalePrice),
                );
              } else if (_sort == 'savings') {
                filtered.sort((a, b) {
                  final sa = a.price > 0
                      ? (a.price - a.wholesalePrice) / a.price
                      : 0;
                  final sb = b.price > 0
                      ? (b.price - b.wholesalePrice) / b.price
                      : 0;
                  return sb.compareTo(sa);
                });
              }

              return RefreshIndicator(
                onRefresh: () async => ref.invalidate(productsProvider),
                child: Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              onChanged: (v) => setState(() => _search = v),
                              decoration: InputDecoration(
                                hintText: l10n.search,
                                prefixIcon: const Icon(Icons.search_rounded),
                                isDense: true,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          PopupMenuButton<String>(
                            tooltip: 'Sort & filter',
                            icon: Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: SajhaColors.border),
                              ),
                              child: const Icon(Icons.tune_rounded, size: 20),
                            ),
                            onSelected: (val) {
                              if (val == 'in_stock') {
                                setState(() => _inStockOnly = !_inStockOnly);
                              } else {
                                setState(() => _sort = val);
                              }
                            },
                            itemBuilder: (_) => [
                              CheckedPopupMenuItem(
                                value: 'in_stock',
                                checked: _inStockOnly,
                                child: const Text('In stock only'),
                              ),
                              const PopupMenuDivider(),
                              CheckedPopupMenuItem(
                                value: 'default',
                                checked: _sort == 'default',
                                child: const Text('Default order'),
                              ),
                              CheckedPopupMenuItem(
                                value: 'price_asc',
                                checked: _sort == 'price_asc',
                                child: const Text('Bulk price: Low to High'),
                              ),
                              CheckedPopupMenuItem(
                                value: 'price_desc',
                                checked: _sort == 'price_desc',
                                child: const Text('Bulk price: High to Low'),
                              ),
                              CheckedPopupMenuItem(
                                value: 'savings',
                                checked: _sort == 'savings',
                                child: const Text(
                                  'Highest % wholesale savings',
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    SizedBox(
                      height: 48,
                      child: ListView.separated(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        scrollDirection: Axis.horizontal,
                        itemCount: categories.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 8),
                        itemBuilder: (_, i) {
                          final cat = categories[i];
                          return ChoiceChip(
                            label: Text(cat == 'All' ? l10n.all : cat),
                            selected: _category == cat,
                            onSelected: (_) => setState(() => _category = cat),
                          );
                        },
                      ),
                    ),
                    Expanded(
                      child: filtered.isEmpty
                          ? EmptyView(
                              icon: Icons.inventory_2_outlined,
                              title: l10n.noData,
                            )
                          : GridView.builder(
                              padding: const EdgeInsets.all(14),
                              itemCount: filtered.length,
                              gridDelegate:
                                  const SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: 2,
                                    childAspectRatio: 0.63,
                                    crossAxisSpacing: 12,
                                    mainAxisSpacing: 12,
                                  ),
                              itemBuilder: (context, index) {
                                final p = filtered[index];
                                final img = resolveMediaUrl(p.image);
                                final savingsPct = p.price > 0
                                    ? (((p.price - p.wholesalePrice) /
                                                  p.price) *
                                              100)
                                          .round()
                                    : 0;
                                return Card(
                                  clipBehavior: Clip.antiAlias,
                                  child: InkWell(
                                    onTap: () =>
                                        context.push('/products/${p.id}'),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.stretch,
                                      children: [
                                        Expanded(
                                          child: Stack(
                                            fit: StackFit.expand,
                                            children: [
                                              img.isNotEmpty
                                                  ? Image.network(
                                                      img,
                                                      fit: BoxFit.cover,
                                                      errorBuilder: (
                                                        _,
                                                        __,
                                                        ___,
                                                      ) => _imgPlaceholder(),
                                                    )
                                                  : _imgPlaceholder(),
                                              if (savingsPct > 0)
                                                Positioned(
                                                  top: 8,
                                                  left: 8,
                                                  child: Container(
                                                    padding:
                                                        const EdgeInsets.symmetric(
                                                          horizontal: 7,
                                                          vertical: 3,
                                                        ),
                                                    decoration: BoxDecoration(
                                                      color: SajhaColors.forest,
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            8,
                                                          ),
                                                    ),
                                                    child: Text(
                                                      '-$savingsPct%',
                                                      style: const TextStyle(
                                                        color: Colors.white,
                                                        fontSize: 10,
                                                        fontWeight:
                                                            FontWeight.w700,
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                              if (p.stock <= 0)
                                                Container(
                                                  color: Colors.black54,
                                                  alignment: Alignment.center,
                                                  child: Text(
                                                    l10n.outOfStock,
                                                    style: const TextStyle(
                                                      color: Colors.white,
                                                      fontWeight:
                                                          FontWeight.w700,
                                                    ),
                                                  ),
                                                ),
                                            ],
                                          ),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.all(10),
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                p.name,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontWeight: FontWeight.w700,
                                                  fontSize: 13.5,
                                                ),
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                p.supplierName,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(
                                                  fontSize: 11,
                                                  color: SajhaColors.muted,
                                                ),
                                              ),
                                              const SizedBox(height: 6),
                                              Row(
                                                children: [
                                                  Text(
                                                    '₹${p.wholesalePrice.toStringAsFixed(0)}',
                                                    style: const TextStyle(
                                                      fontWeight:
                                                          FontWeight.w800,
                                                      fontSize: 15,
                                                      color: SajhaColors.forest,
                                                    ),
                                                  ),
                                                  const SizedBox(width: 4),
                                                  Text(
                                                    '₹${p.price.toStringAsFixed(0)}',
                                                    style: const TextStyle(
                                                      fontSize: 11,
                                                      color: SajhaColors.muted,
                                                      decoration: TextDecoration
                                                          .lineThrough,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                '${l10n.moqLabel} ${p.moq} ${p.unit} · ${l10n.stockLabel} ${p.stock}',
                                                style: TextStyle(
                                                  fontSize: 10.5,
                                                  color: p.isLowStock
                                                      ? SajhaColors.amber
                                                      : SajhaColors.muted,
                                                ),
                                              ),
                                              const SizedBox(height: 8),
                                              SizedBox(
                                                width: double.infinity,
                                                child: FilledButton(
                                                  onPressed:
                                                      p.stock <= 0 ||
                                                          _addingId == p.id
                                                      ? null
                                                      : () => _quickAdd(
                                                          p.id,
                                                          p.moq,
                                                          p.name,
                                                        ),
                                                  style: FilledButton.styleFrom(
                                                    padding:
                                                        const EdgeInsets.symmetric(
                                                          vertical: 8,
                                                        ),
                                                    minimumSize:
                                                        const Size.fromHeight(
                                                          34,
                                                        ),
                                                  ),
                                                  child: Text(
                                                    _addingId == p.id
                                                        ? '...'
                                                        : l10n.addToCart,
                                                    style: const TextStyle(
                                                      fontSize: 12,
                                                    ),
                                                  ),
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
                ),
              );
            },
          ),
    );
  }

  Widget _imgPlaceholder() => Container(
    color: SajhaColors.softMint,
    child: const Icon(
      Icons.inventory_2_outlined,
      size: 40,
      color: SajhaColors.forest,
    ),
  );
}
