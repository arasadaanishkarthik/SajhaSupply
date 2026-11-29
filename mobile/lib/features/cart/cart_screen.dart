import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import '../auth/auth_repository.dart';
import '../orders/orders_screen.dart';
import 'cart_repository.dart';

class CartScreen extends ConsumerStatefulWidget {
  const CartScreen({super.key});

  @override
  ConsumerState<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends ConsumerState<CartScreen> {
  String _deliveryMode = 'direct';
  String _paymentMethod = 'cod';
  late final TextEditingController _addressCtrl;
  bool _checkingOut = false;

  @override
  void initState() {
    super.initState();
    final user = ref.read(currentUserProvider);
    final defaultAddr = [
      user?.shopName,
      user?.businessAddress,
      user?.village,
    ].where((e) => e != null && e.trim().isNotEmpty).join(', ');
    _addressCtrl = TextEditingController(
      text: defaultAddr.isNotEmpty ? defaultAddr : 'Village Market Hub',
    );
  }

  @override
  void dispose() {
    _addressCtrl.dispose();
    super.dispose();
  }

  Future<void> _checkout() async {
    final addr = _addressCtrl.text.trim();
    if (addr.length < 4) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a valid delivery address.')),
      );
      return;
    }

    setState(() => _checkingOut = true);
    try {
      final result = await ref
          .read(platformRepositoryProvider)
          .placeOrder(
            deliveryMode: _deliveryMode,
            deliveryAddress: addr,
            paymentMethod: _paymentMethod,
          );
      ref.invalidate(cartProvider);
      ref.invalidate(ordersProvider);
      if (mounted) {
        final msg = (result['message'] ?? 'Order placed successfully!')
            .toString();
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(msg)));
        context.push('/orders');
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _checkingOut = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.yourCart),
        actions: [
          IconButton(
            tooltip: l10n.clearCart,
            icon: const Icon(Icons.delete_sweep_outlined),
            onPressed: () async {
              final ok = await showConfirmDialog(
                context,
                title: l10n.clearCart,
                message: 'Remove all items from your cart?',
                confirmLabel: l10n.clearCart,
              );
              if (ok == true) {
                await ref.read(cartRepositoryProvider).clear();
                ref.invalidate(cartProvider);
              }
            },
          ),
        ],
      ),
      body: ref
          .watch(cartProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(cartProvider),
            ),
            data: (cart) {
              if (cart.items.isEmpty) {
                return EmptyView(
                  icon: Icons.shopping_cart_outlined,
                  title: l10n.emptyCart,
                  action: FilledButton.icon(
                    onPressed: () => context.push('/products'),
                    icon: const Icon(Icons.storefront_outlined),
                    label: Text(l10n.navCatalog),
                  ),
                );
              }

              return ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  if (cart.moqIssues.isNotEmpty)
                    Card(
                      color: SajhaColors.amberSoft,
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'MOQ Adjustments Needed',
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                color: SajhaColors.amber,
                              ),
                            ),
                            const SizedBox(height: 4),
                            ...cart.moqIssues.map(
                              (m) => Text(
                                '${m['name']}: current ${m['currentQty']}, min ${m['requiredMoq']}',
                                style: const TextStyle(fontSize: 12),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ...cart.items.map((item) {
                    final img = resolveMediaUrl(item.product.image);
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(10),
                              child: img.isNotEmpty
                                  ? Image.network(
                                      img,
                                      width: 56,
                                      height: 56,
                                      fit: BoxFit.cover,
                                      errorBuilder: (_, __, ___) =>
                                          _thumbFallback(),
                                    )
                                  : _thumbFallback(),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    item.product.name,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    '₹${item.unitPrice.toStringAsFixed(0)}/${item.product.unit} · ${l10n.moqLabel} ${item.product.moq}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: SajhaColors.muted,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '₹${item.lineTotal.toStringAsFixed(0)}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      color: SajhaColors.forest,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              onPressed: () async {
                                if (item.quantity <= 1) {
                                  await ref
                                      .read(cartRepositoryProvider)
                                      .remove(item.id);
                                } else {
                                  await ref
                                      .read(cartRepositoryProvider)
                                      .update(item.id, item.quantity - 1);
                                }
                                ref.invalidate(cartProvider);
                              },
                              icon: const Icon(Icons.remove_circle_outline),
                            ),
                            Text(
                              '${item.quantity}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            IconButton(
                              onPressed: () async {
                                await ref
                                    .read(cartRepositoryProvider)
                                    .update(item.id, item.quantity + 1);
                                ref.invalidate(cartProvider);
                              },
                              icon: const Icon(Icons.add_circle_outline),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 8),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            l10n.deliveryMode,
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(height: 8),
                          SegmentedButton<String>(
                            segments: [
                              ButtonSegment(
                                value: 'direct',
                                label: Text(l10n.directDelivery),
                              ),
                              ButtonSegment(
                                value: 'hub',
                                label: Text(l10n.collectionHub),
                              ),
                            ],
                            selected: {_deliveryMode},
                            onSelectionChanged: (s) =>
                                setState(() => _deliveryMode = s.first),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _addressCtrl,
                            decoration: InputDecoration(
                              labelText: l10n.deliveryAddress,
                            ),
                          ),
                          const SizedBox(height: 12),
                          DropdownButtonFormField<String>(
                            initialValue: _paymentMethod,
                            decoration: const InputDecoration(
                              labelText: 'Payment Method',
                            ),
                            items: const [
                              DropdownMenuItem(
                                value: 'cod',
                                child: Text('Cash on Delivery (COD)'),
                              ),
                              DropdownMenuItem(
                                value: 'upi',
                                child: Text('UPI / Bank Transfer'),
                              ),
                            ],
                            onChanged: (v) {
                              if (v != null) {
                                setState(() => _paymentMethod = v);
                              }
                            },
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Card(
                    color: SajhaColors.softMint,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        children: [
                          _row(
                            l10n.retailLabel,
                            '₹${cart.totalRetail.toStringAsFixed(0)}',
                          ),
                          const SizedBox(height: 4),
                          _row(
                            l10n.wholesaleSavings,
                            '-₹${cart.savings.toStringAsFixed(0)}',
                            valueColor: SajhaColors.forest,
                          ),
                          const Divider(height: 18),
                          Row(
                            children: [
                              const Text(
                                'Net Payable',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 16,
                                ),
                              ),
                              const Spacer(),
                              Text(
                                '₹${cart.totalBulk.toStringAsFixed(0)}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 20,
                                  color: SajhaColors.forest,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: _checkingOut ? null : _checkout,
                    child: _checkingOut
                        ? const SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text(l10n.placeOrder),
                  ),
                ],
              );
            },
          ),
    );
  }

  Widget _thumbFallback() => Container(
    width: 56,
    height: 56,
    color: SajhaColors.softMint,
    child: const Icon(Icons.inventory_2_outlined, color: SajhaColors.forest),
  );

  Widget _row(String k, String v, {Color? valueColor}) => Row(
    children: [
      Text(k, style: const TextStyle(color: SajhaColors.muted)),
      const Spacer(),
      Text(
        v,
        style: TextStyle(fontWeight: FontWeight.w700, color: valueColor),
      ),
    ],
  );
}
