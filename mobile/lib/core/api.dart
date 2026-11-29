import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'services/supabase_service.dart';

const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:5000/api',
);

final apiOrigin = apiBaseUrl.replaceFirst(RegExp(r'/api/?$'), '');

String resolveMediaUrl(String? raw) {
  if (raw == null || raw.trim().isEmpty) return '';
  final trimmed = raw.trim();
  if (trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('data:')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return '$apiOrigin$trimmed';
  }
  return '$apiOrigin/$trimmed';
}

const tokenStorage = FlutterSecureStorage();

final authExpiredSignalProvider = StateProvider<int>((ref) => 0);

final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(
    BaseOptions(
      baseUrl: apiBaseUrl,
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 20),
      sendTimeout: const Duration(seconds: 20),
      headers: {'Content-Type': 'application/json'},
    ),
  );

  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) async {
        final isDemo =
            (await tokenStorage.read(key: 'local_demo_mode')) == 'true';
        if (isDemo) {
          return handler.next(options);
        }
        String? token;
        try {
          token = SupabaseService.currentSession?.accessToken;
        } catch (_) {}
        token ??= await tokenStorage.read(key: 'auth_token');
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (e, handler) async {
        if (e.response?.statusCode == 401) {
          final isDemo =
              (await tokenStorage.read(key: 'local_demo_mode')) == 'true';
          if (!isDemo) {
            await tokenStorage.delete(key: 'auth_token');
            await tokenStorage.delete(key: 'auth_role');
            await tokenStorage.delete(key: 'auth_user');
            await tokenStorage.delete(key: 'auth_profile');
            ref.read(authExpiredSignalProvider.notifier).state++;
          }
        }
        handler.next(e);
      },
    ),
  );
  return dio;
});

String apiMessage(Object error) {
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map) {
      final errors = data['errors'];
      if (errors is List && errors.isNotEmpty) {
        final first = errors.first;
        if (first is Map && first['msg'] != null) {
          return first['msg'].toString();
        }
      }
      if (data['message'] != null && data['message'].toString().isNotEmpty) {
        return data['message'].toString();
      }
      if (data['error'] != null && data['error'].toString().isNotEmpty) {
        return data['error'].toString();
      }
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.connectionError) {
      return 'Unable to reach SajhaSupply server ($apiBaseUrl). Check your connection or API_BASE_URL.';
    }
    return error.message ?? 'Network error';
  }
  return error.toString().replaceFirst('Exception: ', '');
}
