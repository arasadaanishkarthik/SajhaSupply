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
  String _village = '';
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
    final cartCount = cartAsync.valueOrNull?.totalItems ?? 0;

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
                final matchesSearch =
                    q.isEmpty ||
                    '${p.name} ${p.category} ${p.supplierName} ${p.supplierVillage} ${p.location} ${p.serviceVillages.join(' ')}'
                        .toLowerCase()
                        .contains(q);
                if (!matchesSearch) return false;
                final village = _village.trim().toLowerCase();
                final productVillages =
                    '${p.supplierVillage} ${p.location} ${p.serviceVillages.join(' ')}'
                        .toLowerCase();
                return village.isEmpty || productVillages.contains(village);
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
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final searchField = TextField(
                          onChanged: (v) => setState(() => _search = v),
                          decoration: InputDecoration(
                            hintText: l10n.search,
                            prefixIcon: const Icon(Icons.search_rounded),
                            isDense: true,
                          ),
                        );
                        final villageField = TextField(
                          onChanged: (v) => setState(() => _village = v),
                          decoration: const InputDecoration(
                            hintText: 'Filter by village or hub',
                            prefixIcon: Icon(Icons.location_on_outlined),
                            isDense: true,
                          ),
                        );
                        final sortMenu = PopupMenuButton<String>(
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
                              child: const Text('Highest % wholesale savings'),
                            ),
                          ],
                        );

                        return Padding(
                          padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),
                          child: constraints.maxWidth >= 540
                              ? Row(
                                  children: [
                                    Expanded(child: searchField),
                                    const SizedBox(width: 8),
                                    Expanded(child: villageField),
                                    sortMenu,
                                  ],
                                )
                              : Column(
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(child: searchField),
                                        sortMenu,
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    villageField,
                                  ],
                                ),
                        );
                      },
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
                              action: FilledButton.tonal(
                                onPressed: () => setState(() {
                                  _search = '';
                                  _village = '';
                                  _category = 'All';
                                  _inStockOnly = false;
                                  _sort = 'default';
                                }),
                                child: const Text('Clear filters'),
                              ),
                            )
                          : GridView.builder(
                              padding: const EdgeInsets.all(14),
                              itemCount: filtered.length,
                              gridDelegate:
                                  const SliverGridDelegateWithMaxCrossAxisExtent(
                                    maxCrossAxisExtent: 230,
                                    mainAxisExtent: 282,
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
                                        SizedBox(
                                          height: 104,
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
                                        Expanded(
                                          child: Padding(
                                            padding: const EdgeInsets.all(10),
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  p.category,
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 10.5,
                                                    color: SajhaColors.muted,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  p.name,
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontWeight: FontWeight.w700,
                                                    fontSize: 13,
                                                  ),
                                                ),
                                                Text(
                                                  [
                                                    p.supplierName,
                                                    if (p.location.isNotEmpty)
                                                      p.location
                                                    else if (p
                                                        .supplierVillage
                                                        .isNotEmpty)
                                                      p.supplierVillage,
                                                  ].join(' · '),
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 10.5,
                                                    color: SajhaColors.muted,
                                                  ),
                                                ),
                                                const SizedBox(height: 5),
                                                Row(
                                                  children: [
                                                    Text(
                                                      '₹${p.wholesalePrice.toStringAsFixed(0)}',
                                                      style: const TextStyle(
                                                        fontWeight:
                                                            FontWeight.w800,
                                                        fontSize: 15,
                                                        color:
                                                            SajhaColors.forest,
                                                      ),
                                                    ),
                                                    const SizedBox(width: 5),
                                                    Text(
                                                      '₹${p.price.toStringAsFixed(0)}',
                                                      style: const TextStyle(
                                                        fontSize: 10.5,
                                                        color:
                                                            SajhaColors.muted,
                                                        decoration:
                                                            TextDecoration
                                                                .lineThrough,
                                                      ),
                                                    ),
                                                    const Spacer(),
                                                    if (savingsPct > 0)
                                                      Text(
                                                        '−$savingsPct%',
                                                        style: const TextStyle(
                                                          fontSize: 10,
                                                          fontWeight:
                                                              FontWeight.w700,
                                                          color:
                                                              SajhaColors.amber,
                                                        ),
                                                      ),
                                                  ],
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  '${l10n.moqLabel} ${p.moq} ${p.unit} · ${l10n.stockLabel} ${p.stock}',
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: TextStyle(
                                                    fontSize: 10,
                                                    color:
                                                        p.isLowStock ||
                                                            p.stock < p.moq
                                                        ? SajhaColors.amber
                                                        : SajhaColors.muted,
                                                  ),
                                                ),
                                                const Spacer(),
                                                SizedBox(
                                                  width: double.infinity,
                                                  child: FilledButton(
                                                    onPressed:
                                                        p.stock < p.moq ||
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
