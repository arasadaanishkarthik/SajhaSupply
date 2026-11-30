import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';

final adminStatsProvider = FutureProvider<Map<String, dynamic>>(
  (ref) => ref.read(platformRepositoryProvider).fetchAdminStats(),
);
final adminReportsProvider = FutureProvider<Map<String, dynamic>>(
  (ref) => ref.read(platformRepositoryProvider).fetchAdminReports(),
);
final adminUsersProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchAdminUsers(),
);
final adminProductsProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchAdminProducts(),
);
final adminDisputesProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchDisputes(),
);
final adminHubsProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchVillageHubs(),
);
final adminAuditLogsProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchAdminAuditLogs(),
);

enum AdminSection { overview, users, moderation, reports }

class AdminMonitorScreen extends ConsumerStatefulWidget {
  const AdminMonitorScreen({super.key, this.section = AdminSection.overview});
  final AdminSection section;

  @override
  ConsumerState<AdminMonitorScreen> createState() => _AdminMonitorScreenState();
}

class _AdminMonitorScreenState extends ConsumerState<AdminMonitorScreen> {
  String _roleFilter = 'all';
  String _userSearch = '';

  Future<void> _addVillageHub() async {
    final nameCtrl = TextEditingController();
    final districtCtrl = TextEditingController();
    final stateCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Village Collection Hub'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Village / Hub Name',
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: districtCtrl,
              decoration: const InputDecoration(labelText: 'District'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: stateCtrl,
              decoration: const InputDecoration(labelText: 'State'),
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
            child: Text(AppLocalizations.of(context)!.save),
          ),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await ref.read(platformRepositoryProvider).createVillageHub({
        'name': nameCtrl.text.trim(),
        'district': districtCtrl.text.trim(),
        'state': stateCtrl.text.trim(),
      });
      ref.invalidate(adminHubsProvider);
    }
    nameCtrl.dispose();
    districtCtrl.dispose();
    stateCtrl.dispose();
  }

  Future<void> _resolveDisputeDialog(String id) async {
    String status = 'resolved';
    final noteCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Resolve Order Dispute'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: status,
                items: const [
                  DropdownMenuItem(value: 'resolved', child: Text('Resolved')),
                  DropdownMenuItem(
                    value: 'dismissed',
                    child: Text('Dismissed'),
                  ),
                ],
                onChanged: (v) {
                  if (v != null) setLocal(() => status = v);
                },
              ),
              const SizedBox(height: 8),
              TextField(
                controller: noteCtrl,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Resolution Note'),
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
              child: Text(AppLocalizations.of(context)!.confirm),
            ),
          ],
        ),
      ),
    );
    if (ok == true) {
      await ref
          .read(platformRepositoryProvider)
          .resolveDispute(
            id,
            status: status,
            resolutionNote: noteCtrl.text.trim(),
          );
      ref.invalidate(adminDisputesProvider);
    }
    noteCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;

    return switch (widget.section) {
      AdminSection.overview => _buildOverview(l10n),
      AdminSection.users => _buildUsers(l10n),
      AdminSection.moderation => _buildModeration(l10n),
      AdminSection.reports => _buildReports(l10n),
    };
  }

  Widget _buildOverview(AppLocalizations l10n) {
    return Scaffold(
      appBar: AppBar(title: Text('SajhaSupply ${l10n.roleAdmin}')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _addVillageHub,
        icon: const Icon(Icons.add_location_alt_outlined),
        label: const Text('Add Hub'),
      ),
      body: ref
          .watch(adminStatsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(adminStatsProvider),
            ),
            data: (s) {
              final users = Map<String, dynamic>.from(s['users'] ?? const {});
              final orders = Map<String, dynamic>.from(s['orders'] ?? const {});
              final groups = Map<String, dynamic>.from(s['groups'] ?? const {});
              final disputesAsync = ref.watch(adminDisputesProvider);
              final hubsAsync = ref.watch(adminHubsProvider);

              return RefreshIndicator(
                onRefresh: () async {
                  ref.invalidate(adminStatsProvider);
                  ref.invalidate(adminDisputesProvider);
                  ref.invalidate(adminHubsProvider);
                },
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
                  children: [
                    GridView.count(
                      crossAxisCount: 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                      childAspectRatio: 1.5,
                      children: [
                        StatTile(
                          title: l10n.navUsers,
                          value: '${users['total'] ?? 0}',
                          icon: Icons.people_outline,
                        ),
                        StatTile(
                          title: 'Total GMV',
                          value: '₹${orders['totalVolume'] ?? 0}',
                          icon: Icons.currency_rupee_rounded,
                          color: SajhaColors.amber,
                        ),
                        StatTile(
                          title: l10n.navOrders,
                          value: '${orders['total'] ?? 0}',
                          icon: Icons.receipt_long_outlined,
                          color: SajhaColors.info,
                        ),
                        StatTile(
                          title: l10n.navGroups,
                          value: '${groups['total'] ?? 0}',
                          icon: Icons.groups_outlined,
                          color: SajhaColors.sage,
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    const Text(
                      'Active Disputes & Support',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 8),
                    disputesAsync.when(
                      loading: () => const LinearProgressIndicator(),
                      error: (e, _) => Text(apiMessage(e)),
                      data: (list) => list.isEmpty
                          ? const Card(
                              child: ListTile(title: Text('No open disputes.')),
                            )
                          : Column(
                              children: list.map((d) {
                                final isOpen = d['status'] == 'open';
                                return Card(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  child: ListTile(
                                    title: Text(
                                      '${d['subject'] ?? d['reason'] ?? ''}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    subtitle: Text('${d['description'] ?? ''}'),
                                    trailing: isOpen
                                        ? FilledButton.tonal(
                                            onPressed: () =>
                                                _resolveDisputeDialog(
                                                  d['_id'].toString(),
                                                ),
                                            child: const Text('Resolve'),
                                          )
                                        : StatusBadge(status: '${d['status']}'),
                                  ),
                                );
                              }).toList(),
                            ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Village Collection Hubs',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 8),
                    hubsAsync.when(
                      loading: () => const LinearProgressIndicator(),
                      error: (e, _) => Text(apiMessage(e)),
                      data: (hubs) => hubs.isEmpty
                          ? const Card(
                              child: ListTile(
                                title: Text('No village hubs configured.'),
                              ),
                            )
                          : Column(
                              children: hubs
                                  .map(
                                    (h) => Card(
                                      margin: const EdgeInsets.only(bottom: 8),
                                      child: ListTile(
                                        leading: const Icon(
                                          Icons.location_city_rounded,
                                          color: SajhaColors.forest,
                                        ),
                                        title: Text(
                                          '${h['name']}',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        subtitle: Text(
                                          '${h['district'] ?? ''} ${h['state'] ?? ''}',
                                        ),
                                        trailing: StatusBadge(
                                          status: h['isActive'] != false
                                              ? 'active'
                                              : 'disabled',
                                        ),
                                      ),
                                    ),
                                  )
                                  .toList(),
                            ),
                    ),
                  ],
                ),
              );
            },
          ),
    );
  }

  Widget _buildUsers(AppLocalizations l10n) {
    return Scaffold(
      appBar: AppBar(title: Text(l10n.navUsers)),
      body: ref
          .watch(adminUsersProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(adminUsersProvider),
            ),
            data: (users) {
              final filtered = users.where((u) {
                if (_roleFilter != 'all' && u['role'] != _roleFilter) {
                  return false;
                }
                final q = _userSearch.trim().toLowerCase();
                if (q.isNotEmpty) {
                  return '${u['name']} ${u['email']} ${u['username']} ${u['village']}'
                      .toLowerCase()
                      .contains(q);
                }
                return true;
              }).toList();

              return RefreshIndicator(
                onRefresh: () async => ref.invalidate(adminUsersProvider),
                child: Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),
                      child: TextField(
                        onChanged: (v) => setState(() => _userSearch = v),
                        decoration: InputDecoration(
                          hintText: l10n.search,
                          prefixIcon: const Icon(Icons.search_rounded),
                          isDense: true,
                        ),
                      ),
                    ),
                    SizedBox(
                      height: 48,
                      child: ListView(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        scrollDirection: Axis.horizontal,
                        children: ['all', 'shopkeeper', 'supplier', 'delivery']
                            .map(
                              (r) => Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: ChoiceChip(
                                  label: Text(
                                    r == 'all' ? l10n.all : r.toUpperCase(),
                                  ),
                                  selected: _roleFilter == r,
                                  onSelected: (_) =>
                                      setState(() => _roleFilter = r),
                                ),
                              ),
                            )
                            .toList(),
                      ),
                    ),
                    Expanded(
                      child: filtered.isEmpty
                          ? EmptyView(
                              icon: Icons.people_outline,
                              title: l10n.noData,
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.all(14),
                              itemCount: filtered.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (context, i) {
                                final u = filtered[i];
                                final id = u['_id'].toString();
                                final suspended = u['isSuspended'] == true;
                                final pending =
                                    u['accountStatus'] == 'pending' ||
                                    ((u['role'] == 'supplier' ||
                                            u['role'] == 'delivery') &&
                                        u['isVerified'] != true);

                                return Card(
                                  child: Padding(
                                    padding: const EdgeInsets.all(12),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                '${u['name']} (${u['role'] ?? 'unassigned'})',
                                                style: const TextStyle(
                                                  fontWeight: FontWeight.w800,
                                                ),
                                              ),
                                            ),
                                            StatusBadge(
                                              status: suspended
                                                  ? 'suspended'
                                                  : (u['accountStatus'] ??
                                                            'active')
                                                        .toString(),
                                            ),
                                          ],
                                        ),
                                        Text(
                                          '${u['email']} · ${u['village'] ?? ''}',
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: SajhaColors.muted,
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        Wrap(
                                          spacing: 8,
                                          children: [
                                            if (pending)
                                              FilledButton.tonal(
                                                onPressed: () async {
                                                  await ref
                                                      .read(
                                                        platformRepositoryProvider,
                                                      )
                                                      .verifyUser(id, true);
                                                  ref.invalidate(
                                                    adminUsersProvider,
                                                  );
                                                },
                                                child: const Text('Approve'),
                                              ),
                                            if (pending)
                                              OutlinedButton(
                                                onPressed: () async {
                                                  await ref
                                                      .read(
                                                        platformRepositoryProvider,
                                                      )
                                                      .verifyUser(id, false);
                                                  ref.invalidate(
                                                    adminUsersProvider,
                                                  );
                                                },
                                                child: const Text('Reject'),
                                              ),
                                            if (u['role'] != 'admin')
                                              TextButton(
                                                onPressed: () async {
                                                  await ref
                                                      .read(
                                                        platformRepositoryProvider,
                                                      )
                                                      .suspendUser(
                                                        id,
                                                        !suspended,
                                                      );
                                                  ref.invalidate(
                                                    adminUsersProvider,
                                                  );
                                                },
                                                child: Text(
                                                  suspended
                                                      ? 'Reactivate'
                                                      : 'Suspend',
                                                  style: TextStyle(
                                                    color: suspended
                                                        ? SajhaColors.forest
                                                        : SajhaColors.danger,
                                                  ),
                                                ),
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

  Widget _buildModeration(AppLocalizations l10n) {
    return Scaffold(
      appBar: AppBar(title: Text(l10n.navOperations)),
      body: ref
          .watch(adminProductsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(adminProductsProvider),
            ),
            data: (products) => products.isEmpty
                ? EmptyView(
                    icon: Icons.inventory_2_outlined,
                    title: l10n.noData,
                  )
                : RefreshIndicator(
                    onRefresh: () async =>
                        ref.invalidate(adminProductsProvider),
                    child: ListView.separated(
                      padding: const EdgeInsets.all(14),
                      itemCount: products.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (context, i) {
                        final p = products[i];
                        final active = p['isActive'] != false;
                        return Card(
                          child: ListTile(
                            title: Text(
                              '${p['name']}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            subtitle: Text(
                              '${p['category']} · Stock ${p['stock']} · Bulk ₹${p['wholesalePrice']}',
                            ),
                            trailing: Switch(
                              value: active,
                              onChanged: (next) async {
                                await ref
                                    .read(platformRepositoryProvider)
                                    .moderateProduct(
                                      p['_id'].toString(),
                                      isActive: next,
                                    );
                                ref.invalidate(adminProductsProvider);
                              },
                            ),
                          ),
                        );
                      },
                    ),
                  ),
          ),
    );
  }

  Widget _buildReports(AppLocalizations l10n) {
    return Scaffold(
      appBar: AppBar(title: Text(l10n.navReports)),
      body: ref
          .watch(adminReportsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(adminReportsProvider),
            ),
            data: (report) {
              final logsAsync = ref.watch(adminAuditLogsProvider);
              final topCats =
                  (report['categoryBreakdown'] as List? ?? const []);

              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  const Text(
                    'Category Demand Breakdown',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                  ),
                  const SizedBox(height: 8),
                  if (topCats.isEmpty)
                    const Card(
                      child: ListTile(title: Text('No sales metrics yet.')),
                    )
                  else
                    ...topCats.map(
                      (c) => Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text(
                            '${c['category'] ?? 'General'}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          trailing: Text(
                            '${c['count'] ?? 0} products · ${c['stock'] ?? 0} units',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              color: SajhaColors.forest,
                            ),
                          ),
                        ),
                      ),
                    ),
                  const SizedBox(height: 16),
                  const Text(
                    'Security & Admin Audit Logs',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                  ),
                  const SizedBox(height: 8),
                  logsAsync.when(
                    loading: () => const LinearProgressIndicator(),
                    error: (e, _) => Text(apiMessage(e)),
                    data: (logs) => logs.isEmpty
                        ? const Card(
                            child: ListTile(
                              title: Text('No audit entries yet.'),
                            ),
                          )
                        : Column(
                            children: logs
                                .take(20)
                                .map(
                                  (log) => Card(
                                    margin: const EdgeInsets.only(bottom: 6),
                                    child: ListTile(
                                      dense: true,
                                      title: Text(
                                        '${log['action']}',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      subtitle: Text(
                                        '${log['actorRole'] ?? ''} · ${log['targetType'] ?? ''}',
                                      ),
                                    ),
                                  ),
                                )
                                .toList(),
                          ),
                  ),
                ],
              );
            },
          ),
    );
  }
}
