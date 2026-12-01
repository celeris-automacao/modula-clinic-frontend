import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/utils/brazilian_date.dart';

void main() {
  group('Brazilian date helpers', () {
    test('parses a valid date as a UTC calendar date', () {
      final date = parseBrazilianDate('29/02/2024');

      expect(date, DateTime.utc(2024, 2, 29));
      expect(toApiDate(date!), '2024-02-29');
    });

    test('rejects impossible and future dates', () {
      expect(parseBrazilianDate('31/02/2024'), isNull);
      expect(parseBrazilianDate('01/01/2999'), isNull);
    });

    test('formats an ISO date for display without timezone conversion', () {
      expect(formatBrazilianDate('1992-05-10'), '10/05/1992');
    });

    test('adds separators while typing DD/MM/YYYY', () {
      const formatter = BrazilianDateInputFormatter();
      final value = formatter.formatEditUpdate(
        const TextEditingValue(),
        const TextEditingValue(text: '29022024'),
      );

      expect(value.text, '29/02/2024');
      expect(value.selection, const TextSelection.collapsed(offset: 10));
    });
  });
}
