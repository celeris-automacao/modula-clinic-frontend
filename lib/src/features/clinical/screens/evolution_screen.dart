import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/models/record_model.dart';
import '../widgets/bio_radar_chart.dart';
import '../widgets/weight_line_chart.dart';
import '../widgets/diagnosis_card.dart';
import '../widgets/weight_input_sheet.dart';
import '../../../shared/providers/clinical_providers.dart';

class EvolutionScreen extends ConsumerStatefulWidget {
  const EvolutionScreen({super.key});

  @override
  ConsumerState<EvolutionScreen> createState() => _EvolutionScreenState();
}

class _EvolutionScreenState extends ConsumerState<EvolutionScreen> {
  int _selectedIndex = 2; // Começa em JAN
  final double _patientHeight = 1.61; // Altura fixa da paciente

  @override
  void initState() {
    super.initState();
    // Warm up the cache by fetching records
    Future.microtask(() async {
      try {
        await ref.read(clinicalRepositoryProvider).getMyRecords();
      } catch (e) {
        // ignore errors for now
      }
    });
  }

  // Adicionei o campo "weight" (peso) para calcular o IMC dinamicamente
  final List<Map<String, dynamic>> _historyData = [
    {
      "month": "NOV",
      "label": "Início",
      "weight": 82.0, // Peso da época
      "stats": RecordModel(id: 'm1', patientId: 'mock', weight: 82.0, skeletalMuscleMass: 28.0, bodyFatMass: 32.0, percentBodyFat: 32.0, visceralFatLevel: 12, basalMetabolicRate: 1500, createdAt: DateTime.now()),
      "changes": {"muscle": "+0.0", "fat": "0.0%"}
    },
    {
      "month": "DEZ",
      "label": "Retorno",
      "weight": 79.5,
      "stats": RecordModel(id: 'm2', patientId: 'mock', weight: 79.5, skeletalMuscleMass: 29.5, bodyFatMass: 28.0, percentBodyFat: 28.0, visceralFatLevel: 10, basalMetabolicRate: 1550, createdAt: DateTime.now()),
      "changes": {"muscle": "+1.5kg", "fat": "-4.0%"}
    },
    {
      "month": "JAN",
      "label": "Atual",
      "weight": 77.0,
      "stats": RecordModel(id: 'm3', patientId: 'mock', weight: 77.0, skeletalMuscleMass: 32.5, bodyFatMass: 24.5, percentBodyFat: 24.5, visceralFatLevel: 6, basalMetabolicRate: 1650, createdAt: DateTime.now()),
      "changes": {"muscle": "+3.0kg", "fat": "-7.5%"}
    }
  ];

  // Função para calcular IMC e Cor
  Map<String, dynamic> _calculateIMC(double weight) {
    double imc = weight / (_patientHeight * _patientHeight);
    String status = "";
    Color color = Colors.green;

    if (imc < 18.5) {
      status = "Abaixo do Peso";
      color = Colors.blue;
    } else if (imc < 24.9) {
      status = "Normal";
      color = AppColors.success;
    } else if (imc < 29.9) {
      status = "Sobrepeso";
      color = Colors.orange;
    } else {
      status = "Obesidade";
      color = AppColors.danger;
    }

    return {"value": imc.toStringAsFixed(1), "status": status, "color": color};
  }

  @override
  Widget build(BuildContext context) {
    final currentData = _historyData[_selectedIndex];
    final RecordModel stats = currentData['stats'];
    final Map<String, String> changes = currentData['changes'];
    final double currentWeight = currentData['weight'];
    
    // Calcula o IMC para o mês selecionado
    final imcData = _calculateIMC(currentWeight);

    final previousStats = _selectedIndex > 0 
        ? _historyData[_selectedIndex - 1]['stats'] as RecordModel 
        : null;

    return Scaffold(
      backgroundColor: AppColors.lightBackground,
      appBar: AppBar(
        title: const Text("Prontuário Digital", style: TextStyle(color: Colors.black, fontWeight: FontWeight.bold)),
        backgroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          showModalBottomSheet(
            context: context,
            isScrollControlled: true,
            backgroundColor: Colors.transparent,
            builder: (context) => const WeightInputSheet(),
          );
        },
        backgroundColor: AppColors.primary,
        elevation: 4,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text("Registrar Peso", style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
      ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            const SizedBox(height: 10),

            // 1. CARD DE PERFIL
            _buildPatientProfile(),

            const SizedBox(height: 20),
            
            // 2. SELETOR DE MESES
            _buildMonthSelector(),
            
            const SizedBox(height: 20),
            
            // 3. GRÁFICO RADAR + IMC INTEGRADO
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16),
              padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 20, offset: const Offset(0, 10))
                ],
              ),
              child: Column(
                children: [
                  // Cabeçalho com Título e IMC
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text("Análise Corporal", 
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.black87)),
                      
                      // Badge do IMC
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: (imcData['color'] as Color).withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: (imcData['color'] as Color).withValues(alpha: 0.3))
                        ),
                        child: Row(
                          children: [
                            Text("IMC ${imcData['value']}", 
                              style: TextStyle(fontWeight: FontWeight.bold, color: imcData['color'], fontSize: 12)),
                            const SizedBox(width: 5),
                            Icon(Icons.circle, size: 6, color: imcData['color']),
                          ],
                        ),
                      )
                    ],
                  ),
                  
                  const SizedBox(height: 5),
                  // Subtítulo do status
                  Align(
                    alignment: Alignment.centerRight,
                    child: Text(
                      imcData['status'],
                      style: TextStyle(fontSize: 10, color: Colors.grey[600], fontWeight: FontWeight.w500),
                    ),
                  ),

                  const SizedBox(height: 10),

                  // O Gráfico
                  BioRadarChart(
                    currentData: stats, 
                    previousData: previousStats
                  ),
                  
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _buildLegendItem("Selecionado (${currentData['month']})", AppColors.primary),
                      if (previousStats != null) ...[
                        const SizedBox(width: 20),
                        _buildLegendItem("Anterior", Colors.grey),
                      ]
                    ],
                  )
                ],
              ),
            ),
            
            const SizedBox(height: 20),
            
            // 4. CARDS RPG
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                children: [
                  _buildStatCard("FOR", "Massa Magra", "${stats.skeletalMuscleMass} kg", changes['muscle']!, Colors.blue),
                  const SizedBox(width: 10),
                  _buildStatCard("AGI", "Gordura", "${stats.percentBodyFat} %", changes['fat']!, Colors.orange),
                ],
              ),
            ),
            
            const SizedBox(height: 30),

            // 5. GRÁFICO DE PESO
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text("Histórico de Peso (8 Semanas)", 
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.black87)),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [
                        BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))
                      ],
                    ),
                    child: const WeightLineChart(), 
                  ),
                ],
              ),
            ),

            const SizedBox(height: 20),

            // 6. DIAGNÓSTICO METABÓLICO
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: const DiagnosisCard(),
            ),

            const SizedBox(height: 20),
            _buildDoctorNote(),

            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }

  // --- WIDGETS AUXILIARES ---

  Widget _buildPatientProfile() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: const Border(
          left: BorderSide(color: AppColors.primary, width: 4),
        ),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))
        ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 24,
                backgroundColor: AppColors.primary.withValues(alpha: 0.1),
                child: const Text("NA", style: TextStyle(color: AppColors.primary, fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 15),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text("NAYARA", style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    Row(
                      children: const [
                        Icon(FontAwesomeIcons.venus, size: 12, color: Colors.pinkAccent),
                        SizedBox(width: 4),
                        Text("Mulher", style: TextStyle(color: Colors.grey, fontSize: 12)),
                        SizedBox(width: 10),
                        Icon(FontAwesomeIcons.cakeCandles, size: 12, color: Colors.grey),
                        SizedBox(width: 4),
                        Text("25 Anos", style: TextStyle(color: Colors.grey, fontSize: 12)),
                      ],
                    )
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: const [
                  Text("Início", style: TextStyle(fontSize: 10, color: Colors.grey)),
                  Text("29/01/2017", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                ],
              )
            ],
          ),
          const SizedBox(height: 15),
          const Divider(height: 1),
          const SizedBox(height: 15),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _buildProfileStat(FontAwesomeIcons.rulerVertical, "Altura", "1.61m"),
              _buildProfileStat(FontAwesomeIcons.calendarDay, "Nasc.", "15/05/1991"),
              _buildProfileStat(FontAwesomeIcons.weightScale, "Peso Inicial", "71.2kg"),
            ],
          )
        ],
      ),
    );
  }

  Widget _buildProfileStat(IconData icon, String label, String value) {
    return Row(
      children: [
        Icon(icon, size: 14, color: Colors.grey[400]),
        const SizedBox(width: 6),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey)),
            Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.black87)),
          ],
        )
      ],
    );
  }

  Widget _buildMonthSelector() {
    return Container(
      height: 50,
      margin: const EdgeInsets.symmetric(horizontal: 16),
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _historyData.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, index) {
          final isSelected = index == _selectedIndex;
          return GestureDetector(
            onTap: () => setState(() => _selectedIndex = index),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 300),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 10),
              decoration: BoxDecoration(
                color: isSelected ? AppColors.primary : Colors.white,
                borderRadius: BorderRadius.circular(25),
                border: Border.all(color: isSelected ? AppColors.primary : Colors.grey.shade300),
                boxShadow: isSelected ? [BoxShadow(color: AppColors.primary.withValues(alpha: 0.4), blurRadius: 8, offset: const Offset(0, 4))] : [],
              ),
              child: Center(
                child: Text(
                  _historyData[index]['month'],
                  style: TextStyle(color: isSelected ? Colors.white : Colors.grey, fontWeight: FontWeight.bold),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildLegendItem(String label, Color color) {
    return Row(
      children: [
        CircleAvatar(radius: 5, backgroundColor: color),
        const SizedBox(width: 5),
        Text(label, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
      ],
    );
  }

  Widget _buildStatCard(String rpgStat, String label, String value, String badgeValue, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(15),
          border: Border.all(color: Colors.grey.shade100),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(rpgStat, style: TextStyle(color: color, fontWeight: FontWeight.bold)),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: badgeValue.contains('+') || badgeValue.contains('-') ? AppColors.success.withValues(alpha: 0.1) : Colors.grey[100],
                    borderRadius: BorderRadius.circular(4)
                  ),
                  child: Text(badgeValue, style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: badgeValue.contains('+') || badgeValue.contains('-') ? AppColors.success : Colors.grey)),
                )
              ],
            ),
            const SizedBox(height: 10),
            Text(value, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
            Text(label, style: TextStyle(color: Colors.grey[600], fontSize: 12)),
          ],
        ),
      ),
    );
  }

  Widget _buildDoctorNote() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF9C4),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFFBC02D).withValues(alpha: 0.5)),
      ),
      child: Row(
        children: [
          const Icon(Icons.edit_note, color: Color(0xFFF57F17), size: 30),
          const SizedBox(width: 15),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Text("Nota da Nutri:", style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFFF57F17))),
                SizedBox(height: 4),
                Text("\"Se der fome à tarde: Pipoca (4 colheres de sopa de milho) sem ser de microondas.\"", style: TextStyle(fontStyle: FontStyle.italic, color: Colors.black87)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

