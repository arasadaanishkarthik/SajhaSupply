import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/platform_repository.dart';

final productRepositoryProvider = Provider(
  (ref) => ProductRepository(ref.read(platformRepositoryProvider)),
);

final productsProvider = FutureProvider<List<Product>>(
  (ref) => ref.read(productRepositoryProvider).list(),
);

class ProductRepository {
  ProductRepository(this.platformRepo);
  final PlatformRepository platformRepo;

  Future<List<Product>> list({
    String? search,
    String? category,
    String? sort,
    bool inStockOnly = false,
  }) {
    return platformRepo.fetchProducts(
      search: search,
      category: category,
      sort: sort,
      inStockOnly: inStockOnly,
      limit: 100,
    );
  }

  Future<Product> detail(String id) => platformRepo.fetchProductDetail(id);

  String imageUrl(Product p) => resolveMediaUrl(p.image);
}
