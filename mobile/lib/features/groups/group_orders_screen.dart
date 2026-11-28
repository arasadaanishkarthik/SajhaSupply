import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app.dart';
import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../products/product_repository.dart';

final groupOrdersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).listGroupOrders(),
);

class GroupOrdersScreen extends ConsumerStatefulWidget {
  const GroupOrdersScreen({super.key, this.supplierMode = false});
  final bool supplierMode;

  @override
  ConsumerState<GroupOrdersScreen> createState() => _GroupOrdersScreenState();
}

class _GroupOrdersScreenState extends ConsumerState<GroupOrdersScreen> {
  Future<void> _showJoinDialog(Map<String, dynamic> group) async {
    final qtyCtrl = TextEditingController(text: '20');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Join ${group['productName']}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Collective price: ₹${group['effectiveBulkPrice'] ?? group['bulkPrice']} '
              '(vs ₹${group['unitPrice']} retail)',
            ),
            const SizedBox(height: 10),
            TextField(
              controller: qtyCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Contribution quantity',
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
            child: const Text('Join Pool'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    final qty = int.tryParse(qtyCtrl.text.trim()) ?? 0;
    if (qty < 1) return;
    try {
      await ref
          .read(platformRepositoryProvider)
          .joinGroupOrder(group['id'].toString(), qty);
      ref.invalidate(groupOrdersProvider);
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Joined with $qty units')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  Future<void> _showCreateDialog() async {
    final products = await ref.read(productRepositoryProvider).list();
    if (!mounted || products.isEmpty) return;

    String selectedId = products.first.id;
    final titleCtrl = TextEditingController();
    final targetCtrl = TextEditingController(text: '100');
    final initialCtrl = TextEditingController(text: '20');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Create Collective Pool'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: selectedId,
                  isExpanded: true,
                  items: products
                      .map(
                        (p) => DropdownMenuItem(
                          value: p.id,
                          child: Text(p.name, overflow: TextOverflow.ellipsis),
                        ),
                      )
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setModalState(() => selectedId = v);
                  },
                  decoration: const InputDecoration(labelText: 'Product'),
                ),
                TextField(
                  controller: titleCtrl,
                  decoration: const InputDecoration(labelText: 'Pool title'),
                ),
                TextField(
                  controller: targetCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Target quantity',
                  ),
                ),
                TextField(
                  controller: initialCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Your initial contribution',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await ref
          .read(platformRepositoryProvider)
          .createGroupOrder(
            productId: selectedId,
            title: titleCtrl.text.trim(),
            targetQty: int.tryParse(targetCtrl.text.trim()) ?? 100,
            initialQty: int.tryParse(initialCtrl.text.trim()) ?? 20,
            deadline: DateTime.now().add(const Duration(days: 7)),
          );
      ref.invalidate(groupOrdersProvider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Collective pool created')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        widget.supplierMode ? 'Collective Bulk Requests' : 'Collective Groups',
      ),
      actions: [
        IconButton(
          onPressed: () => ref.invalidate(groupOrdersProvider),
          icon: const Icon(Icons.refresh),
        ),
      ],
    ),
    floatingActionButton: widget.supplierMode
        ? null
        : FloatingActionButton.extended(
            onPressed: _showCreateDialog,
            icon: const Icon(Icons.add),
            label: const Text('New Pool'),
          ),
    body: ref
        .watch(groupOrdersProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(apiMessage(e), textAlign: TextAlign.center),
                  const SizedBox(height: 12),
                  OutlinedButton(
                    onPressed: () => ref.invalidate(groupOrdersProvider),
                    child: const Text('Retry'),
                  ),
                ],
              ),
            ),
          ),
          data: (groups) {
            if (groups.isEmpty) {
              return const Center(
                child: Text('No collective group orders found.'),
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.all(14),
              itemCount: groups.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (context, i) {
                final g = groups[i];
                final current = (g['currentQty'] ?? 0) as num;
                final target = (g['targetQty'] ?? 1) as num;
                final pct = (current / (target > 0 ? target : 1)).clamp(0, 1);
                final status = (g['status'] ?? 'active').toString();
                final myQty = (g['myContribution'] ?? 0) as num;
                final open = status == 'active' || status == 'target_achieved';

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
                                '${g['productName']}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 15,
                                ),
                              ),
                            ),
                            Chip(label: Text(status.replaceAll('_', ' '))),
                          ],
                        ),
                        Text(
                          '${g['village'] ?? 'Hub'} · ${g['supplierName'] ?? ''}',
                          style: const TextStyle(
                            color: Color(0xff64746b),
                            fontSize: 12,
                          ),
                        ),
                        const SizedBox(height: 10),
                        LinearProgressIndicator(
                          value: pct.toDouble(),
                          color: forest,
                          backgroundColor: const Color(0xffe8f2ea),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '$current / $target units · ₹${g['effectiveBulkPrice'] ?? g['bulkPrice']} bulk '
                          '(Save ₹${g['savingsPerUnit'] ?? 0}/unit)',
                          style: const TextStyle(fontSize: 12),
                        ),
                        if (myQty > 0)
                          Text(
                            'Your contribution: $myQty units · Savings: ₹${g['personalSavings'] ?? 0}',
                            style: const TextStyle(
                              fontSize: 12,
                              color: forest,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        const SizedBox(height: 10),
                        if (!widget.supplierMode && open)
                          Row(
                            children: [
                              FilledButton(
                                onPressed: () => _showJoinDialog(g),
                                child: Text(
                                  myQty > 0 ? 'Add More' : 'Join Pool',
                                ),
                              ),
                              if (status == 'active' && myQty > 0) ...[
                                const SizedBox(width: 8),
                                OutlinedButton(
                                  onPressed: () async {
                                    try {
                                      await ref
                                          .read(platformRepositoryProvider)
                                          .withdrawGroupOrder(
                                            g['id'].toString(),
                                          );
                                      ref.invalidate(groupOrdersProvider);
                                    } catch (e) {
                                      if (context.mounted) {
                                        ScaffoldMessenger.of(context)
                                            .showSnackBar(
                                              SnackBar(
                                                content: Text(apiMessage(e)),
                                              ),
                                            );
                                      }
                                    }
                                  },
                                  child: const Text('Withdraw'),
                                ),
                              ],
                            ],
                          ),
                        if (widget.supplierMode && open)
                          Row(
                            children: [
                              FilledButton(
                                onPressed: () async {
                                  try {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .supplierGroupAction(
                                          g['id'].toString(),
                                          'accept',
                                        );
                                    ref.invalidate(groupOrdersProvider);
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
                                child: const Text('Accept & Lock'),
                              ),
                              const SizedBox(width: 8),
                              OutlinedButton(
                                onPressed: () async {
                                  try {
                                    await ref
                                        .read(platformRepositoryProvider)
                                        .supplierGroupAction(
                                          g['id'].toString(),
                                          'reject',
                                        );
                                    ref.invalidate(groupOrdersProvider);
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
                                child: const Text('Decline'),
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
