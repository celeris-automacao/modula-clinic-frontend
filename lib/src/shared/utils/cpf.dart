import 'package:flutter/services.dart';

String normalizeCpf(String value) => value.replaceAll(RegExp(r'\D'), '');

String formatCpf(String value) {
  final digits = normalizeCpf(value);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) {
    return '${digits.substring(0, 3)}.${digits.substring(3)}';
  }
  if (digits.length <= 9) {
    return '${digits.substring(0, 3)}.${digits.substring(3, 6)}.${digits.substring(6)}';
  }
  return '${digits.substring(0, 3)}.${digits.substring(3, 6)}.${digits.substring(6, 9)}-${digits.substring(9, digits.length > 11 ? 11 : digits.length)}';
}

bool isValidCpf(String value) {
  final cpf = normalizeCpf(value);
  if (!RegExp(r'^\d{11}$').hasMatch(cpf) ||
      RegExp(r'^(\d)\1{10}$').hasMatch(cpf)) {
    return false;
  }

  final digits = cpf.codeUnits.map((digit) => digit - 48).toList();
  final firstCheck = _checkDigit(digits.take(9).toList(), 10);
  final secondCheck = _checkDigit(digits.take(10).toList(), 11);
  return digits[9] == firstCheck && digits[10] == secondCheck;
}

int _checkDigit(List<int> digits, int initialWeight) {
  final remainder = digits.indexed.fold<int>(
    0,
    (sum, entry) => sum + entry.$2 * (initialWeight - entry.$1),
  ) % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

class CpfInputFormatter extends TextInputFormatter {
  const CpfInputFormatter();

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final digits = normalizeCpf(newValue.text);
    final formatted = formatCpf(
      digits.length > 11 ? digits.substring(0, 11) : digits,
    );
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }
}
