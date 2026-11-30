import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import '../cart/cart_repository.dart';
import 'product_repository.dart';

class ProductDetailScreen extends ConsumerStatefulWidget {
  const ProductDetailScreen({super.key, required this.id});
  final String id;

  @override
  ConsumerState<ProductDetailScreen> createState() =>
      _ProductDetailScreenState();
}

class _ProductDetailScreenState extends ConsumerState<ProductDetailScreen> {
  int _qty = 1;
  bool _qtyInitialized = false;
  bool _adding = false;
  late Future<Product> _productFuture;

  @override
  void initState() {
    super.initState();
    _productFuture = _fetchProduct();
  }

  @override
  void didUpdateWidget(covariant ProductDetailScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.id != widget.id) {
      _qty = 1;
      _qtyInitialized = false;
      _productFuture = _fetchProduct();
    }
  }

  Future<Product> _fetchProduct() =>
      ref.read(productRepositoryProvider).detail(widget.id);

  void _retryProduct() {
    setState(() => _productFuture = _fetchProduct());
  }

  Future<void> _sendEnquiry(Product p) async {
    final priceCtrl = TextEditingController(
      text: '${p.wholesalePrice.toInt()}',
    );
    final msgCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Enquire: ${p.name}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Requested Quantity: $_qty ${p.unit}',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: priceCtrl,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: 'Proposed Price per ${p.unit} (₹)',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: msgCtrl,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Message (optional)',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Send Enquiry'),
          ),
        ],
      ),
    );
    if (ok == true) {
      try {
        await ref.read(dioProvider).post(
          '/enquiries',
          data: {
            'productId': p.id,
            'requestedQuantity': _qty,
            if (priceCtrl.text.trim().isNotEmpty)
              'proposedPrice': double.tryParse(priceCtrl.text.trim()),
            'message': msgCtrl.text.trim(),
          },
        );
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Enquiry sent to producer!')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    priceCtrl.dispose();
    msgCtrl.dispose();
  }

  Future<void> _saveFavourite(Product p) async {
    try {
      await ref.read(dioProvider).post(
        '/favourites',
        data: {'targetType': 'product', 'targetId': p.id},
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Saved to favourites!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  Future<void> _writeReview(String supplierId) async {
    int rating = 5;
    final commentCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: Text(AppLocalizations.of(context)!.writeReview),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(5, (i) {
                  final star = i + 1;
                  return IconButton(
                    icon: Icon(
                      star <= rating
                          ? Icons.star_rounded
                          : Icons.star_border_rounded,
                      color: SajhaColors.amber,
                    ),
                    onPressed: () => setLocal(() => rating = star),
                  );
                }),
              ),
              TextField(
                controller: commentCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Feedback on quality & delivery',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: Text(AppLocalizations.of(context)!.cancel),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: Text(AppLocalizations.of(context)!.submit),
            ),
          ],
        ),
      ),
    );
    if (ok != true) {
      commentCtrl.dispose();
      return;
    }
    try {
      await ref
          .read(platformRepositoryProvider)
          .createSupplierReview(
            supplierId: supplierId,
            rating: rating,
            comment: commentCtrl.text.trim(),
          );
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Review submitted!')));
        setState(() {});
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      commentCtrl.dispose();
    }
  }

  Future<void> _addToCart(Product p) async {
    setState(() => _adding = true);
    try {
      await ref.read(cartRepositoryProvider).add(p.id, _qty);
      ref.invalidate(cartProvider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Added $_qty × ${p.name} to cart')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.navCatalog)),
      body: FutureBuilder<Product>(
        future: _productFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return ErrorView(
              message: apiMessage(snapshot.error!),
              onRetry: _retryProduct,
            );
          }
          final p = snapshot.data!;
          if (!_qtyInitialized) {
            _qty = p.moq;
            _qtyInitialized = true;
          }
          final img = resolveMediaUrl(p.image);
          final unitPrice = p.effectiveUnitPrice(_qty);
          final totalCost = unitPrice * _qty;

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(18),
                child: img.isNotEmpty
                    ? Image.network(
                        img,
                        height: 230,
                        width: double.infinity,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => _fallbackHero(),
                      )
                    : _fallbackHero(),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  StatusBadge(status: 'active', label: p.category),
                  const SizedBox(width: 8),
                  StatusBadge(
                    status: p.stock > 0
                        ? (p.isLowStock ? 'pending' : 'verified')
                        : 'rejected',
                    label: p.stock > 0
                        ? '${l10n.stockLabel}: ${p.stock}'
                        : l10n.outOfStock,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                p.name,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Card(
                color: SajhaColors.softMint,
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            l10n.bulkLabel,
                            style: const TextStyle(
                              fontSize: 11,
                              color: SajhaColors.muted,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            '₹${unitPrice.toStringAsFixed(2)} / ${p.unit}',
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: SajhaColors.forest,
                            ),
                          ),
                        ],
                      ),
                      const Spacer(),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            l10n.retailLabel,
                            style: const TextStyle(
                              fontSize: 11,
                              color: SajhaColors.muted,
                            ),
                          ),
                          Text(
                            '₹${p.price.toStringAsFixed(0)}',
                            style: const TextStyle(
                              fontSize: 15,
                              color: SajhaColors.muted,
                              decoration: TextDecoration.lineThrough,
                            ),
                          ),
                          Text(
                            '${l10n.moqLabel}: ${p.moq} ${p.unit}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              if (p.description.isNotEmpty) ...[
                const SizedBox(height: 12),
                Text(
                  p.description,
                  style: const TextStyle(color: SajhaColors.ink, height: 1.45),
                ),
              ],
              if (p.bulkTiers.isNotEmpty) ...[
                const SizedBox(height: 16),
                Text(
                  l10n.bulkTiers,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: p.bulkTiers.map((t) {
                    final selected = _qty >= t.minQty;
                    return ActionChip(
                      label: Text(
                        '${t.minQty}+ → ₹${t.price.toStringAsFixed(0)}',
                      ),
                      backgroundColor: selected ? SajhaColors.softMint : null,
                      onPressed: () => setState(() => _qty = t.minQty),
                    );
                  }).toList(),
                ),
              ],
              const SizedBox(height: 16),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(
                            Icons.factory_outlined,
                            color: SajhaColors.forest,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  p.supplierName,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                if (p.supplierVillage.isNotEmpty)
                                  Text(
                                    p.supplierVillage,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: SajhaColors.muted,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          if (p.supplierRating > 0)
                            Row(
                              children: [
                                const Icon(
                                  Icons.star_rounded,
                                  size: 16,
                                  color: SajhaColors.amber,
                                ),
                                Text(
                                  p.supplierRating.toStringAsFixed(1),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                        ],
                      ),
                      if (p.supplierId.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        FutureBuilder<List<Map<String, dynamic>>>(
                          future: ref
                              .read(platformRepositoryProvider)
                              .fetchSupplierReviews(p.supplierId),
                          builder: (context, revSnap) {
                            final reviews = revSnap.data ?? const [];
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Text(
                                      '${l10n.reviews} (${reviews.length})',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 13,
                                      ),
                                    ),
                                    const Spacer(),
                                    TextButton(
                                      onPressed: () =>
                                          _writeReview(p.supplierId),
                                      child: Text(l10n.writeReview),
                                    ),
                                  ],
                                ),
                                ...reviews
                                    .take(3)
                                    .map(
                                      (r) => Padding(
                                        padding: const EdgeInsets.only(top: 6),
                                        child: Text(
                                          '★ ${r['rating']} — ${r['comment'] ?? ''}',
                                          style: const TextStyle(
                                            fontSize: 12.5,
                                            color: SajhaColors.muted,
                                          ),
                                        ),
                                      ),
                                    ),
                              ],
                            );
                          },
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  IconButton.outlined(
                    onPressed: _qty > 1 ? () => setState(() => _qty--) : null,
                    icon: const Icon(Icons.remove_rounded),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    child: Text(
                      '$_qty ${p.unit}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 16,
                      ),
                    ),
                  ),
                  IconButton.outlined(
                    onPressed: _qty < p.stock
                        ? () => setState(() => _qty++)
                        : null,
                    icon: const Icon(Icons.add_rounded),
                  ),
                  const Spacer(),
                  Text(
                    '₹${totalCost.toStringAsFixed(0)}',
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w800,
                      color: SajhaColors.forest,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              FilledButton.icon(
                onPressed: p.stock < _qty || _adding
                    ? null
                    : () => _addToCart(p),
                icon: const Icon(Icons.add_shopping_cart_rounded),
                label: Text(
                  _adding
                      ? l10n.loading
                      : '${l10n.addToCart} ($_qty ${p.unit})',
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _sendEnquiry(p),
                      icon: const Icon(Icons.chat_bubble_outline_rounded, size: 18),
                      label: const Text('Send Enquiry'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  IconButton.outlined(
                    tooltip: 'Save to Favourites',
                    onPressed: () => _saveFavourite(p),
                    icon: const Icon(Icons.favorite_border_rounded),
                  ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _fallbackHero() => Container(
    height: 210,
    color: SajhaColors.softMint,
    child: const Icon(
      Icons.inventory_2_outlined,
      size: 64,
      color: SajhaColors.forest,
    ),
  );
}
