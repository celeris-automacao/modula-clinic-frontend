import 'package:dio/dio.dart';

class ErrorCatalog {
  const ErrorCatalog._();

  static const unexpected =
      'Ocorreu um erro inesperado. Tente novamente em alguns minutos.';
  static const sessionExpired = 'Sua sessão expirou. Faça login novamente.';
  static const uploadFailed =
      'Não foi possível enviar o arquivo. Verifique o formato e tente novamente.';
  static const fileTooLarge = 'O arquivo excede o limite permitido.';

  static String messageFor(Object? error) {
    if (error is! DioException) return unexpected;

    final statusCode = error.response?.statusCode;
    if (statusCode != null && statusCode >= 500) return unexpected;

    switch (statusCode) {
      case 400:
      case 422:
        return 'Verifique os dados informados e tente novamente.';
      case 401:
        return sessionExpired;
      case 403:
        return 'Você não tem permissão para realizar esta ação.';
      case 404:
        return 'O recurso solicitado não foi encontrado.';
      case 409:
        return 'Não foi possível concluir porque os dados já foram alterados.';
      case 413:
        return fileTooLarge;
      case 429:
        return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    }

    if (error.type == DioExceptionType.connectionError ||
        error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout) {
      return 'Não foi possível conectar. Verifique sua conexão e tente novamente.';
    }

    return unexpected;
  }
}
