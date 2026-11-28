import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';

final notificationsProvider = FutureProvider<Map<String, dynamic>>(
  (ref) => ref.read(platformRepositoryProvider).listNotifications(),
);

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Text('Notifications'),
      actions: [
        TextButton(
          onPressed: () async {
            await ref
                .read(platformRepositoryProvider)
                .markAllNotificationsRead();
            ref.invalidate(notificationsProvider);
          },
          child: const Text('Mark all read'),
        ),
      ],
    ),
    body: ref
        .watch(notificationsProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(child: Text(apiMessage(e))),
          data: (data) {
            final items = (data['items'] as List?) ?? [];
            if (items.isEmpty) {
              return const Center(child: Text('No notifications yet.'));
            }
            return ListView.separated(
              padding: const EdgeInsets.all(14),
              itemCount: items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, i) {
                final n = Map<String, dynamic>.from(items[i]);
                final isRead = n['isRead'] == true;
                return Card(
                  color: isRead ? Colors.white : const Color(0xffe8f2ea),
                  elevation: 0,
                  child: ListTile(
                    title: Text(
                      '${n['title']}',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                    subtitle: Text('${n['message']}'),
                    trailing: isRead
                        ? null
                        : const Icon(
                            Icons.circle,
                            size: 10,
                            color: Color(0xff174c38),
                          ),
                    onTap: () async {
                      await ref
                          .read(platformRepositoryProvider)
                          .markNotificationRead(n['id'].toString());
                      ref.invalidate(notificationsProvider);
                    },
                  ),
                );
              },
            );
          },
        ),
  );
}
