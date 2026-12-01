// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:iclinic_front/main.dart';

void main() {
  testWidgets('portal da clínica exibe o formulário de acesso do owner', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const ProviderScope(child: HealthQuestApp()));
    await tester.pump();

    expect(find.text('Portal da Clínica'), findsOneWidget);
    expect(find.text('Bem-vindo ao sistema'), findsOneWidget);
    expect(find.text('Email profissional'), findsOneWidget);
    expect(find.byType(FilledButton), findsOneWidget);
    expect(find.byType(TextField), findsNWidgets(2));
    expect(find.text('HealthQuest'), findsNothing);
    expect(find.text('Modula Clinic'), findsOneWidget);

    await tester.tap(find.text('Preencher acesso de demonstração do owner'));
    await tester.pump();

    final fields = tester
        .widgetList<TextField>(find.byType(TextField))
        .toList();
    expect(fields[0].controller?.text, 'owner@clinica.com');
    expect(fields[1].controller?.text, '123456');
  });

  testWidgets('configuração ausente não deixa o aplicativo em branco', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const AppConfigurationScreen());

    expect(find.text('Configuração necessária'), findsOneWidget);
    expect(find.textContaining('SUPABASE_URL'), findsOneWidget);
  });
}
