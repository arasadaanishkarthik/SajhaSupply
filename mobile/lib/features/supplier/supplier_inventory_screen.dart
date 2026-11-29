import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';

final supplierProductsProvider = FutureProvider<List<Product>>(
  (ref) => ref.read(platformRepositoryProvider).fetchProducts(mine: true),
);

class SupplierInventoryScreen extends ConsumerStatefulWidget {
  const SupplierInventoryScreen({super.key});

  @override
  ConsumerState<SupplierInventoryScreen> createState() =>
      _SupplierInventoryScreenState();
}

class _SupplierInventoryScreenState
    extends ConsumerState<SupplierInventoryScreen> {
  Future<void> _showProductForm({Product? existing}) async {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final catCtrl = TextEditingController(
      text: existing?.category ?? 'Grains & Pulses',
    );
    final unitCtrl = TextEditingController(text: existing?.unit ?? 'kg');
    final descCtrl = TextEditingController(text: existing?.description ?? '');
    final priceCtrl = TextEditingController(
      text: existing != null ? '${existing.price.toInt()}' : '120',
    );
    final wholesaleCtrl = TextEditingController(
      text: existing != null ? '${existing.wholesalePrice.toInt()}' : '98',
    );
    final moqCtrl = TextEditingController(
      text: existing != null ? '${existing.moq}' : '10',
    );
    final stockCtrl = TextEditingController(
      text: existing != null ? '${existing.stock}' : '250',
    );
    final lowStockCtrl = TextEditingController(
      text: existing != null ? '${existing.lowStockThreshold}' : '15',
    );

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(existing == null ? 'Add Catalog Product' : 'Edit Product'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Product Name'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: catCtrl,
                decoration: const InputDecoration(labelText: 'Category'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: unitCtrl,
                decoration: const InputDecoration(
                  labelText: 'Unit (e.g. kg, litre, pack)',
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: descCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Description'),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: priceCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Retail ₹'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: wholesaleCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Bulk ₹'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: moqCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'MOQ'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: stockCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Stock'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              TextField(
                controller: lowStockCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Low Stock Alert Threshold',
                ),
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
            child: Text(AppLocalizations.of(context)!.save),
          ),
        ],
      ),
    );

    if (ok == true) {
      try {
        final payload = {
          'name': nameCtrl.text.trim(),
          'category': catCtrl.text.trim(),
          'unit': unitCtrl.text.trim().isNotEmpty
              ? unitCtrl.text.trim()
              : 'unit',
          'description': descCtrl.text.trim(),
          'price': double.tryParse(priceCtrl.text.trim()) ?? 100,
          'wholesalePrice': double.tryParse(wholesaleCtrl.text.trim()) ?? 90,
          'moq': int.tryParse(moqCtrl.text.trim()) ?? 1,
          'stock': int.tryParse(stockCtrl.text.trim()) ?? 0,
          'lowStockThreshold': int.tryParse(lowStockCtrl.text.trim()) ?? 10,
        };
        if (existing == null) {
          await ref.read(platformRepositoryProvider).createProduct(payload);
        } else {
          await ref
              .read(platformRepositoryProvider)
              .updateProduct(existing.id, payload);
        }
        ref.invalidate(supplierProductsProvider);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                existing == null ? 'Product added!' : 'Product updated!',
              ),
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

    nameCtrl.dispose();
    catCtrl.dispose();
    unitCtrl.dispose();
    descCtrl.dispose();
    priceCtrl.dispose();
    wholesaleCtrl.dispose();
    moqCtrl.dispose();
    stockCtrl.dispose();
    lowStockCtrl.dispose();
  }

  Future<void> _uploadImage(String productId) async {
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 85,
      );
      if (picked == null) return;
      await ref
          .read(platformRepositoryProvider)
          .uploadProductImage(productId, picked.path);
      ref.invalidate(supplierProductsProvider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Product image uploaded!')),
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
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.navInventory)),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showProductForm(),
        icon: const Icon(Icons.add_rounded),
        label: const Text('Add Product'),
      ),
      body: ref
          .watch(supplierProductsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(supplierProductsProvider),
            ),
            data: (products) {
              if (products.isEmpty) {
                return EmptyView(
                  icon: Icons.inventory_2_outlined,
                  title: 'No inventory items yet.',
                  action: FilledButton.icon(
                    onPressed: () => _showProductForm(),
                    icon: const Icon(Icons.add_rounded),
                    label: const Text('Add First Product'),
                  ),
                );
              }
              final lowCount = products.where((p) => p.isLowStock).length;

              return RefreshIndicator(
                onRefresh: () async => ref.invalidate(supplierProductsProvider),
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 88),
                  itemCount: products.length + 1,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    if (idx == 0) {
                      return Row(
                        children: [
                          Expanded(
                            child: StatTile(
                              title: 'Total SKUs',
                              value: '${products.length}',
                              icon: Icons.inventory_2_outlined,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: StatTile(
                              title: 'Low Stock Alerts',
                              value: '$lowCount',
                              icon: Icons.warning_amber_rounded,
                              color: lowCount > 0
                                  ? SajhaColors.amber
                                  : SajhaColors.forest,
                            ),
                          ),
                        ],
                      );
                    }
                    final p = products[idx - 1];
                    final img = resolveMediaUrl(p.image);
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(10),
                                  child: img.isNotEmpty
                                      ? Image.network(
                                          img,
                                          width: 56,
                                          height: 56,
                                          fit: BoxFit.cover,
                                          errorBuilder: (_, __, ___) =>
                                              _thumb(),
                                        )
                                      : _thumb(),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        p.name,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w800,
                                          fontSize: 15,
                                        ),
                                      ),
                                      Text(
                                        '${p.category} · Bulk ₹${p.wholesalePrice.toStringAsFixed(0)} / Retail ₹${p.price.toStringAsFixed(0)}',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: SajhaColors.muted,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Row(
                                        children: [
                                          StatusBadge(
                                            status: p.stock <= 0
                                                ? 'rejected'
                                                : (p.isLowStock
                                                      ? 'pending'
                                                      : 'verified'),
                                            label: 'Stock ${p.stock} ${p.unit}',
                                          ),
                                          const SizedBox(width: 6),
                                          Text(
                                            'MOQ ${p.moq}',
                                            style: const TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              children: [
                                OutlinedButton.icon(
                                  onPressed: () =>
                                      _showProductForm(existing: p),
                                  icon: const Icon(
                                    Icons.edit_outlined,
                                    size: 16,
                                  ),
                                  label: Text(l10n.edit),
                                ),
                                OutlinedButton.icon(
                                  onPressed: () => _uploadImage(p.id),
                                  icon: const Icon(
                                    Icons.add_photo_alternate_outlined,
                                    size: 16,
                                  ),
                                  label: const Text('Photo'),
                                ),
                                TextButton.icon(
                                  onPressed: () async {
                                    final ok = await showConfirmDialog(
                                      context,
                                      title: l10n.delete,
                                      message: 'Delete ${p.name} from catalog?',
                                    );
                                    if (ok == true) {
                                      await ref
                                          .read(platformRepositoryProvider)
                                          .deleteProduct(p.id);
                                      ref.invalidate(supplierProductsProvider);
                                    }
                                  },
                                  style: TextButton.styleFrom(
                                    foregroundColor: SajhaColors.danger,
                                  ),
                                  icon: const Icon(
                                    Icons.delete_outline,
                                    size: 16,
                                  ),
                                  label: Text(l10n.delete),
                                ),
                              ],
                            ),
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

  Widget _thumb() => Container(
    width: 56,
    height: 56,
    color: SajhaColors.softMint,
    child: const Icon(Icons.inventory_2_outlined, color: SajhaColors.forest),
  );
}
