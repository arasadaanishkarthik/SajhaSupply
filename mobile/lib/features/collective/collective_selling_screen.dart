import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../auth/auth_repository.dart';

class CollectiveSellingScreen extends ConsumerStatefulWidget {
  const CollectiveSellingScreen({super.key});

  @override
  ConsumerState<CollectiveSellingScreen> createState() =>
      _CollectiveSellingScreenState();
}

class _CollectiveSellingScreenState
    extends ConsumerState<CollectiveSellingScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _items = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ref.read(dioProvider).get('/collective-requests');
      final raw = (res.data['data'] as List?) ?? const [];
      if (!mounted) return;
      setState(() {
        _items = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = apiMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _contribute(String requestId, String unit) async {
    final qtyCtrl = TextEditingController(text: '30');
    final priceCtrl = TextEditingController(text: '35');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Contribute Stock'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: qtyCtrl,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: 'Quantity ($unit)'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: priceCtrl,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: 'Price per $unit (₹)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit Offer')),
        ],
      ),
    );
    if (ok == true) {
      try {
        await ref.read(dioProvider).post(
          '/collective-requests/$requestId/contributions',
          data: {
            'offeredQuantity': int.tryParse(qtyCtrl.text.trim()) ?? 1,
            'pricePerUnit': double.tryParse(priceCtrl.text.trim()) ?? 0,
          },
        );
        await _load();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Contribution submitted!')),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    qtyCtrl.dispose();
    priceCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    final isProducer = user?.effectiveRole == 'supplier' || user?.effectiveRole == 'producer';

    return Scaffold(
      appBar: AppBar(title: const Text('Collective Selling')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        OutlinedButton(onPressed: _load, child: const Text('Retry')),
                      ],
                    ),
                  ),
                )
              : _items.isEmpty
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'No open collective requirements right now.',
                          style: TextStyle(color: AppColors.muted),
                        ),
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _items.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 12),
                        itemBuilder: (_, i) {
                          final item = _items[i];
                          final id = '${item['id'] ?? item['_id'] ?? ''}';
                          final requiredQty = (item['requiredQuantity'] as num?)?.toInt() ?? 1;
                          final confirmedQty = (item['confirmedQuantity'] as num?)?.toInt() ?? 0;
                          final unit = '${item['unit'] ?? 'kg'}';
                          final pct = (confirmedQty / requiredQty).clamp(0.0, 1.0);
                          final status = '${item['status'] ?? 'open'}';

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
                                          '${item['productName'] ?? 'Requirement'}',
                                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                                        ),
                                      ),
                                      StatusBadge(status: status),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    '$confirmedQty / $requiredQty $unit confirmed · Target ₹${item['preferredPrice'] ?? 0}/$unit',
                                    style: const TextStyle(color: AppColors.muted, fontSize: 13),
                                  ),
                                  const SizedBox(height: 8),
                                  LinearProgressIndicator(
                                    value: pct,
                                    backgroundColor: AppColors.border,
                                    color: AppColors.grass,
                                    minHeight: 7,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  if (isProducer && (status == 'open' || status == 'partially_committed')) ...[
                                    const SizedBox(height: 10),
                                    SizedBox(
                                      width: double.infinity,
                                      child: FilledButton(
                                        onPressed: () => _contribute(id, unit),
                                        child: const Text('Contribute Stock'),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}

