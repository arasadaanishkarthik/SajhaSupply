import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import '../../l10n/app_localizations.dart';

final notificationsProvider = FutureProvider<List<Map<String, dynamic>>>(
  (ref) => ref.read(platformRepositoryProvider).fetchNotifications(),
);

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.notifications),
        actions: [
          TextButton(
            onPressed: () async {
              await ref
                  .read(platformRepositoryProvider)
                  .markAllNotificationsRead();
              ref.invalidate(notificationsProvider);
            },
            child: Text(l10n.markAllRead),
          ),
        ],
      ),
      body: ref
          .watch(notificationsProvider)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => ErrorView(
              message: apiMessage(e),
              onRetry: () => ref.invalidate(notificationsProvider),
            ),
            data: (items) {
              if (items.isEmpty) {
                return EmptyView(
                  icon: Icons.notifications_none_rounded,
                  title: l10n.noData,
                );
              }
              return RefreshIndicator(
                onRefresh: () async => ref.invalidate(notificationsProvider),
                child: ListView.separated(
                  padding: const EdgeInsets.all(14),
                  itemCount: items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, i) {
                    final n = items[i];
                    final isRead = n['isRead'] == true;
                    return Card(
                      color: isRead ? Colors.white : SajhaColors.softMint,
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: isRead
                              ? SajhaColors.surface
                              : SajhaColors.forest,
                          child: Icon(
                            Icons.notifications_active_outlined,
                            color: isRead ? SajhaColors.muted : Colors.white,
                            size: 18,
                          ),
                        ),
                        title: Text(
                          '${n['title'] ?? 'Update'}',
                          style: TextStyle(
                            fontWeight: isRead
                                ? FontWeight.w600
                                : FontWeight.w800,
                          ),
                        ),
                        subtitle: Text('${n['message'] ?? ''}'),
                        trailing: isRead
                            ? null
                            : const Icon(
                                Icons.circle,
                                size: 10,
                                color: SajhaColors.forest,
                              ),
                        onTap: () async {
                          if (!isRead && n['_id'] != null) {
                            await ref
                                .read(platformRepositoryProvider)
                                .markNotificationRead(n['_id'].toString());
                            ref.invalidate(notificationsProvider);
                          }
                        },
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
