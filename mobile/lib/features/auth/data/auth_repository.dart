import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide MultipartFile;

import '../../../core/api.dart';
import '../../../core/models.dart';
import '../../../core/platform_repository.dart';
import '../../../core/services/supabase_service.dart';

final authRepositoryProvider = Provider(
  (ref) => AuthRepository(ref.read(dioProvider)),
);

final currentUserProvider = StateProvider<AppUser?>((ref) => null);

final demoAccountsProvider = FutureProvider<List<DemoAccount>>((ref) async {
  return ref.read(authRepositoryProvider).getDemoAccounts();
});

class AuthRepository {
  AuthRepository(this.dio);
  final Dio dio;

  static const _pendingOnboardingKey = 'pending_onboarding';

  Future<void> _persistProfile(
    Map<String, dynamic> userMap,
    String token,
  ) async {
    PlatformRepository.isLocalDemo = false;
    PlatformRepository.localDemoRole = 'shopkeeper';
    await tokenStorage.delete(key: 'local_demo_mode');
    await tokenStorage.write(key: 'auth_token', value: token);
    await tokenStorage.write(key: 'auth_user', value: userMap['name'] ?? '');
    await tokenStorage.write(
      key: 'auth_role',
      value: (userMap['role'] ?? '').toString(),
    );
    await tokenStorage.write(key: 'auth_profile', value: jsonEncode(userMap));
  }

  Future<Map<String, dynamic>> checkUsernameAvailability(
    String username,
  ) async {
    final res = await dio.get(
      '/auth/check-username',
      queryParameters: {'username': username.trim().toLowerCase()},
    );
    return Map<String, dynamic>.from(res.data['data'] ?? const {});
  }

  Future<AppUser> syncProfile({
    String? accessToken,
    Map<String, dynamic>? onboarding,
  }) async {
    final token = accessToken ?? SupabaseService.currentSession?.accessToken;
    if (token == null || token.isEmpty) {
      throw Exception('No active Supabase session to synchronize.');
    }

    Map<String, dynamic>? payload = onboarding;
    if (payload == null) {
      final raw = await tokenStorage.read(key: _pendingOnboardingKey);
      if (raw != null && raw.isNotEmpty) {
        try {
          payload = Map<String, dynamic>.from(jsonDecode(raw));
        } catch (_) {}
      }
    }

    final response = await dio.post(
      '/auth/sync-profile',
      data: payload ?? <String, dynamic>{},
      options: Options(headers: {'Authorization': 'Bearer $token'}),
    );
    await tokenStorage.delete(key: _pendingOnboardingKey);
    final userMap = Map<String, dynamic>.from(response.data['data']['user']);
    await _persistProfile(userMap, token);
    return AppUser.fromJson(userMap);
  }

  Future<AppUser> loginWithIdentifier(
    String identifier,
    String password,
  ) async {
    final clean = identifier.trim();
    final client = SupabaseService.clientOrNull;
    if (client == null) {
      throw Exception('Supabase is not initialized.');
    }
    await tokenStorage.delete(key: 'local_demo_mode');

    if (clean.contains('@')) {
      final res = await client.auth.signInWithPassword(
        email: clean,
        password: password,
      );
      if (res.session == null) {
        throw const AuthException('Sign-in did not return an active session.');
      }
      return syncProfile(accessToken: res.session!.accessToken);
    }

    final response = await dio.post(
      '/auth/username-login',
      data: {'username': clean.toLowerCase(), 'password': password},
    );
    final payload = Map<String, dynamic>.from(
      response.data['data'] ?? const {},
    );
    final accessToken = (payload['accessToken'] ?? '').toString();
    final refreshToken = (payload['refreshToken'] ?? '').toString();

    if (refreshToken.isNotEmpty) {
      try {
        await client.auth.setSession(refreshToken);
      } catch (_) {}
    }

    if (payload['user'] is Map) {
      final userMap = Map<String, dynamic>.from(payload['user']);
      await _persistProfile(userMap, accessToken);
      return AppUser.fromJson(userMap);
    }
    return syncProfile(accessToken: accessToken);
  }

  Future<AppUser?> submit({
    required String email,
    required String password,
    String? name,
    String? username,
    String? phone,
    String? village,
    String role = 'shopkeeper',
    String? district,
    String? state,
    String? shopName,
    String? company,
    String? preferredLanguage,
  }) async {
    final isRegister = name != null;
    if (!isRegister) {
      return loginWithIdentifier(email, password);
    }

    final client = SupabaseService.clientOrNull;
    if (client == null) {
      throw Exception('Supabase is not initialized.');
    }
    await tokenStorage.delete(key: 'local_demo_mode');

    final safeRole = role == 'supplier' ? 'supplier' : 'shopkeeper';
    final cleanUsername = username?.trim().toLowerCase();
    final onboarding = <String, dynamic>{
      'name': name.trim(),
      if (cleanUsername != null && cleanUsername.isNotEmpty)
        'username': cleanUsername,
      if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      if (village != null && village.trim().isNotEmpty)
        'village': village.trim(),
      'role': safeRole,
      if (district != null && district.trim().isNotEmpty)
        'district': district.trim(),
      if (state != null && state.trim().isNotEmpty) 'state': state.trim(),
      if (shopName != null && shopName.trim().isNotEmpty)
        'shopName': shopName.trim(),
      if (company != null && company.trim().isNotEmpty)
        'company': company.trim(),
      if (preferredLanguage != null && preferredLanguage.isNotEmpty)
        'preferredLanguage': preferredLanguage,
    };
    await tokenStorage.write(
      key: _pendingOnboardingKey,
      value: jsonEncode(onboarding),
    );

    final res = await client.auth.signUp(
      email: email.trim(),
      password: password,
      emailRedirectTo: SupabaseService.redirectUrl,
      data: {
        'full_name': name.trim(),
        'requested_role': safeRole,
        if (cleanUsername != null && cleanUsername.isNotEmpty)
          'username': cleanUsername,
      },
    );
    if (res.session != null) {
      return syncProfile(
        accessToken: res.session!.accessToken,
        onboarding: onboarding,
      );
    }
    throw const AuthException('EMAIL_CONFIRMATION_REQUIRED', statusCode: '202');
  }

  Future<void> signInWithGoogle() async {
    final client = SupabaseService.clientOrNull;
    if (client == null) {
      throw Exception('Supabase is not initialized.');
    }
    await tokenStorage.delete(key: 'local_demo_mode');
    await tokenStorage.delete(key: _pendingOnboardingKey);

    await client.auth.signInWithOAuth(
      OAuthProvider.google,
      redirectTo: SupabaseService.redirectUrl,
    );
  }

  Future<AppUser> completeProfile(Map<String, dynamic> fields) async {
    final response = await dio.post('/auth/complete-profile', data: fields);
    final userMap = Map<String, dynamic>.from(response.data['data']['user']);
    final token =
        SupabaseService.currentSession?.accessToken ??
        await tokenStorage.read(key: 'auth_token') ??
        '';
    await _persistProfile(userMap, token);
    if (fields['username'] != null &&
        fields['username'].toString().trim().isNotEmpty) {
      try {
        await SupabaseService.clientOrNull?.auth.updateUser(
          UserAttributes(
            data: {
              'username': fields['username'].toString().trim().toLowerCase(),
            },
          ),
        );
      } catch (_) {}
    }
    return AppUser.fromJson(userMap);
  }

  Future<String> uploadOnboardingMedia(String filePath, String kind) async {
    final formData = FormData.fromMap({
      'file': await MultipartFile.fromFile(filePath),
    });
    final res = await dio.post(
      '/auth/onboarding-upload',
      queryParameters: {'kind': kind},
      data: formData,
      options: Options(contentType: 'multipart/form-data'),
    );
    return (res.data['data']?['url'] ?? '').toString();
  }

  Future<AppUser> localDemoBackupLogin(String role) async {
    final demoMap = <String, Map<String, dynamic>>{
      'shopkeeper': {
        'id': 'u1',
        'name': 'Ramesh Kumar Yadav',
        'username': 'ramesh_demo',
        'email': 'ramesh@demo.com',
        'phone': '+91 98765 11001',
        'village': 'Rampur',
        'role': 'shopkeeper',
        'shopName': 'Yadav General Store',
        'shopType': 'Kirana / General Store',
        'profileCompleted': true,
        'accountStatus': 'active',
        'emailVerified': true,
        'isVerified': true,
        'preferredLanguage': 'en',
        'isDemo': true,
      },
      'supplier': {
        'id': 'u2',
        'name': 'Priya Nair',
        'username': 'priya_demo',
        'email': 'supplier@demo.com',
        'phone': '+91 94321 56789',
        'village': 'Bangalore',
        'role': 'supplier',
        'company': 'ITC Foods Division',
        'businessType': 'FMCG Wholesaler',
        'profileCompleted': true,
        'accountStatus': 'active',
        'emailVerified': true,
        'isVerified': true,
        'preferredLanguage': 'en',
        'isDemo': true,
      },
      'delivery': {
        'id': 'u3',
        'name': 'Sunil Verma',
        'username': 'sunil_demo',
        'email': 'delivery@demo.com',
        'phone': '+91 97654 33001',
        'village': 'Sitapur',
        'role': 'delivery',
        'vehicleType': 'Tempo (1.5 Ton)',
        'profileCompleted': true,
        'accountStatus': 'active',
        'emailVerified': true,
        'isVerified': true,
        'preferredLanguage': 'en',
        'isDemo': true,
      },
      'admin': {
        'id': 'u4',
        'name': 'Admin Anish',
        'username': 'admin_demo',
        'email': 'admin@demo.com',
        'phone': '+91 99000 00001',
        'village': 'Central Ops',
        'role': 'admin',
        'profileCompleted': true,
        'accountStatus': 'active',
        'emailVerified': true,
        'isVerified': true,
        'preferredLanguage': 'en',
        'isDemo': true,
      },
    };
    final chosen = demoMap[role] ?? demoMap['shopkeeper']!;
    await tokenStorage.write(key: 'local_demo_mode', value: 'true');
    await tokenStorage.delete(key: 'auth_token');
    await tokenStorage.write(key: 'auth_user', value: chosen['name']);
    await tokenStorage.write(key: 'auth_role', value: chosen['role']);
    await tokenStorage.write(key: 'auth_profile', value: jsonEncode(chosen));
    PlatformRepository.isLocalDemo = true;
    PlatformRepository.localDemoRole = chosen['role'].toString();
    return AppUser.fromJson(chosen);
  }

  Future<List<DemoAccount>> getDemoAccounts() async {
    try {
      final response = await dio.get('/auth/demo-accounts');
      final data = Map<String, dynamic>.from(response.data['data']);
      if (data['enabled'] != true) return [];
      final list = data['accounts'] as List? ?? [];
      return list
          .map((e) => DemoAccount.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<AppUser?> me() async {
    final isLocalDemo = await tokenStorage.read(key: 'local_demo_mode');
    if (isLocalDemo == 'true') {
      return cachedUser();
    }

    final session = SupabaseService.currentSession;
    final token =
        session?.accessToken ?? await tokenStorage.read(key: 'auth_token');
    if (token == null || token.isEmpty) return null;

    try {
      final response = await dio.get(
        '/auth/me',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      final userMap = Map<String, dynamic>.from(response.data['data']);
      await _persistProfile(userMap, token);
      return AppUser.fromJson(userMap);
    } on DioException catch (e) {
      if (e.response?.data is Map &&
          e.response?.data['code'] == 'PROFILE_NOT_SYNCED') {
        return syncProfile(accessToken: token);
      }
      rethrow;
    }
  }

  Future<AppUser?> cachedUser() async {
    final raw = await tokenStorage.read(key: 'auth_profile');
    if (raw == null || raw.isEmpty) return null;
    try {
      return AppUser.fromJson(Map<String, dynamic>.from(jsonDecode(raw)));
    } catch (_) {
      return null;
    }
  }

  Future<bool> isLocalDemoSession() async {
    return (await tokenStorage.read(key: 'local_demo_mode')) == 'true';
  }

  Future<void> resendVerification(String email) async {
    final client = SupabaseService.clientOrNull;
    if (client == null) throw Exception('Supabase is not initialized.');
    await client.auth.resend(
      type: OtpType.signup,
      email: email,
      emailRedirectTo: SupabaseService.redirectUrl,
    );
  }

  Future<void> forgotPassword(String email) async {
    final client = SupabaseService.clientOrNull;
    if (client == null) throw Exception('Supabase is not initialized.');
    await client.auth.resetPasswordForEmail(
      email,
      redirectTo: SupabaseService.redirectUrl,
    );
  }

  Future<void> updatePassword(String newPassword) async {
    final client = SupabaseService.clientOrNull;
    if (client == null) throw Exception('Supabase is not initialized.');
    await client.auth.updateUser(UserAttributes(password: newPassword));
  }

  Future<AppUser> updateProfile(Map<String, dynamic> fields) async {
    final response = await dio.patch('/auth/profile', data: fields);
    final userMap = Map<String, dynamic>.from(response.data['data']);
    await tokenStorage.write(key: 'auth_user', value: userMap['name'] ?? '');
    await tokenStorage.write(key: 'auth_profile', value: jsonEncode(userMap));
    if (fields['username'] != null &&
        fields['username'].toString().trim().isNotEmpty) {
      try {
        await SupabaseService.clientOrNull?.auth.updateUser(
          UserAttributes(
            data: {
              'username': fields['username'].toString().trim().toLowerCase(),
            },
          ),
        );
      } catch (_) {}
    }
    return AppUser.fromJson(userMap);
  }

  Future<void> logout() async {
    final isLocalDemo = await isLocalDemoSession();
    if (!isLocalDemo) {
      try {
        await dio.post('/auth/logout');
      } catch (_) {}
      await SupabaseService.clientOrNull?.auth.signOut().catchError((_) {});
    }
    PlatformRepository.isLocalDemo = false;
    PlatformRepository.localDemoRole = 'shopkeeper';
    await tokenStorage.deleteAll();
  }
}
