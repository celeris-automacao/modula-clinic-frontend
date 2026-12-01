import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/domain_models.dart';
import '../../../shared/providers/clinical_providers.dart';
import '../../../shared/utils/brazilian_date.dart';
import '../../../shared/utils/cpf.dart';

class CreatePatientScreen extends ConsumerStatefulWidget {
  const CreatePatientScreen({super.key});

  @override
  ConsumerState<CreatePatientScreen> createState() =>
      _CreatePatientScreenState();
}

class _CreatePatientScreenState extends ConsumerState<CreatePatientScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _documentController = TextEditingController();
  final _birthDateController = TextEditingController();

  // Address fields
  final _zipCodeController = TextEditingController();
  final _streetController = TextEditingController();
  final _numberController = TextEditingController();
  final _neighborhoodController = TextEditingController();
  final _cityController = TextEditingController();
  final _stateController = TextEditingController();

  String? _selectedGender;
  bool _isLoading = false;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _documentController.dispose();
    _birthDateController.dispose();
    _zipCodeController.dispose();
    _streetController.dispose();
    _numberController.dispose();
    _neighborhoodController.dispose();
    _cityController.dispose();
    _stateController.dispose();
    super.dispose();
  }

  Future<void> _submitForm() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isLoading = true);

    try {
      final hasAddress = [
        _zipCodeController,
        _streetController,
        _numberController,
        _neighborhoodController,
        _cityController,
        _stateController,
      ].any((controller) => controller.text.trim().isNotEmpty);
      final birthDate = _birthDateController.text.trim().isEmpty
          ? null
          : parseBrazilianDate(_birthDateController.text.trim());

      final patient = PatientModel(
        id: '',
        supabaseId: '',
        name: _nameController.text.trim(),
        email: _emailController.text.trim(),
        phone: _phoneController.text.trim(),
        document: normalizeCpf(_documentController.text),
        gender: _selectedGender ?? 'OTHER',
        birthDate: birthDate == null ? '' : toApiDate(birthDate),
        address: hasAddress
            ? AddressModel(
                zipCode: _zipCodeController.text.trim(),
                street: _streetController.text.trim(),
                number: _numberController.text.trim(),
                neighborhood: _neighborhoodController.text.trim(),
                city: _cityController.text.trim(),
                state: _stateController.text.trim(),
                country: 'BR',
              )
            : null,
        createdAt: DateTime.now(),
      );

      await ref.read(clinicalRepositoryProvider).createPatient(patient);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Paciente criado com sucesso!'),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.of(context).pop();
        ref.invalidate(patientsProvider);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text(
              'Não foi possível cadastrar o paciente. Verifique os dados e tente novamente.',
            ),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _selectDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(2000),
      firstDate: DateTime(1900),
      lastDate: DateTime.now(),
    );
    if (picked != null) {
      _birthDateController.text = toBrazilianDate(picked);
    }
  }

  String toBrazilianDate(DateTime date) =>
      '${date.day.toString().padLeft(2, '0')}/'
      '${date.month.toString().padLeft(2, '0')}/'
      '${date.year.toString().padLeft(4, '0')}';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Novo Paciente'),
        centerTitle: true,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildSectionTitle('Informações Pessoais'),
              const SizedBox(height: 12),

              // Name
              _buildTextFormField(
                controller: _nameController,
                label: 'Nome Completo',
                icon: FontAwesomeIcons.user,
                validator: (value) =>
                    value?.isEmpty ?? true ? 'Nome é obrigatório' : null,
              ),
              const SizedBox(height: 12),

              // Email
              _buildTextFormField(
                controller: _emailController,
                label: 'Email',
                icon: FontAwesomeIcons.envelope,
                keyboardType: TextInputType.emailAddress,
                validator: (value) {
                  if (value?.isEmpty ?? true) return 'Email é obrigatório';
                  if (!RegExp(
                    r'^[^@\s]+@[^@\s]+\.[^@\s]+$',
                  ).hasMatch(value!.trim())) {
                    return 'Email inválido';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),

              // Phone
              _buildTextFormField(
                controller: _phoneController,
                label: 'Telefone',
                icon: FontAwesomeIcons.phone,
                keyboardType: TextInputType.phone,
                validator: (value) {
                  final digits = value?.replaceAll(RegExp(r'\D'), '') ?? '';
                  return digits.length < 10 || digits.length > 13
                      ? 'Informe um telefone válido'
                      : null;
                },
              ),
              const SizedBox(height: 12),

              // Document
              _buildTextFormField(
                controller: _documentController,
                label: 'CPF',
                icon: FontAwesomeIcons.idCard,
                keyboardType: TextInputType.number,
                inputFormatters: const [CpfInputFormatter()],
                validator: (value) =>
                    isValidCpf(value ?? '') ? null : 'Informe um CPF válido',
              ),
              const SizedBox(height: 12),

              // Gender
              _buildFieldLabel('Gênero'),
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: Colors.grey.shade300),
                  borderRadius: BorderRadius.circular(12),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: DropdownButton<String>(
                  isExpanded: true,
                  value: _selectedGender,
                  underline: const SizedBox(),
                  hint: const Text('Selecione o gênero'),
                  items: ['MALE', 'FEMALE', 'OTHER']
                      .map(
                        (gender) => DropdownMenuItem(
                          value: gender,
                          child: Text(
                            gender == 'MALE'
                                ? 'Masculino'
                                : gender == 'FEMALE'
                                ? 'Feminino'
                                : 'Outro',
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: (value) => setState(() => _selectedGender = value),
                ),
              ),
              const SizedBox(height: 12),

              // Birth date
              _buildTextFormField(
                controller: _birthDateController,
                label: 'Data de Nascimento (DD/MM/AAAA)',
                icon: FontAwesomeIcons.calendar,
                keyboardType: TextInputType.datetime,
                suffixIcon: IconButton(
                  tooltip: 'Escolher data no calendário',
                  icon: const Icon(Icons.calendar_month),
                  onPressed: _selectDate,
                ),
                inputFormatters: const [BrazilianDateInputFormatter()],
                validator: (value) => value == null || value.isEmpty
                    ? null
                    : parseBrazilianDate(value) == null
                    ? 'Informe uma data válida, não futura'
                    : null,
              ),
              const SizedBox(height: 24),

              _buildSectionTitle('Endereço'),
              const SizedBox(height: 12),

              // Address
              _buildTextFormField(
                controller: _zipCodeController,
                label: 'CEP',
                icon: FontAwesomeIcons.mapPin,
              ),
              const SizedBox(height: 12),

              _buildTextFormField(
                controller: _streetController,
                label: 'Rua',
                icon: FontAwesomeIcons.road,
              ),
              const SizedBox(height: 12),

              Row(
                spacing: 12,
                children: [
                  Expanded(
                    flex: 2,
                    child: _buildTextFormField(
                      controller: _numberController,
                      label: 'Número',
                      icon: FontAwesomeIcons.hashtag,
                    ),
                  ),
                  Expanded(
                    flex: 2,
                    child: _buildTextFormField(
                      controller: _neighborhoodController,
                      label: 'Bairro',
                      icon: FontAwesomeIcons.map,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              Row(
                spacing: 12,
                children: [
                  Expanded(
                    child: _buildTextFormField(
                      controller: _cityController,
                      label: 'Cidade',
                      icon: FontAwesomeIcons.building,
                    ),
                  ),
                  SizedBox(
                    width: 100,
                    child: _buildTextFormField(
                      controller: _stateController,
                      label: 'Estado',
                      icon: FontAwesomeIcons.locationDot,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 32),

              // Submit button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _isLoading ? null : _submitForm,
                  icon: _isLoading
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            valueColor: AlwaysStoppedAnimation<Color>(
                              Colors.white,
                            ),
                          ),
                        )
                      : const Icon(FontAwesomeIcons.check),
                  label: Text(_isLoading ? 'Criando...' : 'Criar Paciente'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(
        fontSize: 16,
        fontWeight: FontWeight.bold,
        color: Colors.black87,
      ),
    );
  }

  Widget _buildFieldLabel(String label) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(
        label,
        style: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.bold,
          color: Colors.black87,
        ),
      ),
    );
  }

  Widget _buildTextFormField({
    required TextEditingController controller,
    required String label,
    required IconData icon,
    TextInputType keyboardType = TextInputType.text,
    String? Function(String?)? validator,
    List<TextInputFormatter>? inputFormatters,
    bool readOnly = false,
    Widget? suffixIcon,
  }) {
    return TextFormField(
      controller: controller,
      keyboardType: keyboardType,
      readOnly: readOnly,
      inputFormatters: inputFormatters,
      decoration: InputDecoration(
        labelText: label,
        prefixIcon: Padding(
          padding: const EdgeInsets.only(left: 12, right: 16),
          child: Icon(icon, color: AppColors.primary),
        ),
        prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
        suffixIcon: suffixIcon,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: Colors.grey.shade300),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AppColors.primary, width: 2),
        ),
      ),
      validator: validator,
    );
  }
}
