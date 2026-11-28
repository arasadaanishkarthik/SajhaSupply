import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';

final adminOverviewProvider = FutureProvider<Map<String, dynamic>>(
  (ref) => ref.read(platformRepositoryProvider).adminOverview(),
);

final adminUsersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).adminUsers(),
);

class AdminMonitorScreen extends ConsumerWidget {
  const AdminMonitorScreen({super.key, this.usersTab = false});
  final bool usersTab;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (usersTab) {
      return Scaffold(
        appBar: AppBar(title: const Text('Users & Approvals')),
        body: ref
            .watch(adminUsersProvider)
            .when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (e, _) => Center(child: Text(apiMessage(e))),
              data: (users) => ListView.separated(
                padding: const EdgeInsets.all(14),
                itemCount: users.length,
                separatorBuilder: (_, __) => const SizedBox(height: 8),
                itemBuilder: (context, i) {
                  final u = users[i];
                  final suspended = u['isSuspended'] == true;
                  return Card(
                    color: Colors.white,
                    elevation: 0,
                    child: ListTile(
                      title: Text(
                        '${u['name']} (${u['role']})',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      subtitle: Text(
                        '${u['email']} · ${u['verificationStatus']}${suspended ? ' · SUSPENDED' : ''}',
                      ),
                      trailing: IconButton(
                        icon: Icon(
                          suspended ? Icons.lock_open : Icons.block,
                          color: suspended ? Colors.green : Colors.red,
                        ),
                        onPressed: () async {
                          await ref
                              .read(platformRepositoryProvider)
                              .adminSuspendUser(u['id'].toString(), !suspended);
                          ref.invalidate(adminUsersProvider);
                        },
                      ),
                    ),
                  );
                },
              ),
            ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Platform Analytics')),
      body: ref
          .watch(adminOverviewProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => Center(child: Text(apiMessage(e))),
            data: (data) {
              final stats = Map<String, dynamic>.from(data['stats'] ?? {});
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (data['isDemoScope'] == true)
                    const Card(
                      color: Color(0xfffff8e6),
                      elevation: 0,
                      child: ListTile(
                        leading: Icon(Icons.shield_outlined),
                        title: Text('Isolated Demo Analytics Scope'),
                        subtitle: Text(
                          'Demo records are separated from production metrics.',
                        ),
                      ),
                    ),
                  _stat('Total Users', '${stats['totalUsers'] ?? 0}'),
                  _stat('Shopkeepers', '${stats['totalShopkeepers'] ?? 0}'),
                  _stat('Suppliers', '${stats['totalSuppliers'] ?? 0}'),
                  _stat(
                    'Collective Pools',
                    '${stats['totalCollectiveOrders'] ?? 0}',
                  ),
                  _stat(
                    'Procurement Value',
                    '₹${stats['totalProcurementValue'] ?? 0}',
                  ),
                  _stat(
                    'Savings Generated',
                    '₹${stats['totalSavingsGenerated'] ?? 0}',
                  ),
                ],
              );
            },
          ),
    );
  }

  Widget _stat(String label, String value) => Card(
    color: Colors.white,
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 8),
    child: ListTile(
      title: Text(label),
      trailing: Text(
        value,
        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
      ),
    ),
  );
}
