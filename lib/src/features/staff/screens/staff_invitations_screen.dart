import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/staff_role_option.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/error_catalog.dart';

class StaffInvitationsScreen extends ConsumerStatefulWidget {
  const StaffInvitationsScreen({super.key});

  @override
  ConsumerState<StaffInvitationsScreen> createState() =>
      _StaffInvitationsScreenState();
}

class _StaffInvitationsScreenState
    extends ConsumerState<StaffInvitationsScreen> {
  final _emailController = TextEditingController();
  final _nameController = TextEditingController();
  final _documentController = TextEditingController();
  final _specialtyController = TextEditingController();
  final _licenseNumberController = TextEditingController();
  final _customRoleController = TextEditingController();
  final _formKey = GlobalKey<FormState>();
  String? _selectedRoleOption;
  String? _selectedProfessionalType;
  bool _isCreating = false;

  final _professionalTypes = [
    'doctor',
    'nutritionist',
    'physiotherapist',
    'psychologist',
    'nurse',
    'specialist',
    'other',
  ];

  @override
  void dispose() {
    _emailController.dispose();
    _nameController.dispose();
    _documentController.dispose();
    _specialtyController.dispose();
    _licenseNumberController.dispose();
    _customRoleController.dispose();
    super.dispose();
  }

  Future<void> _sendInvitation() async {
    if (!_formKey.currentState!.validate()) return;
    final selectedRole = StaffRoleOption.fromSelection(_selectedRoleOption);
    if (selectedRole == null) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Selecione um role')));
      return;
    }

    setState(() => _isCreating = true);

    try {
      final repository = ref.read(clinicalRepositoryProvider);
      await repository.createStaffInvitation({
        'email': _emailController.text.trim(),
        'name': _nameController.text.trim(),
        'document': _documentController.text.trim(),
        'professionalType': _selectedProfessionalType,
        'specialty': _specialtyController.text.trim(),
        'role': selectedRole.role,
        'roleLabel': selectedRole.selection == 'custom'
            ? _customRoleController.text.trim()
            : selectedRole.label,
        if (_licenseNumberController.text.trim().isNotEmpty)
          'licenseNumber': _licenseNumberController.text.trim(),
      });

      if (!mounted) return;

      ref.invalidate(pendingInvitationsProvider);

      _formKey.currentState?.reset();
      _emailController.clear();
      _nameController.clear();
      _documentController.clear();
      _specialtyController.clear();
      _licenseNumberController.clear();
      _customRoleController.clear();
      setState(() {
        _selectedRoleOption = null;
        _selectedProfessionalType = null;
      });

      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Convite enviado!')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(ErrorCatalog.messageFor(e))));
    } finally {
      if (mounted) {
        setState(() => _isCreating = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final invitationsAsync = ref.watch(pendingInvitationsProvider);

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          tooltip: 'Voltar',
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        title: const Text('Convites Pendentes'),
        elevation: 0,
        foregroundColor: Colors.black,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Create Invitation Form
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.blue.withValues(alpha: 0.05),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.blue.withValues(alpha: 0.2)),
              ),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Enviar Novo Convite',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      controller: _nameController,
                      decoration: const InputDecoration(
                        labelText: 'Nome completo',
                        prefixIcon: Icon(Icons.person_outline),
                        border: OutlineInputBorder(),
                      ),
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? 'Campo obrigatório'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(
                        labelText: 'Email',
                        prefixIcon: const Icon(Icons.email),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      validator: (v) {
                        if (v?.isEmpty ?? true) return 'Campo obrigatório';
                        if (!v!.contains('@')) return 'Email inválido';
                        return null;
                      },
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _documentController,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(
                        labelText: 'CPF/documento',
                        prefixIcon: Icon(Icons.badge_outlined),
                        border: OutlineInputBorder(),
                      ),
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? 'Campo obrigatório'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: _selectedProfessionalType,
                      decoration: const InputDecoration(
                        labelText: 'Tipo de profissional',
                        border: OutlineInputBorder(),
                      ),
                      items: _professionalTypes
                          .map(
                            (type) => DropdownMenuItem(
                              value: type,
                              child: Text(type),
                            ),
                          )
                          .toList(),
                      validator: (value) => value == null
                          ? 'Selecione o tipo profissional'
                          : null,
                      onChanged: (value) =>
                          setState(() => _selectedProfessionalType = value),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _specialtyController,
                      decoration: const InputDecoration(
                        labelText: 'Especialidade',
                        prefixIcon: Icon(Icons.medical_services_outlined),
                        border: OutlineInputBorder(),
                      ),
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? 'Campo obrigatório'
                          : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _licenseNumberController,
                      decoration: const InputDecoration(
                        labelText: 'Registro profissional (opcional)',
                        prefixIcon: Icon(Icons.assignment_ind_outlined),
                        border: OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: _selectedRoleOption,
                      decoration: InputDecoration(
                        labelText: 'Perfil de acesso',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      items: StaffRoleOption.options
                          .map(
                            (option) => DropdownMenuItem(
                              value: option.selection,
                              child: Text(option.label),
                            ),
                          )
                          .toList(),
                      onChanged: (value) =>
                          setState(() => _selectedRoleOption = value),
                    ),
                    if (_selectedRoleOption == 'custom') ...[
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _customRoleController,
                        maxLength: 60,
                        textCapitalization: TextCapitalization.sentences,
                        decoration: const InputDecoration(
                          labelText: 'Nome da função',
                          hintText: 'Ex.: Recepcionista, Faturamento...',
                          prefixIcon: Icon(Icons.sell_outlined),
                          border: OutlineInputBorder(),
                        ),
                        validator: (value) {
                          if (_selectedRoleOption != 'custom') return null;
                          if (value == null || value.trim().isEmpty) {
                            return 'Digite o nome da função';
                          }
                          return null;
                        },
                      ),
                    ],
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _isCreating ? null : _sendInvitation,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                        ),
                        child: _isCreating
                            ? const SizedBox(
                                height: 20,
                                width: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  valueColor: AlwaysStoppedAnimation(
                                    Colors.white,
                                  ),
                                ),
                              )
                            : const Text(
                                'Enviar Convite',
                                style: TextStyle(color: Colors.white),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),

            // Pending Invitations List
            const Text(
              'Convites Pendentes',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            invitationsAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (err, st) => Text(ErrorCatalog.messageFor(err)),
              data: (invitations) {
                if (invitations.isEmpty) {
                  return Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 32),
                      child: Column(
                        children: [
                          Icon(
                            FontAwesomeIcons.envelopeOpen,
                            size: 48,
                            color: Colors.grey[300],
                          ),
                          const SizedBox(height: 12),
                          Text(
                            'Sem convites pendentes',
                            style: TextStyle(
                              color: Colors.grey[600],
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }

                return Column(
                  children: List.generate(invitations.length, (index) {
                    final invitation = invitations[index];
                    final email = invitation['email'] ?? 'unknown';
                    final role = staffRoleDisplayLabel(
                      invitation['role'] as String? ?? 'unknown',
                      roleLabel: invitation['roleLabel'] as String?,
                    );

                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: Colors.grey.shade200),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            FontAwesomeIcons.envelope,
                            color: Colors.orange,
                            size: 18,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  email,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    fontSize: 13,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  role,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: Colors.grey[600],
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Icon(
                            FontAwesomeIcons.clock,
                            color: Colors.amber,
                            size: 16,
                          ),
                        ],
                      ),
                    );
                  }),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
