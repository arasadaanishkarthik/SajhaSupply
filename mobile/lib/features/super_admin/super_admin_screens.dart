import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/validators.dart';
import '../../core/widgets.dart';
import '../admin/admin_more_screen.dart';

final superAdminAnalyticsProvider =
    FutureProvider.autoDispose<Map<String, dynamic>>((ref) {
      return ref.read(platformRepositoryProvider).fetchSuperAdminAnalytics();
    });

final superAdminAdminsProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
      return ref.read(platformRepositoryProvider).fetchSuperAdminAdmins();
    });

final superAdminSecurityProvider =
    FutureProvider.autoDispose<Map<String, dynamic>>((ref) {
      return ref.read(platformRepositoryProvider).fetchSuperAdminSecurity();
    });

class SuperAdminOverviewScreen extends ConsumerWidget {
  const SuperAdminOverviewScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final analyticsAsync = ref.watch(superAdminAnalyticsProvider);
    final securityAsync = ref.watch(superAdminSecurityProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Super Admin',
        subtitle: 'Platform Governance & Security',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () {
              ref.invalidate(superAdminAnalyticsProvider);
              ref.invalidate(superAdminSecurityProvider);
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(superAdminAnalyticsProvider);
          ref.invalidate(superAdminSecurityProvider);
        },
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            analyticsAsync.when(
              loading: () => const LoadingSkeleton(height: 150),
              error: (e, _) => ErrorView(
                message: apiMessage(e),
                onRetry: () => ref.invalidate(superAdminAnalyticsProvider),
              ),
              data: (data) => GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: AppSpacing.md,
                mainAxisSpacing: AppSpacing.md,
                childAspectRatio: 1.5,
                children: [
                  StatTile(
                    title: 'Total Users',
                    value: '${data['totalUsers'] ?? 0}',
                    icon: Icons.people_outline,
                  ),
                  StatTile(
                    title: 'Total Products',
                    value: '${data['totalProducts'] ?? 0}',
                    icon: Icons.inventory_2_outlined,
                    color: AppColors.grass,
                  ),
                  StatTile(
                    title: 'Total Orders',
                    value: '${data['totalOrders'] ?? 0}',
                    icon: Icons.shopping_bag_outlined,
                    color: AppColors.info,
                  ),
                  StatTile(
                    title: 'Total GMV',
                    value: '₹${data['totalGMV'] ?? 0}',
                    icon: Icons.currency_rupee_rounded,
                    color: AppColors.amber,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            securityAsync.when(
              loading: () => const LoadingSkeleton(height: 100),
              error: (e, _) => ErrorView(
                message: apiMessage(e),
                onRetry: () => ref.invalidate(superAdminSecurityProvider),
              ),
              data: (sec) => SajhaCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Security Snapshot',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: _MetricLine(
                            label: 'Suspended Users',
                            value: '${sec['suspendedUsers'] ?? 0}',
                          ),
                        ),
                        Expanded(
                          child: _MetricLine(
                            label: 'Pending Verifications',
                            value: '${sec['pendingVerifications'] ?? 0}',
                          ),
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
    );
  }
}

class _MetricLine extends StatelessWidget {
  const _MetricLine({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(value, style: Theme.of(context).textTheme.titleLarge),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}

class SuperAdminManagementScreen extends ConsumerWidget {
  const SuperAdminManagementScreen({super.key});

  Future<void> _showCreateAdminDialog(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    String role = 'admin';

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Create Admin / Moderator'),
          content: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SajhaTextField(
                  controller: nameCtrl,
                  label: 'Full Name',
                  validator: (v) =>
                      AppValidators.requiredField(v, label: 'Name'),
                ),
                const SizedBox(height: 12),
                SajhaTextField(
                  controller: emailCtrl,
                  label: 'Email',
                  keyboardType: TextInputType.emailAddress,
                  validator: AppValidators.email,
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: role,
                  decoration: const InputDecoration(labelText: 'Role'),
                  items: const [
                    DropdownMenuItem(value: 'admin', child: Text('Admin')),
                    DropdownMenuItem(
                      value: 'moderator',
                      child: Text('Moderator'),
                    ),
                  ],
                  onChanged: (v) => setDialogState(() => role = v ?? 'admin'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                if (formKey.currentState?.validate() == true) {
                  Navigator.pop(ctx, true);
                }
              },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );

    if (ok == true) {
      try {
        await ref
            .read(platformRepositoryProvider)
            .createSuperAdminAccount(
              name: nameCtrl.text.trim(),
              email: emailCtrl.text.trim(),
              role: role,
            );
        ref.invalidate(superAdminAdminsProvider);
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    nameCtrl.dispose();
    emailCtrl.dispose();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(superAdminAdminsProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Admin Management',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(superAdminAdminsProvider),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showCreateAdminDialog(context, ref),
        icon: const Icon(Icons.person_add_outlined),
        label: const Text('Add Admin'),
      ),
      body: async.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(superAdminAdminsProvider),
        ),
        data: (admins) {
          if (admins.isEmpty) {
            return const EmptyView(
              icon: Icons.admin_panel_settings_outlined,
              title: 'No admin accounts found',
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(superAdminAdminsProvider),
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.lg,
                AppSpacing.lg,
                88,
              ),
              itemCount: admins.length,
              separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (context, i) {
                final a = admins[i];
                final id = (a['id'] ?? a['_id'] ?? '').toString();
                final suspended = a['isSuspended'] == true;
                return SajhaCard(
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              (a['name'] ?? 'Admin').toString(),
                              style: Theme.of(context).textTheme.titleSmall,
                            ),
                            Text(
                              '${a['email']} • ${a['canonicalRole'] ?? a['role']}',
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      SajhaButton(
                        label: suspended ? 'Reactivate' : 'Suspend',
                        fullWidth: false,
                        variant: suspended
                            ? SajhaButtonVariant.outline
                            : SajhaButtonVariant.destructive,
                        onPressed: () async {
                          try {
                            await ref
                                .read(platformRepositoryProvider)
                                .updateSuperAdminStatus(
                                  id,
                                  suspended ? 'active' : 'suspended',
                                );
                            ref.invalidate(superAdminAdminsProvider);
                          } catch (e) {
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(apiMessage(e))),
                              );
                            }
                          }
                        },
                      ),
                    ],
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}

class SuperAdminPermissionsScreen extends ConsumerWidget {
  const SuperAdminPermissionsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(superAdminAdminsProvider);
    const availablePerms = [
      'users:manage',
      'users:verify',
      'users:suspend',
      'product:moderate',
      'dispute:resolve',
      'support:manage',
      'audit:view',
      'villages:manage',
    ];

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Role Permissions',
        subtitle: 'Custom & revoked overrides',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(superAdminAdminsProvider),
          ),
        ],
      ),
      body: async.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(superAdminAdminsProvider),
        ),
        data: (admins) {
          if (admins.isEmpty) {
            return const EmptyView(
              icon: Icons.key_outlined,
              title: 'No admin accounts to configure',
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(AppSpacing.lg),
            itemCount: admins.length,
            separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.md),
            itemBuilder: (context, i) {
              final a = admins[i];
              final id = (a['id'] ?? a['_id'] ?? '').toString();
              final custom = Set<String>.from(
                (a['customPermissions'] as List? ?? const []).map(
                  (e) => e.toString(),
                ),
              );
              return SajhaCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${a['name']} (${a['canonicalRole'] ?? a['role']})',
                      style: Theme.of(context).textTheme.titleSmall,
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        for (final p in availablePerms)
                          FilterChip(
                            label: Text(p),
                            selected: custom.contains(p),
                            onSelected: (selected) async {
                              final updated = Set<String>.from(custom);
                              if (selected) {
                                updated.add(p);
                              } else {
                                updated.remove(p);
                              }
                              try {
                                await ref
                                    .read(platformRepositoryProvider)
                                    .updateSuperAdminPermissions(
                                      id,
                                      customPermissions: updated.toList(),
                                    );
                                ref.invalidate(superAdminAdminsProvider);
                              } catch (e) {
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text(apiMessage(e))),
                                  );
                                }
                              }
                            },
                          ),
                      ],
                    ),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}

class SuperAdminAnalyticsScreen extends ConsumerWidget {
  const SuperAdminAnalyticsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(superAdminAnalyticsProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Platform Analytics',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(superAdminAnalyticsProvider),
          ),
        ],
      ),
      body: async.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(superAdminAnalyticsProvider),
        ),
        data: (data) => ListView(
          padding: const EdgeInsets.all(AppSpacing.lg),
          children: [
            SajhaBarChart(
              title: 'Marketplace Volume Overview',
              items: [
                (
                  label: 'Users',
                  value: (data['totalUsers'] as num?)?.toDouble() ?? 0,
                ),
                (
                  label: 'Products',
                  value: (data['totalProducts'] as num?)?.toDouble() ?? 0,
                ),
                (
                  label: 'Orders',
                  value: (data['totalOrders'] as num?)?.toDouble() ?? 0,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class SuperAdminMoreScreen extends StatelessWidget {
  const SuperAdminMoreScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const SajhaAppBar(
        title: 'Super Admin More',
        subtitle: 'Governance & Account',
      ),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          ProfileSectionCard(
            title: 'ADMINISTRATION',
            children: [
              ProfileMenuTile(
                icon: Icons.category_outlined,
                title: 'Product Categories',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => const AdminCategoriesScreen(),
                  ),
                ),
              ),
              const Divider(height: 1),
              ProfileMenuTile(
                icon: Icons.admin_panel_settings_outlined,
                title: 'Standard Admin Operations',
                onTap: () => context.push('/admin'),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xl),
          ProfileSectionCard(
            title: 'ACCOUNT',
            children: [
              ProfileMenuTile(
                icon: Icons.person_outline,
                title: 'Profile & Language',
                onTap: () => context.push('/profile'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
