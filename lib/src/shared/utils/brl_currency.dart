import 'package:flutter/services.dart';

String formatBrlCurrency(num value) {
  final cents = (value.abs() * 100).round();
  final whole = (cents ~/ 100).toString();
  final groups = <String>[];

  for (var end = whole.length; end > 0; end -= 3) {
    final start = end - 3 < 0 ? 0 : end - 3;
    groups.insert(0, whole.substring(start, end));
  }

  final formattedWhole = groups.join('.');
  final formattedCents = (cents % 100).toString().padLeft(2, '0');
  final sign = value < 0 ? '-' : '';

  return 'R\$ $sign$formattedWhole,$formattedCents';
}

double? parseBrlCurrency(String value) {
  final digits = value.replaceAll(RegExp(r'\D'), '');
  if (digits.isEmpty) return null;
  final cents = int.tryParse(digits);
  return cents == null ? null : cents / 100;
}

class BrlCurrencyInputFormatter extends TextInputFormatter {
  const BrlCurrencyInputFormatter();

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final digits = newValue.text.replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) {
      return const TextEditingValue(
        selection: TextSelection.collapsed(offset: 0),
      );
    }

    final cents = int.tryParse(digits);
    if (cents == null) return oldValue;

    final formatted = formatBrlCurrency(cents / 100).substring(3);
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }
}
