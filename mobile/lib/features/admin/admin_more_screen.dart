import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/validators.dart';
import '../../core/widgets.dart';
import '../moderator/moderator_reports_screen.dart';
import '../support/support_tickets_screen.dart';

final adminCategoriesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
      return ref.read(platformRepositoryProvider).fetchAdminCategories();
    });

class AdminMoreScreen extends StatelessWidget {
  const AdminMoreScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const SajhaAppBar(
        title: 'Admin Workspace',
        subtitle: 'Categories, moderation & account',
      ),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        children: [
          ProfileSectionCard(
            title: 'PLATFORM GOVERNANCE',
            children: [
              ProfileMenuTile(
                icon: Icons.category_outlined,
                title: 'Product Categories',
                subtitle: 'Create, toggle & manage categories',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => const AdminCategoriesScreen(),
                  ),
                ),
              ),
              const Divider(height: 1),
              ProfileMenuTile(
                icon: Icons.flag_outlined,
                title: 'Moderation Reports',
                subtitle: 'Review flagged listings & escalated cases',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => const ModeratorReportsScreen(),
                  ),
                ),
              ),
              const Divider(height: 1),
              ProfileMenuTile(
                icon: Icons.support_agent_outlined,
                title: 'Support Tickets',
                subtitle: 'Respond to & resolve user tickets',
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) =>
                        const SupportTicketsScreen(moderatorMode: true),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xl),
          ProfileSectionCard(
            title: 'ACCOUNT & PREFERENCES',
            children: [
              ProfileMenuTile(
                icon: Icons.notifications_outlined,
                title: 'Notifications',
                subtitle: 'System & escalation alerts',
                onTap: () => context.push('/notifications'),
              ),
              const Divider(height: 1),
              ProfileMenuTile(
                icon: Icons.person_outline,
                title: 'Profile & Language',
                subtitle: 'Edit profile, switch language, or sign out',
                onTap: () => context.push('/profile'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class AdminCategoriesScreen extends ConsumerWidget {
  const AdminCategoriesScreen({super.key});

  Future<void> _showCreateDialog(BuildContext context, WidgetRef ref) async {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Category'),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SajhaTextField(
                controller: nameCtrl,
                label: 'Category Name',
                validator: (v) =>
                    AppValidators.requiredField(v, label: 'Category Name'),
              ),
              const SizedBox(height: 12),
              SajhaTextField(
                controller: descCtrl,
                label: 'Description',
                maxLines: 2,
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
    );
    if (ok == true) {
      try {
        await ref
            .read(platformRepositoryProvider)
            .createAdminCategory(
              name: nameCtrl.text.trim(),
              description: descCtrl.text.trim(),
            );
        ref.invalidate(adminCategoriesProvider);
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(apiMessage(e))));
        }
      }
    }
    nameCtrl.dispose();
    descCtrl.dispose();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(adminCategoriesProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Product Categories',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(adminCategoriesProvider),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showCreateDialog(context, ref),
        icon: const Icon(Icons.add),
        label: const Text('Add Category'),
      ),
      body: async.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(adminCategoriesProvider),
        ),
        data: (categories) {
          if (categories.isEmpty) {
            return const EmptyView(
              icon: Icons.category_outlined,
              title: 'No categories found',
              subtitle: 'Add a marketplace category to organize products.',
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(adminCategoriesProvider),
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.lg,
                AppSpacing.lg,
                88,
              ),
              itemCount: categories.length,
              separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (context, i) {
                final c = categories[i];
                final id = (c['_id'] ?? c['id'] ?? '').toString();
                final isActive = c['isActive'] != false;
                return SajhaCard(
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              (c['name'] ?? 'Category').toString(),
                              style: Theme.of(context).textTheme.titleSmall,
                            ),
                            if ((c['description'] ?? '').toString().isNotEmpty)
                              Text(
                                c['description'].toString(),
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                          ],
                        ),
                      ),
                      Switch(
                        value: isActive,
                        onChanged: (v) async {
                          try {
                            await ref
                                .read(platformRepositoryProvider)
                                .toggleAdminCategory(id, v);
                            ref.invalidate(adminCategoriesProvider);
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
