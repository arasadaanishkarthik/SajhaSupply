import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import 'deliveries_screen.dart';

class DeliveryHomeScreen extends ConsumerWidget {
  const DeliveryHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statsAsync = ref.watch(deliveryStatsProvider);
    final deliveriesAsync = ref.watch(deliveriesProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Delivery Hub',
        subtitle: 'SajhaSupply • Connect. Trade. Grow.',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () {
              ref.invalidate(deliveryStatsProvider);
              ref.invalidate(deliveriesProvider);
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(deliveryStatsProvider);
          ref.invalidate(deliveriesProvider);
        },
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            statsAsync.when(
              loading: () => const LoadingSkeleton(height: 110),
              error: (e, _) => ErrorView(
                message: apiMessage(e),
                onRetry: () => ref.invalidate(deliveryStatsProvider),
              ),
              data: (stats) => GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: AppSpacing.md,
                mainAxisSpacing: AppSpacing.md,
                childAspectRatio: 1.5,
                children: [
                  StatTile(
                    title: 'Pending Tasks',
                    value: '${stats['pending'] ?? 0}',
                    icon: Icons.pending_actions_rounded,
                    color: AppColors.amber,
                  ),
                  StatTile(
                    title: 'In Transit',
                    value: '${stats['inTransit'] ?? stats['active'] ?? 0}',
                    icon: Icons.local_shipping_rounded,
                    color: AppColors.info,
                  ),
                  StatTile(
                    title: 'Delivered',
                    value: '${stats['delivered'] ?? 0}',
                    icon: Icons.check_circle_outline_rounded,
                    color: AppColors.forest,
                  ),
                  StatTile(
                    title: 'Total Assigned',
                    value: '${stats['total'] ?? 0}',
                    icon: Icons.assignment_turned_in_outlined,
                    color: AppColors.grass,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            Text(
              'Active & Pending Assignments',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: AppSpacing.md),
            deliveriesAsync.when(
              loading: () => const LoadingSkeleton(height: 120),
              error: (e, _) => ErrorView(
                message: apiMessage(e),
                onRetry: () => ref.invalidate(deliveriesProvider),
              ),
              data: (items) {
                final active = items
                    .where((d) => d['status'] != 'delivered')
                    .toList();
                if (active.isEmpty) {
                  return const EmptyView(
                    icon: Icons.local_shipping_outlined,
                    title: 'No active deliveries',
                    subtitle: 'New assigned deliveries will appear here.',
                  );
                }
                return Column(
                  children: [
                    for (final d in active.take(5))
                      Padding(
                        padding: const EdgeInsets.only(bottom: AppSpacing.md),
                        child: _DeliveryActionCard(delivery: d),
                      ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _DeliveryActionCard extends ConsumerWidget {
  const _DeliveryActionCard({required this.delivery});
  final Map<String, dynamic> delivery;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final id = (delivery['_id'] ?? delivery['id'] ?? '').toString();
    final status = (delivery['status'] ?? 'assigned').toString();
    final code = (delivery['taskCode'] ?? id).toString();
    final address = (delivery['deliveryAddress'] ??
            delivery['dropoffVillage'] ??
            'Destination pending')
        .toString();

    return SajhaCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Task $code',
                  style: Theme.of(context).textTheme.titleSmall,
                ),
              ),
              StatusBadge(status: status),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            address,
            style: Theme.of(context).textTheme.bodySmall,
          ),
          if (status == 'assigned' || status == 'pending') ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: SajhaButton(
                    label: 'Decline',
                    variant: SajhaButtonVariant.outline,
                    onPressed: () async {
                      try {
                        await ref
                            .read(platformRepositoryProvider)
                            .respondToDelivery(id, 'decline');
                        ref.invalidate(deliveriesProvider);
                        ref.invalidate(deliveryStatsProvider);
                      } catch (e) {
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(apiMessage(e))),
                          );
                        }
                      }
                    },
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: SajhaButton(
                    label: 'Accept',
                    onPressed: () async {
                      try {
                        await ref
                            .read(platformRepositoryProvider)
                            .respondToDelivery(id, 'accept');
                        ref.invalidate(deliveriesProvider);
                        ref.invalidate(deliveryStatsProvider);
                      } catch (e) {
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(apiMessage(e))),
                          );
                        }
                      }
                    },
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class DeliveryRoutesScreen extends ConsumerWidget {
  const DeliveryRoutesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final deliveriesAsync = ref.watch(deliveriesProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Delivery Routes',
        subtitle: 'Grouped by destination village & hub',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(deliveriesProvider),
          ),
        ],
      ),
      body: deliveriesAsync.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(deliveriesProvider),
        ),
        data: (items) {
          final active = items
              .where((d) => d['status'] != 'delivered')
              .toList();
          if (active.isEmpty) {
            return const EmptyView(
              icon: Icons.route_outlined,
              title: 'No active route stops',
              subtitle: 'Accepted delivery stops will be organized here.',
            );
          }

          final grouped = <String, List<Map<String, dynamic>>>{};
          for (final d in active) {
            final hub = (d['village'] ??
                    d['dropoffVillage'] ??
                    d['deliveryAddress'] ??
                    'General Route')
                .toString();
            grouped.putIfAbsent(hub, () => []).add(d);
          }

          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(deliveriesProvider),
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                for (final entry in grouped.entries) ...[
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          size: 18,
                          color: AppColors.forest,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            entry.key,
                            style: Theme.of(context).textTheme.titleSmall,
                          ),
                        ),
                        Text(
                          '${entry.value.length} stop(s)',
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ],
                    ),
                  ),
                  for (final stop in entry.value)
                    Padding(
                      padding: const EdgeInsets.only(bottom: AppSpacing.md),
                      child: SajhaCard(
                        child: Row(
                          children: [
                            const Icon(
                              Icons.local_shipping_outlined,
                              color: AppColors.grass,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Task ${stop['taskCode'] ?? stop['_id']}',
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleSmall,
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    (stop['deliveryAddress'] ?? 'Collection Hub')
                                        .toString(),
                                    style:
                                        Theme.of(context).textTheme.bodySmall,
                                  ),
                                ],
                              ),
                            ),
                            StatusBadge(
                              status: (stop['status'] ?? 'assigned').toString(),
                            ),
                          ],
                        ),
                      ),
                    ),
                  const SizedBox(height: 8),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}
