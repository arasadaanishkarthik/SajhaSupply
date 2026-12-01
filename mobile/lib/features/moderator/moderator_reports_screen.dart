import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';

final moderationReportsProvider = FutureProvider.autoDispose
    .family<List<Map<String, dynamic>>, String>((ref, filter) {
      return ref
          .read(platformRepositoryProvider)
          .fetchModerationReports(
            reportType: filter == 'listing' || filter == 'user' ? filter : null,
            escalated: filter == 'escalated' ? true : null,
          );
    });

class ModeratorReportsScreen extends ConsumerStatefulWidget {
  const ModeratorReportsScreen({super.key});

  @override
  ConsumerState<ModeratorReportsScreen> createState() =>
      _ModeratorReportsScreenState();
}

class _ModeratorReportsScreenState
    extends ConsumerState<ModeratorReportsScreen> {
  String _filter = 'all';

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(moderationReportsProvider(_filter));

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Moderation Reports',
        subtitle: 'Listings, users & escalated cases',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () =>
                ref.invalidate(moderationReportsProvider(_filter)),
          ),
        ],
      ),
      body: Column(
        children: [
          SizedBox(
            height: 52,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.lg,
                vertical: 8,
              ),
              children: [
                for (final opt in const [
                  ('all', 'All Reports'),
                  ('listing', 'Listings'),
                  ('user', 'Users'),
                  ('escalated', 'Escalated'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(opt.$2),
                      selected: _filter == opt.$1,
                      onSelected: (_) => setState(() => _filter = opt.$1),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: async.when(
              loading: () => const LoadingSkeletonList(),
              error: (e, _) => ErrorView(
                message: apiMessage(e),
                onRetry: () =>
                    ref.invalidate(moderationReportsProvider(_filter)),
              ),
              data: (reports) {
                if (reports.isEmpty) {
                  return const EmptyView(
                    icon: Icons.verified_user_outlined,
                    title: 'No reports in queue',
                    subtitle: 'All reported items for this filter are cleared.',
                  );
                }
                return RefreshIndicator(
                  onRefresh: () async =>
                      ref.invalidate(moderationReportsProvider(_filter)),
                  child: ListView.separated(
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    itemCount: reports.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(height: AppSpacing.md),
                    itemBuilder: (context, i) {
                      final r = reports[i];
                      final id = (r['_id'] ?? r['id'] ?? '').toString();
                      final status = (r['status'] ?? 'open').toString();
                      return SajhaCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '${(r['reportType'] ?? 'report').toString().toUpperCase()} • ${r['reason'] ?? 'Flagged item'}',
                                    style:
                                        Theme.of(context).textTheme.titleSmall,
                                  ),
                                ),
                                StatusBadge(status: status),
                              ],
                            ),
                            if ((r['description'] ?? '').toString().isNotEmpty)
                              ...[
                                const SizedBox(height: 6),
                                Text(
                                  r['description'].toString(),
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ],
                            if (status == 'open' || status == 'in_review') ...[
                              const SizedBox(height: 12),
                              Row(
                                children: [
                                  Expanded(
                                    child: SajhaButton(
                                      label: 'Dismiss',
                                      variant: SajhaButtonVariant.outline,
                                      onPressed: () async {
                                        try {
                                          await ref
                                              .read(platformRepositoryProvider)
                                              .reviewModerationReport(
                                                id,
                                                'dismissed',
                                              );
                                          ref.invalidate(
                                            moderationReportsProvider(_filter),
                                          );
                                        } catch (e) {
                                          if (context.mounted) {
                                            ScaffoldMessenger.of(
                                              context,
                                            ).showSnackBar(
                                              SnackBar(
                                                content: Text(apiMessage(e)),
                                              ),
                                            );
                                          }
                                        }
                                      },
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: SajhaButton(
                                      label: 'Escalate',
                                      variant: SajhaButtonVariant.secondary,
                                      onPressed: () async {
                                        try {
                                          await ref
                                              .read(platformRepositoryProvider)
                                              .escalateModerationReport(id);
                                          ref.invalidate(
                                            moderationReportsProvider(_filter),
                                          );
                                        } catch (e) {
                                          if (context.mounted) {
                                            ScaffoldMessenger.of(
                                              context,
                                            ).showSnackBar(
                                              SnackBar(
                                                content: Text(apiMessage(e)),
                                              ),
                                            );
                                          }
                                        }
                                      },
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: SajhaButton(
                                      label: 'Resolve',
                                      onPressed: () async {
                                        try {
                                          await ref
                                              .read(platformRepositoryProvider)
                                              .reviewModerationReport(
                                                id,
                                                'resolved',
                                              );
                                          ref.invalidate(
                                            moderationReportsProvider(_filter),
                                          );
                                        } catch (e) {
                                          if (context.mounted) {
                                            ScaffoldMessenger.of(
                                              context,
                                            ).showSnackBar(
                                              SnackBar(
                                                content: Text(apiMessage(e)),
                                              ),
                                            );
                                          }
                                        }
                                      },
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
