import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/utils/error_catalog.dart';

void main() {
  group('ErrorCatalog', () {
    test('maps common API statuses to friendly messages', () {
      expect(
        ErrorCatalog.messageFor(_dioError(401)),
        ErrorCatalog.sessionExpired,
      );
      expect(ErrorCatalog.messageFor(_dioError(403)), contains('permissão'));
      expect(
        ErrorCatalog.messageFor(_dioError(413)),
        ErrorCatalog.fileTooLarge,
      );
      expect(ErrorCatalog.messageFor(_dioError(500)), ErrorCatalog.unexpected);
    });

    test('does not expose unexpected exception details', () {
      expect(
        ErrorCatalog.messageFor(Exception('stack trace or SQL detail')),
        ErrorCatalog.unexpected,
      );
    });
  });
}

DioException _dioError(int statusCode) {
  return DioException(
    requestOptions: RequestOptions(path: '/test'),
    response: Response(
      requestOptions: RequestOptions(path: '/test'),
      statusCode: statusCode,
      data: {'message': 'database connection refused'},
    ),
  );
}
