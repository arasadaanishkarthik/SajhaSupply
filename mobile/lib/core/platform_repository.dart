import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';

final platformRepositoryProvider = Provider(
  (ref) => PlatformRepository(ref.read(dioProvider)),
);

class PlatformRepository {
  PlatformRepository(this.dio);
  final Dio dio;

  Future<List<Map<String, dynamic>>> listGroupOrders({String? status}) async {
    final response = await dio.get(
      '/group-orders',
      queryParameters: {
        if (status != null && status != 'all') 'status': status,
      },
    );
    return List<Map<String, dynamic>>.from(
      (response.data['data'] as List).map((e) => Map<String, dynamic>.from(e)),
    );
  }

  Future<void> createGroupOrder({
    required String productId,
    required String title,
    required int targetQty,
    required int initialQty,
    required DateTime deadline,
    String deliveryMode = 'collection_point',
  }) async {
    await dio.post(
      '/group-orders',
      data: {
        'productId': productId,
        'title': title,
        'targetQty': targetQty,
        'initialQty': initialQty,
        'deadline': deadline.toIso8601String(),
        'deliveryMode': deliveryMode,
      },
    );
  }

  Future<void> joinGroupOrder(String id, int quantity) async {
    await dio.post('/group-orders/$id/join', data: {'quantity': quantity});
  }

  Future<void> withdrawGroupOrder(String id) async {
    await dio.post('/group-orders/$id/withdraw');
  }

  Future<void> supplierGroupAction(String id, String action) async {
    await dio.post(
      '/group-orders/$id/supplier-action',
      data: {'action': action},
    );
  }

  Future<Map<String, dynamic>> checkoutCart({
    String deliveryMode = 'individual',
  }) async {
    final response = await dio.post(
      '/orders/checkout',
      data: {'deliveryMode': deliveryMode},
    );
    return Map<String, dynamic>.from(response.data['data']);
  }

  Future<List<Map<String, dynamic>>> listOrders() async {
    final response = await dio.get('/orders');
    return List<Map<String, dynamic>>.from(
      (response.data['data'] as List).map((e) => Map<String, dynamic>.from(e)),
    );
  }

  Future<void> cancelOrder(String id) async {
    await dio.post('/orders/$id/cancel', data: {'reason': 'Cancelled on app'});
  }

  Future<void> supplierOrderAction(String id, String status) async {
    await dio.post('/orders/$id/supplier-action', data: {'status': status});
  }

  Future<Map<String, dynamic>> getInvoice(String orderId) async {
    final response = await dio.get('/orders/$orderId/invoice');
    return Map<String, dynamic>.from(response.data['data']);
  }

  Future<List<Map<String, dynamic>>> listSupplierProducts() async {
    final response = await dio.get(
      '/products',
      queryParameters: {'mine': 'true'},
    );
    return List<Map<String, dynamic>>.from(
      (response.data['data'] as List).map((e) => Map<String, dynamic>.from(e)),
    );
  }

  Future<void> createProduct(Map<String, dynamic> payload) async {
    await dio.post('/products', data: payload);
  }

  Future<void> updateProductStock(String id, int stock) async {
    await dio.patch('/products/$id', data: {'availableStock': stock});
  }

  Future<List<Map<String, dynamic>>> listDeliveries({String? status}) async {
    final response = await dio.get(
      '/deliveries',
      queryParameters: {
        if (status != null && status != 'all') 'status': status,
      },
    );
    return List<Map<String, dynamic>>.from(
      (response.data['data'] as List).map((e) => Map<String, dynamic>.from(e)),
    );
  }

  Future<void> respondDelivery(String id, String action) async {
    await dio.post('/deliveries/$id/respond', data: {'action': action});
  }

  Future<void> updateDeliveryStatus(
    String id,
    String status, {
    String? recipientName,
  }) async {
    await dio.patch(
      '/deliveries/$id/status',
      data: {
        'status': status,
        if (recipientName != null) 'recipientName': recipientName,
      },
    );
  }

  Future<Map<String, dynamic>> listNotifications() async {
    final response = await dio.get('/notifications');
    return Map<String, dynamic>.from(response.data['data']);
  }

  Future<void> markNotificationRead(String id) async {
    await dio.patch('/notifications/$id/read');
  }

  Future<void> markAllNotificationsRead() async {
    await dio.patch('/notifications/read-all');
  }

  Future<Map<String, dynamic>> adminOverview() async {
    final response = await dio.get('/admin/overview');
    return Map<String, dynamic>.from(response.data['data']);
  }

  Future<List<Map<String, dynamic>>> adminUsers() async {
    final response = await dio.get('/admin/users');
    return List<Map<String, dynamic>>.from(
      (response.data['data'] as List).map((e) => Map<String, dynamic>.from(e)),
    );
  }

  Future<void> adminVerifyUser(String id, String verificationStatus) async {
    await dio.patch(
      '/admin/users/$id/verify',
      data: {'verificationStatus': verificationStatus},
    );
  }

  Future<void> adminSuspendUser(String id, bool isSuspended) async {
    await dio.patch(
      '/admin/users/$id/suspend',
      data: {'isSuspended': isSuspended},
    );
  }
}
