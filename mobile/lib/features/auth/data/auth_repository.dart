import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../core/api.dart';
import '../../../core/models.dart';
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
    await tokenStorage.delete(key: 'local_demo_mode');
    await tokenStorage.write(key: 'auth_token', value: token);
    await tokenStorage.write(key: 'auth_user', value: userMap['name'] ?? '');
    await tokenStorage.write(
      key: 'auth_role',
      value: userMap['role'] ?? 'shopkeeper',
    );
    await tokenStorage.write(key: 'auth_profile', value: jsonEncode(userMap));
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

  Future<void> submit({
    required String email,
    required String password,
    String? name,
    String? phone,
    String? village,
    String role = 'shopkeeper',
    String? district,
    String? state,
    String? shopName,
    String? company,
    String? vehicleType,
    String? vehicleNumber,
  }) async {
    final client = SupabaseService.clientOrNull;
    if (client == null) {
      throw Exception('Supabase is not initialized.');
    }
    await tokenStorage.delete(key: 'local_demo_mode');

    final isRegister = name != null;
    if (isRegister) {
      final safeRole = ['shopkeeper', 'supplier', 'delivery'].contains(role)
          ? role
          : 'shopkeeper';
      final onboarding = <String, dynamic>{
        'name': name,
        if (phone != null) 'phone': phone,
        if (village != null) 'village': village,
        'role': safeRole,
        if (district != null) 'district': district,
        if (state != null) 'state': state,
        if (shopName != null) 'shopName': shopName,
        if (company != null) 'company': company,
        if (vehicleType != null) 'vehicleType': vehicleType,
        if (vehicleNumber != null) 'vehicleNumber': vehicleNumber,
      };
      await tokenStorage.write(
        key: _pendingOnboardingKey,
        value: jsonEncode(onboarding),
      );

      final res = await client.auth.signUp(
        email: email,
        password: password,
        emailRedirectTo: SupabaseService.redirectUrl,
        data: {'full_name': name, 'requested_role': safeRole},
      );
      if (res.session != null) {
        await syncProfile(
          accessToken: res.session!.accessToken,
          onboarding: onboarding,
        );
      } else {
        throw const AuthException(
          'EMAIL_CONFIRMATION_REQUIRED',
          statusCode: '202',
        );
      }
      return;
    }

    final res = await client.auth.signInWithPassword(
      email: email,
      password: password,
    );
    if (res.session == null) {
      throw const AuthException('Sign-in did not return an active session.');
    }
    await syncProfile(accessToken: res.session!.accessToken);
  }

  Future<void> signInWithGoogle({String role = 'shopkeeper'}) async {
    final client = SupabaseService.clientOrNull;
    if (client == null) {
      throw Exception('Supabase is not initialized.');
    }
    await tokenStorage.delete(key: 'local_demo_mode');
    final safeRole = ['shopkeeper', 'supplier', 'delivery'].contains(role)
        ? role
        : 'shopkeeper';
    await tokenStorage.write(
      key: _pendingOnboardingKey,
      value: jsonEncode({'role': safeRole}),
    );

    await client.auth.signInWithOAuth(
      OAuthProvider.google,
      redirectTo: SupabaseService.redirectUrl,
    );
  }

  Future<AppUser> localDemoBackupLogin(String role) async {
    final demoMap = <String, Map<String, dynamic>>{
      'shopkeeper': {
        'id': 'u1',
        'name': 'Ramesh Kumar Yadav',
        'email': 'ramesh@demo.com',
        'phone': '+91 98765 11001',
        'village': 'Rampur',
        'role': 'shopkeeper',
        'shopName': 'Yadav General Store',
        'isEmailVerified': true,
        'verificationStatus': 'verified',
        'isDemo': true,
        'avatar': 'RY',
      },
      'supplier': {
        'id': 'u2',
        'name': 'Priya Nair',
        'email': 'supplier@demo.com',
        'phone': '+91 94321 56789',
        'village': 'Bangalore',
        'role': 'supplier',
        'company': 'ITC Foods Division',
        'isEmailVerified': true,
        'verificationStatus': 'verified',
        'isDemo': true,
        'avatar': 'PN',
      },
      'delivery': {
        'id': 'u3',
        'name': 'Sunil Verma',
        'email': 'delivery@demo.com',
        'phone': '+91 97654 33001',
        'village': 'Sitapur',
        'role': 'delivery',
        'vehicleType': 'Tempo (1.5 Ton)',
        'vehicleNumber': 'UP32 AK 1234',
        'isEmailVerified': true,
        'verificationStatus': 'verified',
        'isDemo': true,
        'avatar': 'SV',
      },
      'admin': {
        'id': 'u4',
        'name': 'Admin Anish',
        'email': 'admin@demo.com',
        'phone': '+91 99000 00001',
        'village': 'Central Ops',
        'role': 'admin',
        'isEmailVerified': true,
        'verificationStatus': 'verified',
        'isDemo': true,
        'avatar': 'AA',
      },
    };
    final chosen = demoMap[role] ?? demoMap['shopkeeper']!;
    await tokenStorage.write(key: 'local_demo_mode', value: 'true');
    await tokenStorage.delete(key: 'auth_token');
    await tokenStorage.write(key: 'auth_user', value: chosen['name']);
    await tokenStorage.write(key: 'auth_role', value: chosen['role']);
    await tokenStorage.write(key: 'auth_profile', value: jsonEncode(chosen));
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
    await tokenStorage.deleteAll();
  }
}
