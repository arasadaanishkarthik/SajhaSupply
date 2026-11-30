import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api.dart';
import 'demo_data.dart';
import 'models.dart';

final platformRepositoryProvider = Provider(
  (ref) => PlatformRepository(ref.read(dioProvider)),
);

/// Returns true when a DioException is a network-layer failure (no server
/// response) rather than an HTTP error response from the server.
bool _isOfflineError(DioException e) =>
    e.type == DioExceptionType.connectionError ||
    e.type == DioExceptionType.connectionTimeout ||
    e.type == DioExceptionType.receiveTimeout ||
    e.type == DioExceptionType.sendTimeout ||
    e.response == null;

class PlatformRepository {
  PlatformRepository(this.dio);
  final Dio dio;

  /// Set to true when the user is in Local Demo Mode so all reads return
  /// static demo data without touching the network.
  static bool isLocalDemo = false;
  static String localDemoRole = 'shopkeeper';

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
    if (isLocalDemo) {
      var list = DemoData.products.map(Product.fromJson).toList();
      if (mine) {
        list = list.where((p) => p.supplierId == 's2').toList();
      }
      if (supplierId != null && supplierId.isNotEmpty) {
        list = list.where((p) => p.supplierId == supplierId).toList();
      }
      if (inStockOnly) list = list.where((p) => p.stock > 0).toList();
      if (search != null && search.trim().isNotEmpty) {
        final q = search.trim().toLowerCase();
        list = list.where((p) => p.name.toLowerCase().contains(q)).toList();
      }
      if (category != null && category.isNotEmpty && category != 'All') {
        list = list.where((p) => p.category == category).toList();
      }
      if (sort == 'price_asc') {
        list.sort((a, b) => a.price.compareTo(b.price));
      } else if (sort == 'price_desc') {
        list.sort((a, b) => b.price.compareTo(a.price));
      }
      return list.take(limit).toList();
    }
    try {
      final res = await dio.get(
        '/products',
        queryParameters: {
          if (mine) 'mine': 'true',
          if (search != null && search.trim().isNotEmpty)
            'search': search.trim(),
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
    } on DioException catch (e) {
      if (_isOfflineError(e)) {
        return DemoData.products.map(Product.fromJson).toList();
      }
      rethrow;
    }
  }

  Future<Product> fetchProductDetail(String id) async {
    if (isLocalDemo) {
      final matches = DemoData.products.where(
        (product) => product['_id'] == id || product['id'] == id,
      );
      if (matches.isEmpty) throw StateError('Demo product not found: $id');
      return Product.fromJson(matches.first);
    }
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
    if (isLocalDemo) return DemoData.suppliers;
    final res = await dio.get('/suppliers');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchSupplierReviews(
    String supplierId,
  ) async {
    if (isLocalDemo) return DemoData.supplierReviews;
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
    if (isLocalDemo) return CartSummary.fromJson(DemoData.cart);
    try {
      final res = await dio.get('/cart');
      return CartSummary.fromJson(_mapOf(res.data['data']));
    } on DioException catch (e) {
      if (_isOfflineError(e)) return CartSummary.fromJson(DemoData.cart);
      rethrow;
    }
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
    if (isLocalDemo) {
      var orders = DemoData.orders;
      if (localDemoRole == 'supplier') {
        orders = orders.where((order) => order['supplierId'] == 's2').toList();
      } else if (localDemoRole == 'shopkeeper') {
        orders = orders
            .where((order) => order['shopkeeperId'] == 'u1')
            .toList();
      }
      if (status != null && status.isNotEmpty) {
        orders = orders.where((order) => order['status'] == status).toList();
      }
      return orders;
    }
    try {
      final res = await dio.get(
        '/orders',
        queryParameters: {
          if (status != null && status.isNotEmpty) 'status': status,
        },
      );
      return _listOfMaps(res.data['data']);
    } on DioException catch (e) {
      if (_isOfflineError(e)) return DemoData.orders;
      rethrow;
    }
  }

  Future<Map<String, dynamic>> fetchOrderDetail(String id) async {
    if (isLocalDemo) {
      final matches = DemoData.orders.where(
        (order) => order['_id'] == id || order['id'] == id,
      );
      if (matches.isEmpty) throw StateError('Demo order not found: $id');
      return matches.first;
    }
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
    if (isLocalDemo) {
      final matches = DemoData.orders.where(
        (order) => order['_id'] == orderId || order['id'] == orderId,
      );
      if (matches.isEmpty) throw StateError('Demo invoice not found: $orderId');
      final order = matches.first;
      return '<h1>SajhaSupply Demo Invoice</h1>'
          '<p>Invoice: ${order['invoiceNo'] ?? 'DEMO'}</p>'
          '<p>Order: ${order['productName'] ?? 'Order'}</p>'
          '<p>Total: INR ${order['totalAmount'] ?? 0}</p>'
          '<p>DEMO DATA - not a tax invoice.</p>';
    }
    final res = await dio.get(
      '/orders/$orderId/invoice',
      options: Options(responseType: ResponseType.plain),
    );
    return res.data?.toString() ?? '';
  }

  Future<List<Map<String, dynamic>>> fetchPaymentTransactions() async {
    if (isLocalDemo) return DemoData.paymentTransactions;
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
    if (isLocalDemo) return DemoData.disputes;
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
    if (isLocalDemo) {
      var groups = DemoData.groupOrders;
      if (mine) {
        groups = groups
            .where(
              (group) => localDemoRole == 'supplier'
                  ? group['supplierId'] == 's2'
                  : group['createdBy'] == 'u1',
            )
            .toList();
      }
      if (status != null && status.isNotEmpty) {
        groups = groups.where((group) => group['status'] == status).toList();
      }
      if (village != null && village.isNotEmpty) {
        groups = groups
            .where(
              (group) => (group['villages'] as List? ?? const []).any(
                (entry) =>
                    entry is Map &&
                    entry['villageName'].toString().toLowerCase() ==
                        village.toLowerCase(),
              ),
            )
            .toList();
      }
      return groups;
    }
    try {
      final res = await dio.get(
        '/group-orders',
        queryParameters: {
          if (status != null && status.isNotEmpty) 'status': status,
          if (village != null && village.isNotEmpty) 'village': village,
          if (mine) 'mine': 'true',
        },
      );
      return _listOfMaps(res.data['data']);
    } on DioException catch (e) {
      if (_isOfflineError(e)) return DemoData.groupOrders;
      rethrow;
    }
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
    if (isLocalDemo) {
      var deliveries = DemoData.deliveries;
      if (status != null && status.isNotEmpty) {
        deliveries = deliveries
            .where((delivery) => delivery['status'] == status)
            .toList();
      }
      return deliveries;
    }
    try {
      final res = await dio.get(
        '/deliveries',
        queryParameters: {
          if (status != null && status.isNotEmpty) 'status': status,
        },
      );
      return _listOfMaps(res.data['data']);
    } on DioException catch (e) {
      if (_isOfflineError(e)) return DemoData.deliveries;
      rethrow;
    }
  }

  Future<Map<String, dynamic>> fetchDeliveryStats() async {
    if (isLocalDemo) return DemoData.deliveryStats;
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
    if (isLocalDemo) return DemoData.notifications;
    try {
      final res = await dio.get('/notifications');
      return _listOfMaps(res.data['data']);
    } on DioException catch (e) {
      if (_isOfflineError(e)) return DemoData.notifications;
      rethrow;
    }
  }

  Future<void> markNotificationRead(String id) async {
    await dio.patch('/notifications/$id/read');
  }

  Future<void> markAllNotificationsRead() async {
    await dio.patch('/notifications/read-all');
  }

  // ---------- Admin ----------
  Future<Map<String, dynamic>> fetchAdminStats() async {
    if (isLocalDemo) return DemoData.adminStats;
    final res = await dio.get('/admin/overview');
    final data = _mapOf(res.data['data']);
    final stats = _mapOf(data['stats']);
    return {
      ...data,
      'users': {'total': stats['totalUsers'] ?? 0},
      'orders': {
        'total': stats['totalOrders'] ?? 0,
        'totalVolume': stats['totalProcurementValue'] ?? 0,
      },
      'groups': {'total': stats['totalCollectiveOrders'] ?? 0},
    };
  }

  Future<Map<String, dynamic>> fetchAdminReports() async {
    if (isLocalDemo) return DemoData.adminReports;
    final res = await dio.get('/admin/reports');
    return _mapOf(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchAdminUsers({
    String? role,
    String? search,
  }) async {
    if (isLocalDemo) {
      var users = DemoData.adminUsers
          .map(
            (user) => <String, dynamic>{
              ...user,
              '_id': user['_id'] ?? user['id'],
              'isSuspended': user['isSuspended'] ?? false,
            },
          )
          .toList();
      if (role != null && role.isNotEmpty && role != 'all') {
        users = users.where((user) => user['role'] == role).toList();
      }
      if (search != null && search.trim().isNotEmpty) {
        final query = search.trim().toLowerCase();
        users = users
            .where(
              (user) =>
                  '${user['name']} ${user['email']} ${user['username'] ?? ''} ${user['village'] ?? ''}'
                      .toLowerCase()
                      .contains(query),
            )
            .toList();
      }
      return users;
    }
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
    if (isLocalDemo) return DemoData.products;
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
    if (isLocalDemo) return DemoData.groupOrders;
    final res = await dio.get('/admin/group-orders');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchAdminOrders() async {
    if (isLocalDemo) return DemoData.orders;
    final res = await dio.get('/admin/orders');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchAdminAuditLogs() async {
    if (isLocalDemo) return DemoData.auditLogs;
    final res = await dio.get('/admin/audit-logs');
    return _listOfMaps(res.data['data']);
  }

  Future<List<Map<String, dynamic>>> fetchVillageHubs() async {
    if (isLocalDemo) return DemoData.villageHubs;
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
