import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';

final deliveriesProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchDeliveries(),
);

final deliveryStatsProvider = FutureProvider<Map<String, dynamic>>(
  (ref) => ref.read(platformRepositoryProvider).fetchDeliveryStats(),
);

class DeliveriesScreen extends ConsumerStatefulWidget {
  const DeliveriesScreen({super.key, this.historyOnly = false});
  final bool historyOnly;

  @override
  ConsumerState<DeliveriesScreen> createState() => _DeliveriesScreenState();
}

class _DeliveriesScreenState extends ConsumerState<DeliveriesScreen> {
  Future<void> _submitPodDialog(String id) async {
    final proofCtrl = TextEditingController();
    String? pickedPath;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Submit Proof of Delivery'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: proofCtrl,
                decoration: const InputDecoration(
                  labelText: 'Recipient / Coordinator Name & Notes',
                ),
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: () async {
                  final img = await ImagePicker().pickImage(
                    source: ImageSource.gallery,
                    imageQuality: 85,
                  );
                  if (img != null) {
                    setLocal(() => pickedPath = img.path);
                  }
                },
                icon: const Icon(Icons.camera_alt_outlined),
                label: Text(
                  pickedPath != null
                      ? 'Photo Attached ✓'
                      : 'Attach POD Photo (Optional)',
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
              child: Text(AppLocalizations.of(context)!.confirm),
            ),
          ],
        ),
      ),
    );

    if (ok == true) {
      try {
        await ref
            .read(platformRepositoryProvider)
            .submitDeliveryPod(
              deliveryId: id,
              filePath: pickedPath,
              proofNote: proofCtrl.text.trim(),
            );
        ref.invalidate(deliveriesProvider);
        ref.invalidate(deliveryStatsProvider);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Delivery completed with POD!')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    proofCtrl.dispose();
  }

  Future<void> _advanceStatus(String id, String nextStatus) async {
    try {
      await ref
          .read(platformRepositoryProvider)
          .updateDeliveryStatus(id, nextStatus);
      ref.invalidate(deliveriesProvider);
      ref.invalidate(deliveryStatsProvider);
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
    final statsAsync = ref.watch(deliveryStatsProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.historyOnly ? l10n.navHistory : l10n.navDeliveries),
      ),
      body: ref
          .watch(deliveriesProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(deliveriesProvider),
            ),
            data: (all) {
              final items = all.where((d) {
                final delivered = d['status'] == 'delivered';
                return widget.historyOnly ? delivered : !delivered;
              }).toList();

              if (items.isEmpty) {
                return EmptyView(
                  icon: Icons.local_shipping_outlined,
                  title: widget.historyOnly
                      ? 'No completed deliveries yet.'
                      : 'No active dispatches assigned.',
                );
              }

              final stats = statsAsync.valueOrNull ?? const {};

              return RefreshIndicator(
                onRefresh: () async {
                  ref.invalidate(deliveriesProvider);
                  ref.invalidate(deliveryStatsProvider);
                },
                child: ListView.separated(
                  padding: const EdgeInsets.all(14),
                  itemCount: items.length + (widget.historyOnly ? 0 : 1),
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    if (!widget.historyOnly && idx == 0) {
                      return Row(
                        children: [
                          Expanded(
                            child: StatTile(
                              title: 'Active Trips',
                              value: '${items.length}',
                              icon: Icons.local_shipping_rounded,
                              color: SajhaColors.info,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: StatTile(
                              title: 'Completed',
                              value: '${stats['delivered'] ?? 0}',
                              icon: Icons.check_circle_outline,
                            ),
                          ),
                        ],
                      );
                    }
                    final d = items[widget.historyOnly ? idx : idx - 1];
                    final status = (d['status'] ?? 'assigned').toString();
                    final id = (d['_id'] ?? '').toString();
                    final podUrl = resolveMediaUrl(
                      (d['podImageUrl'] ?? '').toString(),
                    );

                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '${d['hubName'] ?? d['deliveryAddress'] ?? 'Village Hub'}',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 15,
                                    ),
                                  ),
                                ),
                                StatusBadge(status: status),
                              ],
                            ),
                            const SizedBox(height: 6),
                            if (d['notes'] != null &&
                                d['notes'].toString().isNotEmpty)
                              Text(
                                '${d['notes']}',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: SajhaColors.muted,
                                ),
                              ),
                            if (d['proofNote'] != null &&
                                d['proofNote'].toString().isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text(
                                  'POD: ${d['proofNote']}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    color: SajhaColors.forest,
                                  ),
                                ),
                              ),
                            if (podUrl.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 8),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(10),
                                  child: Image.network(
                                    podUrl,
                                    height: 120,
                                    width: double.infinity,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) =>
                                        const SizedBox.shrink(),
                                  ),
                                ),
                              ),
                            if (!widget.historyOnly) ...[
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                children: [
                                  if (status == 'assigned')
                                    FilledButton.tonal(
                                      onPressed: () =>
                                          _advanceStatus(id, 'picked_up'),
                                      child: const Text('Mark Picked Up'),
                                    ),
                                  if (status == 'picked_up')
                                    FilledButton.tonal(
                                      onPressed: () =>
                                          _advanceStatus(id, 'in_transit'),
                                      child: const Text('Start Transit'),
                                    ),
                                  if (status == 'in_transit' ||
                                      status == 'picked_up')
                                    FilledButton.icon(
                                      onPressed: () => _submitPodDialog(id),
                                      icon: const Icon(
                                        Icons.verified_outlined,
                                        size: 16,
                                      ),
                                      label: const Text('Deliver & POD'),
                                    ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
              );
            },
          ),
    );
  }
}
