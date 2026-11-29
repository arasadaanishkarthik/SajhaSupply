import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api.dart';
import 'models.dart';

final platformRepositoryProvider = Provider(
  (ref) => PlatformRepository(ref.read(dioProvider)),
);

class PlatformRepository {
  PlatformRepository(this.dio);
  final Dio dio;

  List<Map<String, dynamic>> _listOfMaps(dynamic raw) {
    if (raw is! List) return [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Map<String, dynamic> _mapOf(dynamic raw) {
    if (raw is Map) return Map<String, dynamic>.from(raw);
    return {};
  }

  // ---------- Products & Suppliers ----------
  Future<List<Product>> fetchProducts({
    bool mine = false,
    String? search,
    String? category,
    String? sort,
    String? supplierId,
    bool inStockOnly = false,
    int limit = 100,
  }) async {
    final res = await dio.get(
      '/products',
      queryParameters: {
        if (mine) 'mine': 'true',
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
        if (category != null && category.isNotEmpty && category != 'All')
          'category': category,
        if (sort != null && sort.isNotEmpty) 'sort': sort,
        if (supplierId != null && supplierId.isNotEmpty)
          'supplierId': supplierId,
        if (inStockOnly) 'inStock': 'true',
        'limit': limit,
      },
    );
    return _listOfMaps(res.data['data']).map(Product.fromJson).toList();
  }

  Future<Product> fetchProductDetail(String id) async {
    final res = await dio.get('/products/$id');
    return Product.fromJson(_mapOf(res.data['data']));
  }

  Future<Product> createProduct(Map<String, dynamic> payload) async {
    final res = await dio.post('/products', data: payload);
    return Product.fromJson(_mapOf(res.data['data']));
  }

  Future<Product> updateProduct(String id, Map<String, dynamic> payload) async {
    final res = await dio.patch('/products/$id', data: payload);
    return Product.fromJson(_mapOf(res.data['data']));
  }

  Future<void> deleteProduct(String id) async {
    await dio.delete('/products/$id');
  }

  Future<String> uploadProductImage(String productId, String filePath) async {
    final formData = FormData.fromMap({
      'image': await MultipartFile.fromFile(filePath),
    });
    final res = await dio.post(
      '/products/$productId/image',
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return (res.data['data']?['image'] ?? '').toString();
  }

  Future<List<Map<String, dynamic>>> fetchSuppliers() async {
    final res = await dio.get('/suppliers');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchSupplierReviews(
    String supplierId,
  ) async {
    final res = await dio.get('/suppliers/$supplierId/reviews');
    return _listOfMaps(res.data['data']);
  }

  Future<void> createSupplierReview({
    required String supplierId,
    required int rating,
    String comment = '',
  }) async {
    await dio.post(
      '/suppliers/$supplierId/reviews',
      data: {'rating': rating, 'comment': comment},
    );
  }

  // ---------- Cart ----------
  Future<CartSummary> fetchCart() async {
    final res = await dio.get('/cart');
    return CartSummary.fromJson(_mapOf(res.data['data']));
  }

  Future<void> addToCart(String productId, [int quantity = 1]) async {
    await dio.post(
      '/cart/items',
      data: {'productId': productId, 'quantity': quantity},
    );
  }

  Future<void> updateCartQty(String itemId, int quantity) async {
    await dio.patch('/cart/items/$itemId', data: {'quantity': quantity});
  }

  Future<void> removeCartItem(String itemId) async {
    await dio.delete('/cart/items/$itemId');
  }

  Future<void> clearCart() async {
    await dio.delete('/cart');
  }

  // ---------- Orders & Payments & Disputes ----------
  Future<Map<String, dynamic>> placeOrder({
    required String deliveryMode,
    required String deliveryAddress,
    String paymentMethod = 'cod',
  }) async {
    final res = await dio.post(
      '/orders',
      data: {
        'deliveryMode': deliveryMode,
        'deliveryAddress': deliveryAddress,
        'paymentMethod': paymentMethod,
      },
    );
    return _mapOf(res.data);
  }

  Future<List<Map<String, dynamic>>> fetchOrders({String? status}) async {
    final res = await dio.get(
      '/orders',
      queryParameters: {
        if (status != null && status.isNotEmpty) 'status': status,
      },
    );
    return _listOfMaps(res.data['data']);
  }

  Future<Map<String, dynamic>> fetchOrderDetail(String id) async {
    final res = await dio.get('/orders/$id');
    return _mapOf(res.data['data']);
  }

  Future<void> updateOrderStatus(
    String id,
    String status, {
    List<Map<String, dynamic>>? fulfilledItems,
    String? notes,
  }) async {
    await dio.patch(
      '/orders/$id/status',
      data: {
        'status': status,
        if (fulfilledItems != null) 'fulfilledItems': fulfilledItems,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
      },
    );
  }

  Future<void> cancelOrder(String id, {String? reason}) async {
    await dio.patch(
      '/orders/$id/cancel',
      data: {if (reason != null && reason.isNotEmpty) 'reason': reason},
    );
  }

  Future<String> fetchInvoiceHtml(String orderId) async {
    final res = await dio.get(
      '/orders/$orderId/invoice',
      options: Options(responseType: ResponseType.plain),
    );
    return res.data?.toString() ?? '';
  }

  Future<List<Map<String, dynamic>>> fetchPaymentTransactions() async {
    final res = await dio.get('/payments/transactions');
    return _listOfMaps(res.data['data']);
  }

  Future<Map<String, dynamic>> createPaymentOrder(String orderId) async {
    final res = await dio.post(
      '/payments/create-order',
      data: {'orderId': orderId},
    );
    return _mapOf(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchDisputes() async {
    final res = await dio.get('/disputes');
    return _listOfMaps(res.data['data']);
  }

  Future<Map<String, dynamic>> reportDispute({
    required String orderId,
    required String reason,
    required String description,
  }) async {
    final res = await dio.post(
      '/disputes',
      data: {'orderId': orderId, 'reason': reason, 'description': description},
    );
    return _mapOf(res.data['data']);
  }

  Future<void> resolveDispute(
    String id, {
    required String status,
    String resolutionNote = '',
  }) async {
    await dio.patch(
      '/disputes/$id/resolve',
      data: {'status': status, 'resolutionNote': resolutionNote},
    );
  }

  // ---------- Group Orders ----------
  Future<List<Map<String, dynamic>>> fetchGroupOrders({
    String? status,
    String? village,
    bool mine = false,
  }) async {
    final res = await dio.get(
      '/group-orders',
      queryParameters: {
        if (status != null && status.isNotEmpty) 'status': status,
        if (village != null && village.isNotEmpty) 'village': village,
        if (mine) 'mine': 'true',
      },
    );
    return _listOfMaps(res.data['data']);
  }

  Future<void> createGroupOrder({
    required String productId,
    required int targetQuantity,
    required int initialQuantity,
    required String village,
    required int expiresInHours,
  }) async {
    await dio.post(
      '/group-orders',
      data: {
        'productId': productId,
        'targetQuantity': targetQuantity,
        'initialQuantity': initialQuantity,
        'village': village,
        'expiresInHours': expiresInHours,
      },
    );
  }

  Future<void> joinGroupOrder(String id, int quantity) async {
    await dio.post('/group-orders/$id/join', data: {'quantity': quantity});
  }

  Future<void> leaveGroupOrder(String id) async {
    await dio.delete('/group-orders/$id/leave');
  }

  Future<void> cancelGroupOrder(String id) async {
    await dio.patch('/group-orders/$id/cancel');
  }

  Future<void> confirmGroupOrder(String id) async {
    await dio.patch('/group-orders/$id/confirm');
  }

  Future<void> assignPartnerToGroup(String groupId, String partnerId) async {
    await dio.post(
      '/group-orders/$groupId/assign-partner',
      data: {'partnerId': partnerId},
    );
  }

  // ---------- Deliveries ----------
  Future<List<Map<String, dynamic>>> fetchDeliveries({String? status}) async {
    final res = await dio.get(
      '/deliveries',
      queryParameters: {
        if (status != null && status.isNotEmpty) 'status': status,
      },
    );
    return _listOfMaps(res.data['data']);
  }

  Future<Map<String, dynamic>> fetchDeliveryStats() async {
    final res = await dio.get('/deliveries/stats');
    return _mapOf(res.data['data']);
  }

  Future<void> updateDeliveryStatus(
    String id,
    String status, {
    String? notes,
  }) async {
    await dio.patch(
      '/deliveries/$id/status',
      data: {
        'status': status,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
      },
    );
  }

  Future<void> submitDeliveryPod({
    required String deliveryId,
    String? filePath,
    String proofNote = '',
  }) async {
    if (filePath != null && filePath.isNotEmpty) {
      final formData = FormData.fromMap({
        'pod': await MultipartFile.fromFile(filePath),
        'proofNote': proofNote,
      });
      await dio.post(
        '/deliveries/$deliveryId/pod',
        data: formData,
        options: Options(contentType: 'multipart/form-data'),
      );
      return;
    }
    await dio.post(
      '/deliveries/$deliveryId/pod',
      data: {'proofNote': proofNote},
    );
  }

  // ---------- Notifications ----------
  Future<List<Map<String, dynamic>>> fetchNotifications() async {
    final res = await dio.get('/notifications');
    return _listOfMaps(res.data['data']);
  }

  Future<void> markNotificationRead(String id) async {
    await dio.patch('/notifications/$id/read');
  }

  Future<void> markAllNotificationsRead() async {
    await dio.patch('/notifications/read-all');
  }

  // ---------- Admin ----------
  Future<Map<String, dynamic>> fetchAdminStats() async {
    final res = await dio.get('/admin/stats');
    return _mapOf(res.data['data']);
  }

  Future<Map<String, dynamic>> fetchAdminReports() async {
    final res = await dio.get('/admin/reports');
    return _mapOf(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchAdminUsers({
    String? role,
    String? search,
  }) async {
    final res = await dio.get(
      '/admin/users',
      queryParameters: {
        if (role != null && role.isNotEmpty && role != 'all') 'role': role,
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
      },
    );
    return _listOfMaps(res.data['data']);
  }

  Future<void> verifyUser(String id, bool approve) async {
    await dio.patch('/admin/users/$id/verify', data: {'approve': approve});
  }

  Future<void> suspendUser(String id, bool suspend) async {
    await dio.patch('/admin/users/$id/suspend', data: {'suspend': suspend});
  }

  Future<List<Map<String, dynamic>>> fetchAdminProducts() async {
    final res = await dio.get('/admin/products');
    return _listOfMaps(res.data['data']);
  }

  Future<void> moderateProduct(
    String id, {
    required bool isActive,
    String? reason,
  }) async {
    await dio.patch(
      '/admin/products/$id/moderate',
      data: {'isActive': isActive, if (reason != null) 'reason': reason},
    );
  }

  Future<List<Map<String, dynamic>>> fetchAdminGroups() async {
    final res = await dio.get('/admin/group-orders');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchAdminOrders() async {
    final res = await dio.get('/admin/orders');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchAdminAuditLogs() async {
    final res = await dio.get('/admin/audit-logs');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchVillageHubs() async {
    final res = await dio.get('/admin/villages');
    return _listOfMaps(res.data['data']);
  }

  Future<void> createVillageHub(Map<String, dynamic> payload) async {
    await dio.post('/admin/villages', data: payload);
  }

  Future<void> updateVillageHub(String id, Map<String, dynamic> payload) async {
    await dio.patch('/admin/villages/$id', data: payload);
  }

  Future<void> deleteVillageHub(String id) async {
    await dio.delete('/admin/villages/$id');
  }
}
