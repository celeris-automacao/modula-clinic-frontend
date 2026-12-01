import 'package:flutter/material.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import '../../../core/theme/app_colors.dart';

class DiagnosisCard extends StatelessWidget {
  const DiagnosisCard({super.key});

  @override
  Widget build(BuildContext context) {
    // DADOS REAIS EXTRAÍDOS DA FOTO (InBody)
    const double imc = 27.5;
    const double pgc = 40.0; // % de Gordura
    const double rcq = 0.96; // Relação Cintura-Quadril
    const double fatControl = -15.7; // Precisa perder
    
    // CORREÇÃO: Removemos o "+" daqui. O número é apenas 0.2.
    const double muscleControl = 0.2; 

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            "Diagnóstico Metabólico",
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.black87),
          ),
          const SizedBox(height: 20),

          // 1. GRID DE MÉTRICAS (IMC, PGC, RCQ)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _buildMetric("IMC", "$imc", "kg/m²", Colors.orange, "Sobrepeso"),
              _buildVerticalDivider(),
              _buildMetric("Gordura", "$pgc", "%", Colors.red, "Alta"), 
              _buildVerticalDivider(),
              _buildMetric("RCQ", "$rcq", "", Colors.orange, "Risco"),
            ],
          ),

          const SizedBox(height: 20),
          const Divider(),
          const SizedBox(height: 15),

          // 2. O ALVO (CONTROLE MÚSCULO-GORDURA)
          const Text(
            "Meta Clínica (Para Normalidade)",
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: Colors.grey),
          ),
          const SizedBox(height: 15),
          
          // Meta de Gordura (O Monstro)
          _buildControlRow(
            icon: FontAwesomeIcons.fire,
            label: "Queimar Gordura",
            value: "${fatControl}kg", // -15.7kg
            color: AppColors.danger,
            description: "Equivalente a 120.890 kcal", // 15.7 * 7700
          ),
          
          const SizedBox(height: 15),

          // Meta de Músculo
          _buildControlRow(
            icon: FontAwesomeIcons.dumbbell,
            label: "Ganhar Músculo",
            // O "+" entra aqui visualmente como texto
            value: "+${muscleControl}kg", 
            color: AppColors.primary,
            description: "Foco em proteína e força",
          ),
        ],
      ),
    );
  }

  Widget _buildControlRow({
    required IconData icon, 
    required String label, 
    required String value, 
    required Color color,
    required String description
  }) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: color, size: 20),
        ),
        const SizedBox(width: 15),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
              Text(description, style: const TextStyle(fontSize: 12, color: Colors.grey)),
            ],
          ),
        ),
        Text(
          value, 
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: color)
        ),
      ],
    );
  }

  Widget _buildMetric(String title, String value, String unit, Color statusColor, String statusText) {
    return Column(
      children: [
        Text(title, style: const TextStyle(color: Colors.grey, fontSize: 12, fontWeight: FontWeight.bold)),
        const SizedBox(height: 5),
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
            if (unit.isNotEmpty)
              Text(unit, style: const TextStyle(fontSize: 12, color: Colors.grey, height: 2)),
          ],
        ),
        const SizedBox(height: 5),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
          decoration: BoxDecoration(
            color: statusColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(4),
          ),
          child: Text(
            statusText,
            style: TextStyle(color: statusColor, fontSize: 10, fontWeight: FontWeight.bold),
          ),
        )
      ],
    );
  }

  Widget _buildVerticalDivider() {
    return Container(
      height: 40,
      width: 1,
      color: Colors.grey[200],
    );
  }
}
