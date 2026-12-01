import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/platform_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';

final favouritesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) {
      return ref.read(platformRepositoryProvider).fetchFavourites();
    });

class FavouritesScreen extends ConsumerWidget {
  const FavouritesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(favouritesProvider);

    return Scaffold(
      appBar: SajhaAppBar(
        title: 'Saved Favourites',
        actions: [
          IconButton(
            tooltip: 'Refresh',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => ref.invalidate(favouritesProvider),
          ),
        ],
      ),
      body: async.when(
        loading: () => const LoadingSkeletonList(),
        error: (e, _) => ErrorView(
          message: apiMessage(e),
          onRetry: () => ref.invalidate(favouritesProvider),
        ),
        data: (items) {
          if (items.isEmpty) {
            return const EmptyView(
              icon: Icons.favorite_border_rounded,
              title: 'No saved favourites',
              subtitle: 'Tap the heart icon on any product to save it here.',
            );
          }

          return RefreshIndicator(
            onRefresh: () async => ref.invalidate(favouritesProvider),
            child: ListView.separated(
              padding: const EdgeInsets.all(AppSpacing.lg),
              itemCount: items.length,
              separatorBuilder: (_, __) => const SizedBox(height: AppSpacing.md),
              itemBuilder: (context, i) {
                final fav = items[i];
                final targetType = (fav['targetType'] ?? 'product').toString();
                final targetId = (fav['targetId'] ?? '').toString();
                final target = fav['target'] is Map
                    ? Map<String, dynamic>.from(fav['target'] as Map)
                    : <String, dynamic>{};
                final title = (target['name'] ??
                        fav['targetName'] ??
                        '$targetType #$targetId')
                    .toString();

                return SajhaCard(
                  onTap: targetType == 'product' && targetId.isNotEmpty
                      ? () => context.push('/products/$targetId')
                      : null,
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.softLime,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(
                          Icons.favorite_rounded,
                          color: AppColors.forest,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              title,
                              style: Theme.of(context).textTheme.titleSmall,
                            ),
                            Text(
                              targetType.toUpperCase(),
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'Remove favourite',
                        icon: const Icon(
                          Icons.delete_outline,
                          color: AppColors.danger,
                        ),
                        onPressed: () async {
                          try {
                            await ref
                                .read(platformRepositoryProvider)
                                .removeFavourite(targetType, targetId);
                            ref.invalidate(favouritesProvider);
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
