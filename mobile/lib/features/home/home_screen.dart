import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../app.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text(
        'SajhaSupply',
        style: TextStyle(fontWeight: FontWeight.w800),
      ),
      actions: [
        IconButton(
          onPressed: () => context.push('/notifications'),
          icon: const Icon(Icons.notifications_outlined),
        ),
        IconButton(
          onPressed: () => context.push('/cart'),
          icon: const Icon(Icons.shopping_cart_outlined),
        ),
      ],
    ),
    body: ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Container(
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            color: forest,
            borderRadius: BorderRadius.circular(20),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Collective Buying.\nSmarter Living.',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w800,
                  fontSize: 24,
                ),
              ),
              SizedBox(height: 8),
              Text(
                'Pool your village’s needs and unlock wholesale prices.',
                style: TextStyle(color: Colors.white70),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        const Text(
          'Your procurement, together',
          style: TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 18,
            color: Color(0xff17251f),
          ),
        ),
        const SizedBox(height: 12),
        _Tile(
          icon: Icons.inventory_2_outlined,
          title: 'Browse products',
          subtitle: 'Compare retail and collective prices',
          onTap: () => context.push('/products'),
        ),
        _Tile(
          icon: Icons.groups_outlined,
          title: 'Collective group orders',
          subtitle: 'Pool village demand to unlock bulk discounts',
          onTap: () => context.push('/groups'),
        ),
        _Tile(
          icon: Icons.receipt_long_outlined,
          title: 'Orders & invoices',
          subtitle: 'Track deliveries and view order invoices',
          onTap: () => context.push('/orders'),
        ),
        _Tile(
          icon: Icons.shopping_basket_outlined,
          title: 'Your cart',
          subtitle: 'Review your collective purchase',
          onTap: () => context.push('/cart'),
        ),
        _Tile(
          icon: Icons.person_outline,
          title: 'Profile',
          subtitle: 'Your account and village details',
          onTap: () => context.push('/profile'),
        ),
      ],
    ),
  );
}

class _Tile extends StatelessWidget {
  const _Tile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });
  final IconData icon;
  final String title, subtitle;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Card(
    color: Colors.white,
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 10),
    child: ListTile(
      onTap: onTap,
      leading: Icon(icon, color: forest),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
      subtitle: Text(subtitle),
      trailing: const Icon(Icons.chevron_right),
    ),
  );
}
