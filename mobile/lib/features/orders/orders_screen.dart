import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';

final ordersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchOrders(),
);

final disputesProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchDisputes(),
);

final paymentTransactionsProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchPaymentTransactions(),
);

class OrdersScreen extends ConsumerStatefulWidget {
  const OrdersScreen({super.key, this.supplierMode = false});
  final bool supplierMode;

  @override
  ConsumerState<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends ConsumerState<OrdersScreen> {
  String _statusFilter = 'all';

  Future<void> _showInvoiceModal(String orderId) async {
    try {
      final html = await ref
          .read(platformRepositoryProvider)
          .fetchInvoiceHtml(orderId);
      final stripped = html
          .replaceAll(RegExp(r'<style[\s\S]*?</style>'), '')
          .replaceAll(RegExp(r'<[^>]*>'), ' ')
          .replaceAll(RegExp(r'\s+'), ' ')
          .trim();
      if (!mounted) return;
      showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('GST / Wholesale Invoice'),
          content: SingleChildScrollView(
            child: Text(
              stripped.isNotEmpty ? stripped : 'Invoice generated on server.',
              style: const TextStyle(fontSize: 13, height: 1.4),
            ),
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(AppLocalizations.of(context)!.close),
            ),
          ],
        ),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  Future<void> _reportDispute(String orderId) async {
    String reason = 'Damaged items';
    final descCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Report Order Issue'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: reason,
                items: const [
                  DropdownMenuItem(
                    value: 'Damaged items',
                    child: Text('Damaged items'),
                  ),
                  DropdownMenuItem(
                    value: 'Short quantity / missing items',
                    child: Text('Short quantity'),
                  ),
                  DropdownMenuItem(
                    value: 'Pricing / invoice mismatch',
                    child: Text('Pricing mismatch'),
                  ),
                  DropdownMenuItem(
                    value: 'Late delivery',
                    child: Text('Late delivery'),
                  ),
                ],
                onChanged: (v) {
                  if (v != null) setLocal(() => reason = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: descCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Describe the issue',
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
    if (ok == true) {
      try {
        await ref
            .read(platformRepositoryProvider)
            .reportDispute(
              orderId: orderId,
              reason: reason,
              description: descCtrl.text.trim().isNotEmpty
                  ? descCtrl.text.trim()
                  : reason,
            );
        ref.invalidate(disputesProvider);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Dispute submitted to support.')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    descCtrl.dispose();
  }

  Future<void> _partialFulfillDialog(Map<String, dynamic> order) async {
    final items = (order['items'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final controllers = <TextEditingController>[];
    for (final it in items) {
      controllers.add(TextEditingController(text: '${it['quantity'] ?? 1}'));
    }

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Partial Fulfillment Quantities'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: List.generate(items.length, (idx) {
              final it = items[idx];
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: TextField(
                  controller: controllers[idx],
                  keyboardType: TextInputType.number,
                  decoration: InputDecoration(
                    labelText:
                        '${it['productName']} (ordered: ${it['quantity']})',
                  ),
                ),
              );
            }),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(AppLocalizations.of(context)!.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(AppLocalizations.of(context)!.confirm),
          ),
        ],
      ),
    );

    if (ok == true) {
      try {
        final fulfilledItems = <Map<String, dynamic>>[];
        for (var i = 0; i < items.length; i++) {
          fulfilledItems.add({
            'productId': items[i]['productId'],
            'fulfilledQuantity': int.tryParse(controllers[i].text.trim()) ?? 0,
          });
        }
        await ref
            .read(platformRepositoryProvider)
            .updateOrderStatus(
              order['_id'].toString(),
              'partially_fulfilled',
              fulfilledItems: fulfilledItems,
            );
        ref.invalidate(ordersProvider);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Order updated as partially fulfilled.'),
            ),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }

    for (final c in controllers) {
      c.dispose();
    }
  }

  Future<void> _updateStatus(String orderId, String status) async {
    try {
      await ref
          .read(platformRepositoryProvider)
          .updateOrderStatus(orderId, status);
      ref.invalidate(ordersProvider);
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Order marked $status')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return DefaultTabController(
      length: widget.supplierMode ? 1 : 2,
      child: Scaffold(
        appBar: AppBar(
          title: Text(l10n.navOrders),
          bottom: widget.supplierMode
              ? null
              : TabBar(
                  tabs: [
                    Tab(text: l10n.navOrders),
                    const Tab(text: 'Payments & Disputes'),
                  ],
                ),
        ),
        body: TabBarView(
          children: [
            ref
                .watch(ordersProvider)
                .when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (e, _) => ErrorView(
                    message: apiMessage(e),
                    onRetry: () => ref.invalidate(ordersProvider),
                  ),
                  data: (orders) {
                    final filtered = _statusFilter == 'all'
                        ? orders
                        : orders
                              .where((o) => o['status'] == _statusFilter)
                              .toList();

                    return RefreshIndicator(
                      onRefresh: () async => ref.invalidate(ordersProvider),
                      child: Column(
                        children: [
                          SizedBox(
                            height: 48,
                            child: ListView(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 6,
                              ),
                              scrollDirection: Axis.horizontal,
                              children:
                                  [
                                        'all',
                                        'pending',
                                        'confirmed',
                                        'partially_fulfilled',
                                        'dispatched',
                                        'delivered',
                                        'cancelled',
                                      ]
                                      .map(
                                        (s) => Padding(
                                          padding: const EdgeInsets.only(
                                            right: 8,
                                          ),
                                          child: ChoiceChip(
                                            label: Text(
                                              s == 'all'
                                                  ? l10n.all
                                                  : s
                                                        .replaceAll('_', ' ')
                                                        .toUpperCase(),
                                            ),
                                            selected: _statusFilter == s,
                                            onSelected: (_) => setState(
                                              () => _statusFilter = s,
                                            ),
                                          ),
                                        ),
                                      )
                                      .toList(),
                            ),
                          ),
                          Expanded(
                            child: filtered.isEmpty
                                ? EmptyView(
                                    icon: Icons.receipt_long_outlined,
                                    title: l10n.noData,
                                  )
                                : ListView.separated(
                                    padding: const EdgeInsets.all(14),
                                    itemCount: filtered.length,
                                    separatorBuilder: (_, __) =>
                                        const SizedBox(height: 10),
                                    itemBuilder: (context, i) {
                                      final o = filtered[i];
                                      final status = (o['status'] ?? 'pending')
                                          .toString();
                                      final items =
                                          (o['items'] as List? ?? const []);
                                      final id = (o['_id'] ?? '').toString();

                                      return Card(
                                        child: Padding(
                                          padding: const EdgeInsets.all(14),
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Row(
                                                children: [
                                                  Text(
                                                    '₹${((o['totalAmount'] as num?)?.toDouble() ?? 0).toStringAsFixed(0)}',
                                                    style: const TextStyle(
                                                      fontSize: 18,
                                                      fontWeight:
                                                          FontWeight.w800,
                                                      color: SajhaColors.forest,
                                                    ),
                                                  ),
                                                  const SizedBox(width: 8),
                                                  Text(
                                                    '(${items.length} items)',
                                                    style: const TextStyle(
                                                      fontSize: 12,
                                                      color: SajhaColors.muted,
                                                    ),
                                                  ),
                                                  const Spacer(),
                                                  StatusBadge(status: status),
                                                ],
                                              ),
                                              const SizedBox(height: 6),
                                              Text(
                                                '${o['deliveryAddress'] ?? ''} · ${(o['paymentMethod'] ?? 'cod').toString().toUpperCase()}',
                                                style: const TextStyle(
                                                  fontSize: 12.5,
                                                  color: SajhaColors.muted,
                                                ),
                                              ),
                                              const SizedBox(height: 6),
                                              ...items
                                                  .take(3)
                                                  .map(
                                                    (it) => Text(
                                                      '• ${it['productName']} × ${it['fulfilledQuantity'] ?? it['quantity']} (₹${it['unitPrice']})',
                                                      style: const TextStyle(
                                                        fontSize: 12,
                                                      ),
                                                    ),
                                                  ),
                                              const SizedBox(height: 10),
                                              Wrap(
                                                spacing: 8,
                                                runSpacing: 6,
                                                children: [
                                                  OutlinedButton.icon(
                                                    onPressed: () =>
                                                        _showInvoiceModal(id),
                                                    icon: const Icon(
                                                      Icons
                                                          .description_outlined,
                                                      size: 16,
                                                    ),
                                                    label: const Text(
                                                      'Invoice',
                                                    ),
                                                  ),
                                                  if (!widget.supplierMode &&
                                                      status == 'pending')
                                                    OutlinedButton(
                                                      onPressed: () async {
                                                        final ok =
                                                            await showConfirmDialog(
                                                              context,
                                                              title: 'Cancel Order',
                                                              message: 'Cancel this order and restore stock?',
                                                            );
                                                        if (ok == true) {
                                                          await ref
                                                              .read(
                                                                platformRepositoryProvider,
                                                              )
                                                              .cancelOrder(id);
                                                          ref.invalidate(
                                                            ordersProvider,
                                                          );
                                                        }
                                                      },
                                                      child: Text(l10n.cancel),
                                                    ),
                                                  if (!widget.supplierMode &&
                                                      status != 'cancelled')
                                                    TextButton(
                                                      onPressed: () =>
                                                          _reportDispute(id),
                                                      child: const Text(
                                                        'Report Issue',
                                                      ),
                                                    ),
                                                  if (widget.supplierMode &&
                                                      status == 'pending') ...[
                                                    FilledButton(
                                                      onPressed: () =>
                                                          _updateStatus(
                                                            id,
                                                            'confirmed',
                                                          ),
                                                      child: Text(l10n.confirm),
                                                    ),
                                                    OutlinedButton(
                                                      onPressed: () =>
                                                          _partialFulfillDialog(
                                                            o,
                                                          ),
                                                      child: const Text(
                                                        'Partial Fulfill',
                                                      ),
                                                    ),
                                                  ],
                                                  if (widget.supplierMode &&
                                                      (status == 'confirmed' ||
                                                          status ==
                                                              'partially_fulfilled'))
                                                    FilledButton.tonal(
                                                      onPressed: () =>
                                                          _updateStatus(
                                                            id,
                                                            'dispatched',
                                                          ),
                                                      child: const Text(
                                                        'Dispatch',
                                                      ),
                                                    ),
                                                ],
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
            if (!widget.supplierMode) _PaymentsAndDisputesTab(),
          ],
        ),
      ),
    );
  }
}

class _PaymentsAndDisputesTab extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final txAsync = ref.watch(paymentTransactionsProvider);
    final dispAsync = ref.watch(disputesProvider);

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        const Text(
          'Payment Transactions',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
        ),
        const SizedBox(height: 8),
        txAsync.when(
          loading: () => const LinearProgressIndicator(),
          error: (e, _) => Text(apiMessage(e)),
          data: (txs) => txs.isEmpty
              ? const Card(
                  child: ListTile(title: Text('No payment transactions yet.')),
                )
              : Column(
                  children: txs
                      .map(
                        (tx) => Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: ListTile(
                            title: Text(
                              '₹${tx['amount']} · ${(tx['method'] ?? 'cod').toString().toUpperCase()}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            subtitle: Text('${tx['provider'] ?? 'offline'}'),
                            trailing: StatusBadge(
                              status: '${tx['status'] ?? 'pending'}',
                            ),
                          ),
                        ),
                      )
                      .toList(),
                ),
        ),
        const SizedBox(height: 18),
        const Text(
          'Order Disputes & Support Tickets',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
        ),
        const SizedBox(height: 8),
        dispAsync.when(
          loading: () => const LinearProgressIndicator(),
          error: (e, _) => Text(apiMessage(e)),
          data: (disputes) => disputes.isEmpty
              ? const Card(child: ListTile(title: Text('No open disputes.')))
              : Column(
                  children: disputes
                      .map(
                        (d) => Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: ListTile(
                            title: Text(
                              '${d['subject'] ?? d['reason'] ?? ''}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            subtitle: Text(
                              '${d['description'] ?? ''}${d['resolutionNote'] != null && d['resolutionNote'].toString().isNotEmpty ? '\nResolution: ${d['resolutionNote']}' : ''}',
                            ),
                            trailing: StatusBadge(
                              status: '${d['status'] ?? 'open'}',
                            ),
                          ),
                        ),
                      )
                      .toList(),
                ),
        ),
      ],
    );
  }
}
