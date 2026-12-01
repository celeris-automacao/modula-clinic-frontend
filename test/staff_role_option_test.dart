import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/models/staff_role_option.dart';

void main() {
  test('Secretária usa perfil de acesso restrito de assistente', () {
    final option = StaffRoleOption.fromSelection('secretary');

    expect(option?.role, 'assistant');
    expect(option?.label, 'Secretária');
  });

  test('função personalizada mantém um perfil de acesso restrito', () {
    final option = StaffRoleOption.fromSelection('custom');

    expect(option?.role, 'staff');
    expect(
      staffRoleDisplayLabel(option!.role, roleLabel: 'Recepcionista'),
      'Recepcionista',
    );
  });
}
