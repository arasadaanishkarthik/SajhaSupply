import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/core/platform_repository.dart';

void main() {
  late Dio dio;
  late PlatformRepository repository;
  var requestCount = 0;

  setUp(() {
    PlatformRepository.isLocalDemo = true;
    PlatformRepository.localDemoRole = 'admin';
    requestCount = 0;
    dio = Dio(BaseOptions(baseUrl: 'http://127.0.0.1:5000/api'));
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          requestCount++;
          handler.reject(DioException(requestOptions: options));
        },
      ),
    );
    repository = PlatformRepository(dio);
  });

  tearDown(() {
    PlatformRepository.isLocalDemo = false;
    PlatformRepository.localDemoRole = 'shopkeeper';
    dio.close(force: true);
  });

  test('local demo data covers the admin dashboard and reports', () async {
    expect((await repository.fetchAdminStats())['users']['total'], 8);
    expect(
      (await repository.fetchAdminReports())['categoryBreakdown'],
      isNotEmpty,
    );
    expect(await repository.fetchAdminUsers(role: 'supplier'), hasLength(2));
    expect(await repository.fetchAdminProducts(), hasLength(9));
    expect(await repository.fetchAdminGroups(), hasLength(3));
    expect(await repository.fetchAdminOrders(), hasLength(4));
    expect(await repository.fetchDisputes(), hasLength(2));
    expect(await repository.fetchVillageHubs(), hasLength(5));
    expect(await repository.fetchAdminAuditLogs(), hasLength(2));
    expect(await repository.fetchPaymentTransactions(), hasLength(2));
    expect(await repository.fetchDeliveryStats(), containsPair('delivered', 1));
    expect(await repository.fetchDeliveryStats(), containsPair('rating', 4.7));
    expect(await repository.fetchSuppliers(), hasLength(3));
    expect(await repository.fetchSupplierReviews('s2'), hasLength(2));
    expect(await repository.fetchOrderDetail('ord-001'), isNotEmpty);
    expect(await repository.fetchInvoiceHtml('ord-001'), contains('DEMO DATA'));
    expect(requestCount, 0);
  });

  test(
    'local demo filters inventory, group orders, and orders by supplier',
    () async {
      PlatformRepository.localDemoRole = 'supplier';

      final products = await repository.fetchProducts(mine: true);
      final groups = await repository.fetchGroupOrders(mine: true);
      final orders = await repository.fetchOrders();

      expect(products.map((product) => product.id), containsAll(['p2', 'p9']));
      expect(groups.map((group) => group['id']), ['go2']);
      expect(orders.map((order) => order['id']), ['ord-004']);
      expect(await repository.fetchProductDetail('p9'), isNotNull);
      expect(requestCount, 0);
    },
  );
}
