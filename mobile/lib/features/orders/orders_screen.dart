import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/platform_repository.dart';

final ordersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).listOrders(),
);

class OrdersScreen extends ConsumerWidget {
  const OrdersScreen({super.key, this.supplierMode = false});
  final bool supplierMode;

  Future<void> _showInvoice(
    BuildContext context,
    WidgetRef ref,
    String orderId,
  ) async {
    try {
      final inv = await ref
          .read(platformRepositoryProvider)
          .getInvoice(orderId);
      if (!context.mounted) return;
      showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Invoice ${inv['invoiceNo']}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Buyer: ${inv['buyerDetails']?['name'] ?? ''}'),
              Text('Seller: ${inv['sellerDetails']?['company'] ?? ''}'),
              const SizedBox(height: 8),
              Text('Subtotal: ₹${inv['subtotalAmount']}'),
              Text('Delivery: ₹${inv['deliveryCharge']}'),
              Text(
                'Total: ₹${inv['totalAmount']} (Saved ₹${inv['totalSavings']})',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Close'),
            ),
          ],
        ),
      );
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: Text(supplierMode ? 'Incoming Orders' : 'My Orders'),
      actions: [
        IconButton(
          onPressed: () => ref.invalidate(ordersProvider),
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    body: ref
        .watch(ordersProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(apiMessage(e), textAlign: TextAlign.center),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => ref.invalidate(ordersProvider),
                  child: const Text('Retry'),
                ),
              ],
            ),
          ),
          data: (orders) {
            if (orders.isEmpty) {
              return const Center(child: Text('No orders recorded yet.'));
            }
            return ListView.separated(
              padding: const EdgeInsets.all(14),
              itemCount: orders.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (context, i) {
                final o = orders[i];
                final items = (o['items'] as List?) ?? [];
                final firstName = items.isNotEmpty
                    ? items.first['productName']
                    : o['orderNumber'];
                final status = (o['status'] ?? 'pending').toString();

                return Card(
                  color: Colors.white,
                  elevation: 0,
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                '$firstName',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                            Chip(label: Text(status.replaceAll('_', ' '))),
                          ],
                        ),
                        Text(
                          '${o['orderNumber']} · ${o['orderType']} · ${o['village']}',
                          style: const TextStyle(
                            color: Color(0xff64746b),
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Total: ₹${o['totalAmount']} · Savings: ₹${o['totalSavings'] ?? 0}',
                          style: const TextStyle(
                            color: forest,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          children: [
                            OutlinedButton(
                              onPressed: () => _showInvoice(
                                context,
                                ref,
                                o['id'].toString(),
                              ),
                              child: const Text('Invoice'),
                            ),
                            if (!supplierMode &&
                                (status == 'pending' || status == 'accepted'))
                              TextButton(
                                onPressed: () async {
                                  try {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .cancelOrder(o['id'].toString());
                                    ref.invalidate(ordersProvider);
                                  } catch (e) {
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(
                                        context,
                                      ).showSnackBar(
                                        SnackBar(content: Text(apiMessage(e))),
                                      );
                                    }
                                  }
                                },
                                child: const Text('Cancel'),
                              ),
                            if (supplierMode && status == 'pending') ...[
                              FilledButton(
                                onPressed: () async {
                                  await ref
                                      .read(platformRepositoryProvider)
                                      .supplierOrderAction(
                                        o['id'].toString(),
                                        'accepted',
                                      );
                                  ref.invalidate(ordersProvider);
                                },
                                child: const Text('Accept'),
                              ),
                              OutlinedButton(
                                onPressed: () async {
                                  await ref
                                      .read(platformRepositoryProvider)
                                      .supplierOrderAction(
                                        o['id'].toString(),
                                        'rejected',
                                      );
                                  ref.invalidate(ordersProvider);
                                },
                                child: const Text('Reject'),
                              ),
                            ],
                            if (supplierMode && status == 'accepted')
                              FilledButton(
                                onPressed: () async {
                                  await ref
                                      .read(platformRepositoryProvider)
                                      .supplierOrderAction(
                                        o['id'].toString(),
                                        'processing',
                                      );
                                  ref.invalidate(ordersProvider);
                                },
                                child: const Text('Pack'),
                              ),
                            if (supplierMode && status == 'processing')
                              FilledButton(
                                onPressed: () async {
                                  await ref
                                      .read(platformRepositoryProvider)
                                      .supplierOrderAction(
                                        o['id'].toString(),
                                        'dispatched',
                                      );
                                  ref.invalidate(ordersProvider);
                                },
                                child: const Text('Dispatch'),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            );
          },
        ),
  );
}
