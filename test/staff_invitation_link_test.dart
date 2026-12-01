import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/utils/staff_invitation_link.dart';

void main() {
  group('staffInvitationTokenFromUri', () {
    test('lê token do fragmento do link', () {
      final uri = Uri.parse('https://app.example.com/#invite/token-123');

      expect(staffInvitationTokenFromUri(uri), 'token-123');
    });

    test('retorna null sem link de convite', () {
      final uri = Uri.parse('https://app.example.com/#/home');

      expect(staffInvitationTokenFromUri(uri), isNull);
    });

    test('retorna null para token vazio', () {
      final uri = Uri.parse('https://app.example.com/#invite/');

      expect(staffInvitationTokenFromUri(uri), isNull);
    });
  });
}
