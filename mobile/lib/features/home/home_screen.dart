import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';
import '../auth/auth_repository.dart';
import '../cart/cart_repository.dart';
import '../groups/group_orders_screen.dart';
import '../notifications/notifications_screen.dart';
import '../orders/orders_screen.dart';
import '../products/product_repository.dart';
import '../shells/role_shells.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final user = ref.watch(currentUserProvider);
    final ordersAsync = ref.watch(ordersProvider);
    final groupsAsync = ref.watch(groupOrdersProvider);
    final cartAsync = ref.watch(cartProvider);
    final notifsAsync = ref.watch(notificationsProvider);

    final orders = ordersAsync.valueOrNull ?? const [];
    final groups = groupsAsync.valueOrNull ?? const [];
    final activePools = groups
        .where(
          (g) =>
              g['status'] == 'open' ||
              g['status'] == 'target_achieved' ||
              g['status'] == 'in_transit',
        )
        .length;
    final totalSaved = orders.fold<double>(
      0,
      (sum, o) => sum + ((o['totalSavings'] as num?)?.toDouble() ?? 0),
    );
    final unreadNotifs = (notifsAsync.valueOrNull ?? const [])
        .where((n) => n['isRead'] != true)
        .length;

    return Scaffold(
      appBar: AppBar(
        title: const Text.rich(
          TextSpan(
            children: [
              TextSpan(
                text: 'Sajha',
                style: TextStyle(fontWeight: FontWeight.w800),
              ),
              TextSpan(
                text: 'Supply',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  color: SajhaColors.forest,
                ),
              ),
            ],
          ),
        ),
        actions: [
          const LanguagePickerButton(),
          Stack(
            alignment: Alignment.center,
            children: [
              IconButton(
                icon: const Icon(Icons.notifications_outlined),
                onPressed: () => context.push('/notifications'),
              ),
              if (unreadNotifs > 0)
                Positioned(
                  right: 8,
                  top: 8,
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: SajhaColors.danger,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
            ],
          ),
          IconButton(
            icon: const Icon(Icons.shopping_cart_outlined),
            onPressed: () => context.push('/cart'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(ordersProvider);
          ref.invalidate(groupOrdersProvider);
          ref.invalidate(productsProvider);
          ref.invalidate(cartProvider);
          ref.invalidate(notificationsProvider);
        },
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const EmailVerificationBanner(),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [SajhaColors.forest, SajhaColors.moss],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    user != null ? 'Namaste, ${user.name}' : l10n.appTitle,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 20,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${user?.displaySubtitle ?? 'Village Hub'} · Collective wholesale procurement',
                    style: const TextStyle(color: Colors.white70, fontSize: 13),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      FilledButton.tonalIcon(
                        onPressed: () => context.push('/products'),
                        style: FilledButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: SajhaColors.forest,
                        ),
                        icon: const Icon(Icons.storefront_rounded, size: 18),
                        label: Text(l10n.navCatalog),
                      ),
                      const SizedBox(width: 10),
                      OutlinedButton.icon(
                        onPressed: () => context.push('/groups'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white54),
                        ),
                        icon: const Icon(Icons.groups_rounded, size: 18),
                        label: Text(l10n.navGroups),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 1.45,
              children: [
                StatTile(
                  title: l10n.navOrders,
                  value: '${orders.length}',
                  icon: Icons.receipt_long_rounded,
                ),
                StatTile(
                  title: l10n.navGroups,
                  value: '$activePools',
                  icon: Icons.groups_rounded,
                  color: SajhaColors.info,
                ),
                StatTile(
                  title: l10n.wholesaleSavings,
                  value: '₹${totalSaved.toStringAsFixed(0)}',
                  icon: Icons.savings_rounded,
                  color: SajhaColors.amber,
                ),
                StatTile(
                  title: l10n.navCart,
                  value: '${cartAsync.valueOrNull?.items.length ?? 0}',
                  icon: Icons.shopping_basket_rounded,
                  color: SajhaColors.sage,
                ),
              ],
            ),
            const SizedBox(height: 18),
            Text(
              l10n.navOrders,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            if (orders.isEmpty)
              Card(
                child: ListTile(
                  leading: const Icon(
                    Icons.local_mall_outlined,
                    color: SajhaColors.forest,
                  ),
                  title: Text(l10n.noData),
                  subtitle: Text(l10n.shopkeeperRoleDesc),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/products'),
                ),
              )
            else
              ...orders.take(3).map((o) {
                final items = (o['items'] as List? ?? const []);
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(
                      '₹${((o['totalAmount'] as num?)?.toDouble() ?? 0).toStringAsFixed(0)} · ${items.length} items',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      '${o['deliveryAddress'] ?? ''} · Saved ₹${((o['totalSavings'] as num?)?.toDouble() ?? 0).toStringAsFixed(0)}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    trailing: StatusBadge(
                      status: '${o['status'] ?? 'pending'}',
                    ),
                    onTap: () => context.push('/orders'),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }
}
