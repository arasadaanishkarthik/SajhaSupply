import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import '../auth/auth_repository.dart';
import '../products/product_repository.dart';

final groupOrdersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchGroupOrders(),
);

final supplierGroupOrdersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchGroupOrders(mine: true),
);

class GroupOrdersScreen extends ConsumerStatefulWidget {
  const GroupOrdersScreen({super.key, this.supplierMode = false});
  final bool supplierMode;

  @override
  ConsumerState<GroupOrdersScreen> createState() => _GroupOrdersScreenState();
}

class _GroupOrdersScreenState extends ConsumerState<GroupOrdersScreen> {
  String _statusFilter = 'all';

  Future<void> _showCreatePoolDialog() async {
    final products = await ref.read(productRepositoryProvider).list();
    if (!mounted) return;
    if (products.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No products available to pool yet.')),
      );
      return;
    }

    var selectedProduct = products.first;
    final targetCtrl = TextEditingController(
      text: '${selectedProduct.moq > 10 ? selectedProduct.moq * 2 : 50}',
    );
    final initialCtrl = TextEditingController(text: '10');
    final user = ref.read(currentUserProvider);
    final villageCtrl = TextEditingController(
      text: (user?.village.isNotEmpty ?? false) ? user!.village : 'Rampur',
    );
    int hours = 48;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: Text(AppLocalizations.of(context)!.createGroupPool),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: selectedProduct.id,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Product'),
                  items: products
                      .map(
                        (p) => DropdownMenuItem(
                          value: p.id,
                          child: Text(
                            '${p.name} (₹${p.wholesalePrice.toStringAsFixed(0)})',
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: (id) {
                    final found = products.firstWhere((e) => e.id == id);
                    setLocal(() => selectedProduct = found);
                  },
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: targetCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Target Collective Quantity',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: initialCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Your Initial Contribution',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: villageCtrl,
                  decoration: InputDecoration(
                    labelText: AppLocalizations.of(context)!.villageOrCity,
                  ),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<int>(
                  initialValue: hours,
                  decoration: const InputDecoration(labelText: 'Pool Duration'),
                  items: const [
                    DropdownMenuItem(value: 24, child: Text('24 Hours')),
                    DropdownMenuItem(value: 48, child: Text('48 Hours')),
                    DropdownMenuItem(value: 72, child: Text('72 Hours')),
                  ],
                  onChanged: (v) {
                    if (v != null) setLocal(() => hours = v);
                  },
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: Text(AppLocalizations.of(context)!.cancel),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: Text(AppLocalizations.of(context)!.createGroupPool),
            ),
          ],
        ),
      ),
    );

    if (ok == true) {
      try {
        await ref
            .read(platformRepositoryProvider)
            .createGroupOrder(
              productId: selectedProduct.id,
              targetQuantity: int.tryParse(targetCtrl.text.trim()) ?? 50,
              initialQuantity: int.tryParse(initialCtrl.text.trim()) ?? 10,
              village: villageCtrl.text.trim(),
              expiresInHours: hours,
            );
        ref.invalidate(groupOrdersProvider);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Collective group pool created!')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    targetCtrl.dispose();
    initialCtrl.dispose();
    villageCtrl.dispose();
  }

  Future<void> _showJoinDialog(Map<String, dynamic> group) async {
    final qtyCtrl = TextEditingController(text: '10');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          '${AppLocalizations.of(context)!.joinPool}: ${group['productName']}',
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Bulk ₹${group['effectiveBulkPrice'] ?? group['bulkPrice']} vs Retail ₹${group['unitPrice']}',
              style: const TextStyle(
                color: SajhaColors.forest,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: qtyCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Quantity to contribute',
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
            child: Text(AppLocalizations.of(context)!.joinPool),
          ),
        ],
      ),
    );
    if (ok == true) {
      final qty = int.tryParse(qtyCtrl.text.trim()) ?? 0;
      if (qty > 0) {
        try {
          await ref
              .read(platformRepositoryProvider)
              .joinGroupOrder(group['_id'].toString(), qty);
          ref.invalidate(groupOrdersProvider);
          ref.invalidate(supplierGroupOrdersProvider);
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Joined collective pool!')),
            );
          }
        } catch (e) {
          if (mounted) {
            ScaffoldMessenger.of(context)
                .showSnackBar(SnackBar(content: Text(apiMessage(e))));
          }
        }
      }
    }
    qtyCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    final user = ref.watch(currentUserProvider);
    final provider = widget.supplierMode
        ? supplierGroupOrdersProvider
        : groupOrdersProvider;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.supplierMode ? l10n.navBulkRequests : l10n.collectiveGroups,
        ),
      ),
      floatingActionButton: widget.supplierMode
          ? null
          : FloatingActionButton.extended(
              onPressed: _showCreatePoolDialog,
              icon: const Icon(Icons.add_rounded),
              label: Text(l10n.createGroupPool),
            ),
      body: ref
          .watch(provider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(provider),
            ),
            data: (groups) {
              final filtered = _statusFilter == 'all'
                  ? groups
                  : groups.where((g) => g['status'] == _statusFilter).toList();
              return RefreshIndicator(
                onRefresh: () async => ref.invalidate(provider),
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
                                  'open',
                                  'target_achieved',
                                  'confirmed',
                                  'delivered',
                                ]
                                .map(
                                  (s) => Padding(
                                    padding: const EdgeInsets.only(right: 8),
                                    child: ChoiceChip(
                                      label: Text(
                                        s == 'all'
                                            ? l10n.all
                                            : s
                                                  .replaceAll('_', ' ')
                                                  .toUpperCase(),
                                      ),
                                      selected: _statusFilter == s,
                                      onSelected: (_) =>
                                          setState(() => _statusFilter = s),
                                    ),
                                  ),
                                )
                                .toList(),
                      ),
                    ),
                    Expanded(
                      child: filtered.isEmpty
                          ? EmptyView(
                              icon: Icons.groups_outlined,
                              title: l10n.noData,
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.fromLTRB(14, 6, 14, 88),
                              itemCount: filtered.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 10),
                              itemBuilder: (context, i) {
                                final g = filtered[i];
                                final current =
                                    ((g['currentQty'] ?? g['currentQuantity'])
                                            as num?)
                                        ?.toInt() ??
                                    0;
                                final target =
                                    ((g['targetQty'] ?? g['targetQuantity'])
                                            as num?)
                                        ?.toInt() ??
                                    1;
                                final progress = (current / target).clamp(
                                  0.0,
                                  1.0,
                                );
                                final status = (g['status'] ?? 'open')
                                    .toString();
                                final participants =
                                    (g['participants'] as List? ?? const []);
                                final isJoined = participants.any(
                                  (p) =>
                                      p is Map &&
                                      p['shopkeeperId']?.toString() == user?.id,
                                );
                                final isCreator =
                                    g['createdBy']?.toString() == user?.id;

                                return Card(
                                  child: Padding(
                                    padding: const EdgeInsets.all(14),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                (g['productName'] ?? 'Product')
                                                    .toString(),
                                                style: const TextStyle(
                                                  fontWeight: FontWeight.w800,
                                                  fontSize: 16,
                                                ),
                                              ),
                                            ),
                                            StatusBadge(status: status),
                                          ],
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          '${g['village'] ?? ''} · ${participants.length} participants',
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: SajhaColors.muted,
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        Text(
                                          '₹${g['effectiveBulkPrice'] ?? g['bulkPrice']} bulk (Retail ₹${g['unitPrice']})',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: SajhaColors.forest,
                                          ),
                                        ),
                                        const SizedBox(height: 10),
                                        ClipRRect(
                                          borderRadius: BorderRadius.circular(
                                            999,
                                          ),
                                          child: LinearProgressIndicator(
                                            value: progress,
                                            minHeight: 8,
                                            backgroundColor:
                                                SajhaColors.softMint,
                                            color: SajhaColors.forest,
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        Row(
                                          children: [
                                            Text(
                                              '${l10n.pooledLabel}: $current / ${l10n.targetLabel}: $target',
                                              style: const TextStyle(
                                                fontSize: 12,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                            const Spacer(),
                                            Text(
                                              '${(progress * 100).round()}%',
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w800,
                                                color: SajhaColors.forest,
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 10),
                                        Wrap(
                                          spacing: 8,
                                          runSpacing: 6,
                                          children: [
                                            if (!widget.supplierMode &&
                                                (status == 'open' ||
                                                    status ==
                                                        'target_achieved'))
                                              FilledButton.tonal(
                                                onPressed: () =>
                                                    _showJoinDialog(g),
                                                child: Text(l10n.joinPool),
                                              ),
                                            if (!widget.supplierMode &&
                                                isJoined &&
                                                status == 'open')
                                              OutlinedButton(
                                                onPressed: () async {
                                                  await ref
                                                      .read(
                                                        platformRepositoryProvider,
                                                      )
                                                      .leaveGroupOrder(
                                                        g['_id'].toString(),
                                                      );
                                                  ref.invalidate(provider);
                                                },
                                                child: Text(l10n.withdrawPool),
                                              ),
                                            if (!widget.supplierMode &&
                                                isCreator &&
                                                status == 'open')
                                              OutlinedButton(
                                                onPressed: () async {
                                                  final ok =
                                                      await showConfirmDialog(
                                                        context,
                                                        title: l10n.cancelPool,
                                                        message: 'Cancel this collective pool?',
                                                      );
                                                  if (ok == true) {
                                                    await ref
                                                        .read(
                                                          platformRepositoryProvider,
                                                        )
                                                        .cancelGroupOrder(
                                                          g['_id'].toString(),
                                                        );
                                                    ref.invalidate(provider);
                                                  }
                                                },
                                                child: Text(l10n.cancelPool),
                                              ),
                                            if (widget.supplierMode &&
                                                status == 'target_achieved')
                                              FilledButton(
                                                onPressed: () async {
                                                  try {
                                                    await ref
                                                        .read(
                                                          platformRepositoryProvider,
                                                        )
                                                        .confirmGroupOrder(
                                                          g['_id'].toString(),
                                                        );
                                                    ref.invalidate(provider);
                                                    if (context.mounted) {
                                                      ScaffoldMessenger.of(
                                                        context,
                                                      ).showSnackBar(
                                                        const SnackBar(
                                                          content: Text(
                                                            'Pool confirmed & delivery dispatched!',
                                                          ),
                                                        ),
                                                      );
                                                    }
                                                  } catch (e) {
                                                    if (context.mounted) {
                                                      ScaffoldMessenger.of(
                                                        context,
                                                      ).showSnackBar(
                                                        SnackBar(
                                                          content: Text(
                                                            apiMessage(e),
                                                          ),
                                                        ),
                                                      );
                                                    }
                                                  }
                                                },
                                                child: Text(l10n.confirm),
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
    );
  }
}
