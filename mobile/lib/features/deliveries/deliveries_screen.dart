import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';

final deliveriesProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).listDeliveries(),
);

class DeliveriesScreen extends ConsumerWidget {
  const DeliveriesScreen({super.key, this.historyOnly = false});
  final bool historyOnly;

  Future<void> _confirmDelivered(
    BuildContext context,
    WidgetRef ref,
    String id,
  ) async {
    final nameCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Recipient Confirmation'),
        content: TextField(
          controller: nameCtrl,
          decoration: const InputDecoration(
            labelText: 'Recipient / Coordinator Name',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (ok != true || nameCtrl.text.trim().isEmpty) return;
    try {
      await ref
          .read(platformRepositoryProvider)
          .updateDeliveryStatus(
            id,
            'delivered',
            recipientName: nameCtrl.text.trim(),
          );
      ref.invalidate(deliveriesProvider);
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
      title: Text(historyOnly ? 'Delivery History' : 'Assigned Deliveries'),
      actions: [
        IconButton(
          onPressed: () => ref.invalidate(deliveriesProvider),
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    body: ref
        .watch(deliveriesProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(apiMessage(e), textAlign: TextAlign.center),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => ref.invalidate(deliveriesProvider),
                  child: const Text('Retry'),
                ),
              ],
            ),
          ),
          data: (all) {
            final list = all
                .where(
                  (d) => historyOnly
                      ? d['status'] == 'delivered'
                      : d['status'] != 'delivered' &&
                            d['status'] != 'cancelled',
                )
                .toList();
            if (list.isEmpty) {
              return Center(
                child: Text(
                  historyOnly
                      ? 'No completed deliveries yet.'
                      : 'No active deliveries assigned.',
                ),
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.all(14),
              itemCount: list.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (context, i) {
                final d = list[i];
                final status = (d['status'] ?? '').toString();
                final id = d['id'].toString();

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
                                '${d['productSummary']}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                            Chip(label: Text(status.replaceAll('_', ' '))),
                          ],
                        ),
                        Text(
                          '${d['taskCode']} · ${d['totalUnits']} units',
                          style: const TextStyle(
                            color: Color(0xff64746b),
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text('Pickup: ${d['pickupLocation']}'),
                        Text('Drop: ${d['dropLocation']}'),
                        const SizedBox(height: 10),
                        if (!historyOnly)
                          Wrap(
                            spacing: 8,
                            children: [
                              if (status == 'pending_assignment' ||
                                  status == 'assigned')
                                FilledButton(
                                  onPressed: () async {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .respondDelivery(id, 'accept');
                                    ref.invalidate(deliveriesProvider);
                                  },
                                  child: const Text('Accept'),
                                ),
                              if (status == 'assigned')
                                OutlinedButton(
                                  onPressed: () async {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .respondDelivery(id, 'decline');
                                    ref.invalidate(deliveriesProvider);
                                  },
                                  child: const Text('Decline'),
                                ),
                              if (status == 'accepted')
                                FilledButton(
                                  onPressed: () async {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .updateDeliveryStatus(id, 'picked_up');
                                    ref.invalidate(deliveriesProvider);
                                  },
                                  child: const Text('Confirm Pickup'),
                                ),
                              if (status == 'picked_up')
                                FilledButton(
                                  onPressed: () async {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .updateDeliveryStatus(id, 'in_transit');
                                    ref.invalidate(deliveriesProvider);
                                  },
                                  child: const Text('Start Transit'),
                                ),
                              if (status == 'in_transit')
                                FilledButton(
                                  onPressed: () =>
                                      _confirmDelivered(context, ref, id),
                                  child: const Text('Mark Delivered'),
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
