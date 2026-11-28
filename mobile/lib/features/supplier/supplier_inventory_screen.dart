import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';

final supplierProductsProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).listSupplierProducts(),
);

class SupplierInventoryScreen extends ConsumerWidget {
  const SupplierInventoryScreen({super.key});

  Future<void> _showCreateDialog(BuildContext context, WidgetRef ref) async {
    final nameCtrl = TextEditingController();
    final catCtrl = TextEditingController(text: 'Rice & Grains');
    final priceCtrl = TextEditingController(text: '120');
    final bulkCtrl = TextEditingController(text: '100');
    final stockCtrl = TextEditingController(text: '500');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Catalog Product'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Product name'),
              ),
              TextField(
                controller: catCtrl,
                decoration: const InputDecoration(labelText: 'Category'),
              ),
              TextField(
                controller: priceCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Retail price'),
              ),
              TextField(
                controller: bulkCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Bulk price'),
              ),
              TextField(
                controller: stockCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Stock'),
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
    );
    if (ok != true || nameCtrl.text.trim().isEmpty) return;
    try {
      await ref.read(platformRepositoryProvider).createProduct({
        'name': nameCtrl.text.trim(),
        'category': catCtrl.text.trim(),
        'price': double.tryParse(priceCtrl.text) ?? 100,
        'wholesalePrice': double.tryParse(bulkCtrl.text) ?? 85,
        'availableStock': int.tryParse(stockCtrl.text) ?? 100,
      });
      ref.invalidate(supplierProductsProvider);
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Supplier Inventory')),
    floatingActionButton: FloatingActionButton.extended(
      onPressed: () => _showCreateDialog(context, ref),
      icon: const Icon(Icons.add),
      label: const Text('Add Product'),
    ),
    body: ref
        .watch(supplierProductsProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(child: Text(apiMessage(e))),
          data: (items) {
            if (items.isEmpty) {
              return const Center(child: Text('No supplier products yet.'));
            }
            return ListView.separated(
              padding: const EdgeInsets.all(14),
              itemCount: items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, i) {
                final p = items[i];
                return Card(
                  color: Colors.white,
                  elevation: 0,
                  child: ListTile(
                    title: Text(
                      '${p['name']}',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                    subtitle: Text(
                      '${p['category']} · Stock: ${p['stock'] ?? p['availableStock']}',
                    ),
                    trailing: Text(
                      '₹${p['bulkPrice'] ?? p['wholesalePrice']}',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                );
              },
            );
          },
        ),
  );
}
