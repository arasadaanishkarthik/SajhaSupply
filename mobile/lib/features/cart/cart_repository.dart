import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/models.dart';

final cartRepositoryProvider = Provider(
  (ref) => CartRepository(ref.read(dioProvider)),
);
final cartProvider = FutureProvider(
  (ref) => ref.read(cartRepositoryProvider).get(),
);

class CartRepository {
  CartRepository(this.dio);
  final Dio dio;
  Future<List<CartItem>> get() async {
    final response = await dio.get('/cart');
    return (response.data['data']['items'] as List)
        .map((e) => CartItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<void> add(String id, [int quantity = 1]) async {
    await dio.post(
      '/cart/items',
      data: {'productId': id, 'quantity': quantity},
    );
  }

  Future<void> update(String itemId, int quantity) async {
    await dio.patch('/cart/items/$itemId', data: {'quantity': quantity});
  }

  Future<void> remove(String itemId) async {
    await dio.delete('/cart/items/$itemId');
  }
}
