import 'package:flutter/material.dart';

Future<String?> showEditContactEmailDialog(
  BuildContext context, {
  required String title,
  required String currentEmail,
  bool allowEmpty = false,
}) async {
  final controller = TextEditingController(text: currentEmail);
  final formKey = GlobalKey<FormState>();
  try {
    return await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(title),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: controller,
                autofocus: true,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'E-mail de contato',
                  helperText: 'Esta alteração não muda o e-mail de login.',
                ),
                validator: (value) {
                  final email = value?.trim() ?? '';
                  if (email.isEmpty && allowEmpty) return null;
                  if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
                    return 'Informe um e-mail válido.';
                  }
                  return null;
                },
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () {
              if (formKey.currentState!.validate()) {
                Navigator.pop(dialogContext, controller.text.trim());
              }
            },
            child: const Text('Salvar'),
          ),
        ],
      ),
    );
  } finally {
    controller.dispose();
  }
}
