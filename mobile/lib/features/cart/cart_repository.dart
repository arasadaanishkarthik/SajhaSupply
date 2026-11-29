import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/models.dart';
import '../../core/platform_repository.dart';

final cartRepositoryProvider = Provider(
  (ref) => CartRepository(ref.read(platformRepositoryProvider)),
);

final cartProvider = FutureProvider<CartSummary>(
  (ref) => ref.read(cartRepositoryProvider).get(),
);

class CartRepository {
  CartRepository(this.platformRepo);
  final PlatformRepository platformRepo;

  Future<CartSummary> get() => platformRepo.fetchCart();

  Future<void> add(String id, [int quantity = 1]) =>
      platformRepo.addToCart(id, quantity);

  Future<void> update(String itemId, int quantity) =>
      platformRepo.updateCartQty(itemId, quantity);

  Future<void> remove(String itemId) => platformRepo.removeCartItem(itemId);

  Future<void> clear() => platformRepo.clearCart();
}
