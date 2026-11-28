import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const tokenStorage = FlutterSecureStorage();
const apiBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:5000/api');

final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(BaseOptions(baseUrl: apiBaseUrl, connectTimeout: const Duration(seconds: 10), receiveTimeout: const Duration(seconds: 15), headers: {'Content-Type': 'application/json'}));
  dio.interceptors.add(InterceptorsWrapper(onRequest: (options, handler) async {
    final token = await tokenStorage.read(key: 'auth_token');
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }));
  return dio;
});

String apiMessage(Object error) => error is DioException ? (error.response?.data is Map ? error.response?.data['message']?.toString() ?? 'Could not reach SajhaSupply server.' : 'Could not reach SajhaSupply server.') : 'Something went wrong.';
