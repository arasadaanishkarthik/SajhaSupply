import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'services/supabase_service.dart';

const tokenStorage = FlutterSecureStorage();
const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:5000/api',
);

final authExpiredSignalProvider = StateProvider<int>((ref) => 0);

final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(
    BaseOptions(
      baseUrl: apiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      headers: {'Content-Type': 'application/json'},
    ),
  );
  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) async {
        final isLocalDemo = await tokenStorage.read(key: 'local_demo_mode');
        if (isLocalDemo != 'true') {
          final supabaseToken =
              SupabaseService.currentSession?.accessToken ??
              await tokenStorage.read(key: 'auth_token');
          if (supabaseToken != null && supabaseToken.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $supabaseToken';
          }
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        if (error.response?.statusCode == 401 &&
            !error.requestOptions.path.contains('/auth/sync-profile') &&
            !error.requestOptions.path.contains('/auth/demo-accounts')) {
          await tokenStorage.deleteAll();
          await SupabaseService.clientOrNull?.auth.signOut().catchError((_) {});
          ref.read(authExpiredSignalProvider.notifier).state++;
        }
        handler.next(error);
      },
    ),
  );
  return dio;
});

String apiMessage(Object error) {
  if (error is! DioException) return error.toString();

  final responseData = error.response?.data;
  if (responseData is Map) {
    final message = responseData['message'];
    if (message is String && message.isNotEmpty) return message;
  }

  if (error.response == null) {
    return 'Cannot reach SajhaSupply. Check that the backend is running and '
        'API_BASE_URL is reachable from this device.';
  }

  return 'SajhaSupply request failed (${error.response?.statusCode ?? 'unknown'}).';
}
