import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sajha_supply/core/api.dart';

void main() {
  test('explains when the API cannot be reached', () {
    final error = DioException(
      requestOptions: RequestOptions(path: '/products'),
      type: DioExceptionType.connectionError,
    );

    expect(apiMessage(error), contains('API_BASE_URL'));
  });

  test('shows the backend message when one is returned', () {
    final request = RequestOptions(path: '/auth/login');
    final error = DioException(
      requestOptions: request,
      response: Response(
        requestOptions: request,
        statusCode: 401,
        data: {'message': 'Invalid email or password'},
      ),
    );

    expect(apiMessage(error), 'Invalid email or password');
  });
}
