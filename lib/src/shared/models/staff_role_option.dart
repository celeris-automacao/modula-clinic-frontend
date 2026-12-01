class StaffRoleOption {
  const StaffRoleOption({
    required this.selection,
    required this.role,
    required this.label,
    required this.professionalType,
  });

  final String selection;
  final String role;
  final String label;
  final String professionalType;

  static const options = [
    StaffRoleOption(
      selection: 'doctor',
      role: 'doctor',
      label: 'Médico(a)',
      professionalType: 'doctor',
    ),
    StaffRoleOption(
      selection: 'nutritionist',
      role: 'specialist',
      label: 'Nutricionista',
      professionalType: 'nutritionist',
    ),
    StaffRoleOption(
      selection: 'trainer',
      role: 'staff',
      label: 'Treinador(a)',
      professionalType: 'other',
    ),
    StaffRoleOption(
      selection: 'admin',
      role: 'admin',
      label: 'Administrador(a)',
      professionalType: 'other',
    ),
    StaffRoleOption(
      selection: 'secretary',
      role: 'assistant',
      label: 'Secretária',
      professionalType: 'other',
    ),
    StaffRoleOption(
      selection: 'custom',
      role: 'staff',
      label: 'Personalizada',
      professionalType: 'other',
    ),
  ];

  static StaffRoleOption? fromSelection(String? selection) {
    for (final option in options) {
      if (option.selection == selection) return option;
    }
    return null;
  }
}

String staffRoleDisplayLabel(String role, {String? roleLabel}) {
  final customLabel = roleLabel?.trim();
  if (customLabel != null && customLabel.isNotEmpty) return customLabel;

  return switch (role) {
    'doctor' => 'Médico(a)',
    'specialist' => 'Especialista',
    'staff' => 'Equipe',
    'assistant' => 'Secretária',
    'admin' => 'Administrador(a)',
    'owner' => 'Proprietário(a)',
    _ => role,
  };
}
