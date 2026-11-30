import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';

class EnquiriesScreen extends ConsumerStatefulWidget {
  const EnquiriesScreen({super.key, this.producerMode = false});

  final bool producerMode;

  @override
  ConsumerState<EnquiriesScreen> createState() => _EnquiriesScreenState();
}

class _EnquiriesScreenState extends ConsumerState<EnquiriesScreen> {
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
      final path = widget.producerMode ? '/enquiries/received' : '/enquiries/sent';
      final res = await ref.read(dioProvider).get(path);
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

  Future<void> _respond(String id, String action) async {
    try {
      await ref.read(dioProvider).patch('/enquiries/$id/respond', data: {'action': action});
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Enquiry ${action}ed')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  Future<void> _confirmOrder(String id) async {
    try {
      await ref.read(dioProvider).post('/enquiries/$id/confirm', data: {});
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Enquiry confirmed and order created!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.producerMode ? 'Incoming Enquiries' : 'My Enquiries'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _load,
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? _EnquiryEmptyState(
                  icon: Icons.mark_chat_unread_outlined,
                  title: 'Could not load enquiries',
                  subtitle: _error!,
                  action: OutlinedButton(onPressed: _load, child: const Text('Retry')),
                )
              : _items.isEmpty
                  ? _EnquiryEmptyState(
                      icon: Icons.chat_bubble_outline_rounded,
                      title: widget.producerMode ? 'No incoming enquiries yet' : 'No enquiries sent yet',
                      subtitle: widget.producerMode
                          ? 'Buyer requests for your products will appear here.'
                          : 'Send an enquiry from any product page to negotiate quantity or price.',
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
                          final productName = '${item['productName'] ?? 'Product'}';
                          final qty = item['requestedQuantity'] ?? 0;
                          final unit = '${item['unit'] ?? 'unit'}';
                          final status = '${item['status'] ?? 'pending'}';
                          final msg = '${item['message'] ?? ''}';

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
                                          productName,
                                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                                        ),
                                      ),
                                      StatusBadge(status: status),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    'Qty: $qty $unit${item['proposedPrice'] != null ? ' · Proposed: ₹${item['proposedPrice']}' : ''}',
                                    style: const TextStyle(color: AppColors.muted, fontSize: 13),
                                  ),
                                  if (msg.isNotEmpty) ...[
                                    const SizedBox(height: 6),
                                    Text(msg, style: const TextStyle(fontSize: 13)),
                                  ],
                                  if (widget.producerMode && status == 'pending') ...[
                                    const SizedBox(height: 10),
                                    Row(
                                      children: [
                                        Expanded(
                                          child: FilledButton(
                                            onPressed: () => _respond(id, 'accept'),
                                            child: const Text('Accept'),
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: OutlinedButton(
                                            onPressed: () => _respond(id, 'reject'),
                                            child: const Text('Reject'),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                  if (!widget.producerMode && (status == 'accepted' || status == 'revised')) ...[
                                    const SizedBox(height: 10),
                                    SizedBox(
                                      width: double.infinity,
                                      child: FilledButton(
                                        onPressed: () => _confirmOrder(id),
                                        child: const Text('Confirm & Create Order'),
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

class _EnquiryEmptyState extends StatelessWidget {
  const _EnquiryEmptyState({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.action,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 48, color: AppColors.moss),
            const SizedBox(height: 12),
            Text(
              title,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6),
            Text(
              subtitle,
              style: const TextStyle(color: AppColors.muted, fontSize: 13),
              textAlign: TextAlign.center,
            ),
            if (action != null) ...[
              const SizedBox(height: 14),
              action!,
            ],
          ],
        ),
      ),
    );
  }
}

