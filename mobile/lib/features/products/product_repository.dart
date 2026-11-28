import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/models.dart';

final productRepositoryProvider = Provider(
  (ref) => ProductRepository(ref.read(dioProvider)),
);
final productsProvider = FutureProvider(
  (ref) => ref.read(productRepositoryProvider).list(),
);

class ProductRepository {
  ProductRepository(this.dio);
  final Dio dio;
  Future<List<Product>> list() async {
    final response = await dio.get('/products');
    return (response.data['data'] as List)
        .map((e) => Product.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<Product> detail(String id) async {
    final response = await dio.get('/products/$id');
    return Product.fromJson(Map<String, dynamic>.from(response.data['data']));
  }
}
