import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';

final authRepositoryProvider = Provider(
  (ref) => AuthRepository(ref.read(dioProvider)),
);

class AuthRepository {
  AuthRepository(this.dio);
  final Dio dio;
  Future<void> submit({
    required String email,
    required String password,
    String? name,
    String? phone,
    String? village,
  }) async {
    final register = name != null;
    final response = await dio.post(
      '/auth/${register ? 'register' : 'login'}',
      data: {
        'email': email,
        'password': password,
        if (register) 'name': name,
        if (register) 'phone': phone,
        if (register) 'village': village,
        if (register) 'role': 'shopkeeper',
      },
    );
    await tokenStorage.write(
      key: 'auth_token',
      value: response.data['data']['token'],
    );
    await tokenStorage.write(
      key: 'auth_user',
      value: response.data['data']['user']['name'],
    );
  }
}
