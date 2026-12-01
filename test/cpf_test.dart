import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/utils/cpf.dart';

void main() {
  group('CPF helpers', () {
    test('normalizes and formats CPF', () {
      expect(normalizeCpf('529.982.247-25'), '52998224725');
      expect(formatCpf('52998224725'), '529.982.247-25');
    });

    test('validates CPF check digits and rejects repeated values', () {
      expect(isValidCpf('529.982.247-25'), isTrue);
      expect(isValidCpf('111.111.111-11'), isFalse);
      expect(isValidCpf('529.982.247-24'), isFalse);
    });

    test('limits typed CPF to eleven digits and applies punctuation', () {
      const formatter = CpfInputFormatter();
      final result = formatter.formatEditUpdate(
        TextEditingValue.empty,
        const TextEditingValue(text: '52998224725999'),
      );

      expect(result.text, '529.982.247-25');
    });
  });
}
