import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/demo_data.dart';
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
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(20),
                boxShadow: [
                  BoxShadow(
                    color: SajhaColors.forest.withValues(alpha: 0.16),
                    blurRadius: 18,
                    offset: const Offset(0, 8),
                  ),
                ],
              ),
              child: Stack(
                children: [
                  Image.asset(
                    'assets/images/hero-market.jpg',
                    height: 224,
                    width: double.infinity,
                    fit: BoxFit.cover,
                  ),
                  Container(
                    height: 224,
                    width: double.infinity,
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          Color(0xE6174C38),
                          Color(0xAD174C38),
                          Color(0x55174C38),
                        ],
                        begin: Alignment.bottomLeft,
                        end: Alignment.topRight,
                      ),
                    ),
                  ),
                  SizedBox(
                    height: 224,
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            user != null
                                ? 'Namaste, ${user.name}'
                                : l10n.appTitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w800,
                              fontSize: 20,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${user?.displaySubtitle ?? 'Village Hub'} · Collective wholesale procurement',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white70,
                              fontSize: 13,
                            ),
                          ),
                          const Spacer(),
                          Wrap(
                            spacing: 10,
                            runSpacing: 8,
                            children: [
                              if (user?.effectiveRole == 'supplier' ||
                                  user?.effectiveRole == 'producer') ...[
                                FilledButton.tonalIcon(
                                  onPressed: () => context.push('/add-product'),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppColors.softLime,
                                    foregroundColor: AppColors.forest,
                                  ),
                                  icon: const Icon(
                                    Icons.add_a_photo_rounded,
                                    size: 18,
                                  ),
                                  label: const Text('+ Add Product'),
                                ),
                              ] else ...[
                                FilledButton.tonalIcon(
                                  onPressed: () => context.push('/products'),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: Colors.white,
                                    foregroundColor: SajhaColors.forest,
                                  ),
                                  icon: const Icon(
                                    Icons.storefront_rounded,
                                    size: 18,
                                  ),
                                  label: Text(l10n.navCatalog),
                                ),
                              ],
                              OutlinedButton.icon(
                                onPressed: () => context.push('/collective-selling'),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: Colors.white,
                                  side: const BorderSide(color: Colors.white54),
                                ),
                                icon: const Icon(
                                  Icons.groups_rounded,
                                  size: 18,
                                ),
                                label: const Text('Collective'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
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
                  value: orders.isNotEmpty
                      ? '${orders.length}'
                      : '${DemoData.shopkeeperStats['totalOrders']}*',
                  icon: Icons.receipt_long_rounded,
                ),
                StatTile(
                  title: l10n.navGroups,
                  value: orders.isNotEmpty
                      ? '$activePools'
                      : '${DemoData.shopkeeperStats['activeGroups']}*',
                  icon: Icons.groups_rounded,
                  color: SajhaColors.info,
                ),
                StatTile(
                  title: l10n.wholesaleSavings,
                  value: orders.isNotEmpty
                      ? '₹${totalSaved.toStringAsFixed(0)}'
                      : '₹${DemoData.shopkeeperStats['totalSavings']}*',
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
              ...[
                Padding(
                  padding: const EdgeInsets.only(bottom: 6, top: 4),
                  child: Row(
                    children: [
                      const Icon(Icons.lightbulb_outline,
                          size: 16, color: SajhaColors.forest),
                      const SizedBox(width: 6),
                      Text(
                        'Smart Procurement Tips',
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: SajhaColors.forest,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 7, vertical: 2),
                        decoration: BoxDecoration(
                          color: SajhaColors.amber.withOpacity(0.15),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                              color: SajhaColors.amber.withOpacity(0.4)),
                        ),
                        child: const Text('Sample',
                            style: TextStyle(
                                fontSize: 10,
                                color: SajhaColors.amber,
                                fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(
                    'Recommendations based on market activity near you',
                    style: TextStyle(fontSize: 11, color: Colors.grey[600]),
                  ),
                ),
                ...DemoData.procurementTips.map(
                  (tip) => Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14)),
                    elevation: 0,
                    color: Colors.white,
                    child: ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 6),
                      leading: Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: SajhaColors.forest.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Center(
                          child: Text(tip['icon'] as String,
                              style: const TextStyle(fontSize: 22)),
                        ),
                      ),
                      title: Text(
                        tip['title'] as String,
                        style: const TextStyle(
                            fontWeight: FontWeight.w700, fontSize: 13),
                      ),
                      subtitle: Text(
                        tip['body'] as String,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontSize: 11, color: Colors.grey[600]),
                      ),
                      trailing: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            'Save',
                            style: TextStyle(
                                fontSize: 9,
                                color: Colors.grey[500]),
                          ),
                          Text(
                            '₹${tip['savings']}',
                            style: const TextStyle(
                              color: SajhaColors.forest,
                              fontWeight: FontWeight.w800,
                              fontSize: 13,
                            ),
                          ),
                        ],
                      ),
                      onTap: () =>
                          context.push(tip['actionPath'] as String),
                    ),
                  ),
                ),
              ]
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
