import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/utils/brl_currency.dart';

void main() {
  test('formats Brazilian currency with decimal and thousands separators', () {
    expect(formatBrlCurrency(1234567.89), 'R\$ 1.234.567,89');
    expect(formatBrlCurrency(0), 'R\$ 0,00');
  });

  test('parses formatted Brazilian currency as a decimal amount', () {
    expect(parseBrlCurrency('R\$ 1.234,56'), 1234.56);
    expect(parseBrlCurrency(''), isNull);
  });

  test('formats typed digits as cents while entering currency', () {
    const formatter = BrlCurrencyInputFormatter();
    final result = formatter.formatEditUpdate(
      TextEditingValue.empty,
      const TextEditingValue(
        text: '123456',
        selection: TextSelection.collapsed(offset: 6),
      ),
    );

    expect(result.text, '1.234,56');
    expect(result.selection.baseOffset, result.text.length);
  });
}
