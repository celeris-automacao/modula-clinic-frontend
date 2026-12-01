import 'package:flutter_test/flutter_test.dart';
import 'package:iclinic_front/src/shared/models/domain_models.dart';

void main() {
  test('StaffModel parses the read-only consultation price', () {
    final staff = StaffModel.fromJson({
      'id': 'staff-1',
      'name': 'Profissional',
      'privateConsultationPrice': '125.50',
    });

    expect(staff.privateConsultationPrice, 125.5);
  });
}
