import React, { useMemo, useState } from "react";
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import {
  getGetMyTreatmentsQueryKey,
  useGetMe,
  useGetMyTreatments,
  useGetUnreadGoalCount,
  useListCheckIns,
  useListExerciseEntries,
  useListPatientMaterials,
  useListWaterEntries,
} from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTodayDate } from "@/hooks/useDateChangeWatcher";
import { WorkspaceContainer } from "@/components/treatment/WorkspaceContainer";
import { TreatmentHeader } from "@/components/treatment/TreatmentHeader";
import { TreatmentSection } from "@/components/treatment/TreatmentSection";
import { TreatmentEmptyState } from "@/components/treatment/TreatmentEmptyState";
import { QuickAction } from "@/components/treatment/QuickAction";
import { DailyMissionCard, MissionItem } from "@/components/treatment/DailyMission";

export type WorkspaceSection =
  | "today"
  | "goals"
  | "tasks"
  | "appointments"
  | "questionnaires"
  | "materials"
  | "messages"
  | "team"
  | "progress"
  | "history";

const SECTION_LABELS: Array<{ key: WorkspaceSection; label: string }> = [
  { key: "today", label: "Hoje" },
  { key: "goals", label: "Objetivos" },
  { key: "tasks", label: "Tarefas" },
  { key: "appointments", label: "Consultas" },
  { key: "questionnaires", label: "Questionários" },
  { key: "materials", label: "Materiais" },
  { key: "messages", label: "Mensagens" },
  { key: "team", label: "Equipe" },
  { key: "progress", label: "Evolução" },
  { key: "history", label: "Histórico" },
];

type MissionStatus = "pending" | "done";

type MissionItemData = {
  id: string;
  type: string;
  source: string;
  treatment: string;
  priority: number;
  status: MissionStatus;
  action: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  description: string;
  navigateTo?: string;
  badge?: string;
};

function sortMissionItems(items: MissionItemData[]) {
  return [...items].sort((left, right) => left.priority - right.priority || left.id.localeCompare(right.id));
}

function buildMissionItems(params: {
  treatmentName: string;
  hasWater: boolean;
  hasExercise: boolean;
  hasCheckIn: boolean;
  unreadGoals: number;
  materialsCount: number;
}): MissionItemData[] {
  const items: MissionItemData[] = [];

  items.push({
    id: "check-in-today",
    type: "check-in",
    source: "check-ins",
    treatment: params.treatmentName,
    priority: 1,
    status: params.hasCheckIn ? "done" : "pending",
    action: params.hasCheckIn ? "Ver check-in" : "Abrir check-in",
    icon: "activity",
    description: params.hasCheckIn ? "O check-in de hoje já foi concluído." : "Registrar o check-in de hoje no tratamento atual.",
    navigateTo: params.hasCheckIn ? "/(tabs)/history" : "/log-checkin",
    badge: params.hasCheckIn ? "Concluída" : undefined,
  });

  if (!params.hasWater) {
    items.push({
      id: "water-today",
      type: "hydration",
      source: "water",
      treatment: params.treatmentName,
      priority: 2,
      status: "pending",
      action: "Registrar água",
      icon: "droplet",
      description: "Acompanhar a hidratação de hoje.",
      navigateTo: "/log-water",
    });
  }

  if (!params.hasExercise) {
    items.push({
      id: "exercise-today",
      type: "movement",
      source: "exercise",
      treatment: params.treatmentName,
      priority: 3,
      status: "pending",
      action: "Registrar exercício",
      icon: "activity",
      description: "Adicionar a atividade física do dia.",
      navigateTo: "/log-exercise",
    });
  }

  if (params.unreadGoals > 0) {
    items.push({
      id: "goals-review",
      type: "goals",
      source: "goals",
      treatment: params.treatmentName,
      priority: 4,
      status: "pending",
      action: "Abrir objetivos",
      icon: "flag",
      description: `Há ${params.unreadGoals} objetivo(s) para conferir neste tratamento.`,
      navigateTo: "/goals",
      badge: `${params.unreadGoals} novo(s)`,
    });
  }

  if (params.materialsCount > 0) {
    items.push({
      id: "materials-review",
      type: "material",
      source: "materials",
      treatment: params.treatmentName,
      priority: 7,
      status: "pending",
      action: "Ver materiais",
      icon: "book-open",
      description: `${params.materialsCount} material(is) disponível(is) para este tratamento.`,
      navigateTo: "/(tabs)/materials",
    });
  }

  if (items.length === 0) {
    items.push({
      id: "no-mission",
      type: "empty",
      source: "workspace",
      treatment: params.treatmentName,
      priority: 99,
      status: "done",
      action: "Nenhuma ação pendente",
      icon: "check-circle",
      description: "Nenhuma missão ativa foi encontrada para hoje.",
      badge: "Tudo concluído",
    });
  }

  return sortMissionItems(items);
}

export default function TreatmentDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const today = useTodayDate();
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId?: string }>();
  const enrollmentIdNumber = enrollmentId ? Number(enrollmentId) : NaN;
  const [activeSection, setActiveSection] = useState<WorkspaceSection>("today");

  const { data: me } = useGetMe();
  const patientId = me?.patientId ?? 0;
  const missionEnabled = !!me && me.role === "patient" && patientId > 0;

  const { data, isLoading, isError } = useGetMyTreatments({ query: { queryKey: getGetMyTreatmentsQueryKey() } });

  const treatment = useMemo(() => {
    if (!data || Number.isNaN(enrollmentIdNumber)) return null;
    for (const clinic of data.clinics) {
      const found = clinic.treatments.find((item) => item.enrollmentId === enrollmentIdNumber);
      if (found) return { clinic, treatment: found };
    }
    return null;
  }, [data, enrollmentIdNumber]);

  const { data: waterEntries, isLoading: waterLoading } = useListWaterEntries(
    { date: today },
    { query: { enabled: missionEnabled, queryKey: ["mission-water", enrollmentIdNumber, today] } }
  );
  const { data: exerciseEntries, isLoading: exerciseLoading } = useListExerciseEntries(
    { date: today },
    { query: { enabled: missionEnabled, queryKey: ["mission-exercise", enrollmentIdNumber, today] } }
  );
  const { data: checkIns, isLoading: checkInLoading } = useListCheckIns(
    { patientId, limit: 7 },
    { query: { enabled: missionEnabled, queryKey: ["mission-checkins", enrollmentIdNumber] } }
  );
  const { data: materials = [], isLoading: materialsLoading } = useListPatientMaterials(patientId);
  const { data: unreadGoals } = useGetUnreadGoalCount({
    query: { enabled: missionEnabled, queryKey: ["mission-unread-goals", enrollmentIdNumber] },
  });

  if (isLoading) {
    return (
      <WorkspaceContainer colors={colors} insetsTop={insets.top}>
        <View testID="treatment-workspace-loading" style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </WorkspaceContainer>
    );
  }

  if (isError || !treatment) {
    return (
      <WorkspaceContainer colors={colors} insetsTop={insets.top}>
        <View style={{ flex: 1, justifyContent: "center" }}>
          <TreatmentEmptyState
            title="Tratamento não encontrado"
            description="Não conseguimos localizar esse tratamento na sua lista atual."
            actionLabel="Voltar"
            onAction={() => router.back()}
            colors={colors}
            icon="alert-circle"
          />
        </View>
      </WorkspaceContainer>
    );
  }

  const { clinic, treatment: item } = treatment;
  const treatmentStatus = String(item.status);
  const progress = treatmentStatus === "completed" ? 100 : treatmentStatus === "cancelled" ? 0 : 28;

  const missionItems = useMemo(
    () =>
      buildMissionItems({
        treatmentName: item.packageName,
        hasWater: (waterEntries?.length ?? 0) > 0,
        hasExercise: (exerciseEntries?.length ?? 0) > 0,
        hasCheckIn: (checkIns?.length ?? 0) > 0,
        unreadGoals: unreadGoals?.count ?? 0,
        materialsCount: materials.length,
      }),
    [checkIns?.length, exerciseEntries?.length, item.packageName, materials.length, unreadGoals?.count, waterEntries?.length]
  );

  const missionCompletedCount = missionItems.filter((entry) => entry.status === "done").length;
  const missionTotalCount = missionItems.length;
  const missionLoading = waterLoading || exerciseLoading || checkInLoading || materialsLoading;

  return (
    <WorkspaceContainer colors={colors} insetsTop={insets.top}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 }}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="arrow-left" size={20} color={colors.foreground} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>Espaço do Tratamento</Text>
              <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground }}>Meu Tratamento</Text>
            </View>
            {clinic.clinicLogoUrl ? <Image source={{ uri: clinic.clinicLogoUrl }} style={{ width: 40, height: 40, borderRadius: 12 }} /> : null}
          </View>

          <TreatmentHeader
            colors={colors}
            treatmentName={item.packageName}
            clinicName={clinic.clinicName}
            teamMembers={item.doctors.map((doctor) => doctor.doctorName)}
            progressPercent={progress}
            status={treatmentStatus}
          />

          <DailyMissionCard
            colors={colors}
            title="Missão do Dia"
            subtitle="O que preciso fazer hoje?"
            loading={missionLoading}
            empty={missionItems.length === 0}
            completedCount={missionCompletedCount}
            totalCount={missionTotalCount}
          >
            {sortMissionItems(missionItems).map((mission) => (
              <MissionItem
                key={mission.id}
                colors={colors}
                title={mission.action}
                description={mission.description}
                icon={mission.icon}
                status={mission.status}
                badge={mission.badge}
                onPress={() => mission.navigateTo && router.push(mission.navigateTo as any)}
              />
            ))}
          </DailyMissionCard>

          <View style={{ marginTop: 14, gap: 8 }}>
            {SECTION_LABELS.map((section) => (
              <TouchableOpacity
                key={section.key}
                onPress={() => setActiveSection(section.key)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: activeSection === section.key ? colors.primary : colors.border,
                  backgroundColor: activeSection === section.key ? colors.primary : colors.card,
                }}
              >
                <Text
                  style={{
                    textAlign: "center",
                    fontSize: 13,
                    fontFamily: "Inter_600SemiBold",
                    color: activeSection === section.key ? "#fff" : colors.foreground,
                  }}
                >
                  {section.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {activeSection === "today" ? (
            <TreatmentSection title="Hoje" subtitle="Agregador automático das atividades do tratamento." colors={colors}>
              <TreatmentEmptyState
                title="Missão orientada pelo protocolo"
                description="A missão combina módulos existentes e mostra apenas o que faz sentido para o tratamento atual."
                colors={colors}
                icon="star"
              />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                <QuickAction label="Objetivos" icon="target" onPress={() => setActiveSection("goals")} colors={colors} />
                <QuickAction label="Consultas" icon="calendar" onPress={() => setActiveSection("appointments")} colors={colors} />
                <QuickAction label="Questionários" icon="file-text" onPress={() => setActiveSection("questionnaires")} colors={colors} />
              </View>
            </TreatmentSection>
          ) : (
            <TreatmentSection
              title={SECTION_LABELS.find((section) => section.key === activeSection)?.label ?? "Seção"}
              subtitle="Estrutura preparada para as próximas histórias."
              colors={colors}
            >
              <TreatmentEmptyState
                title="Conteúdo em preparação"
                description="Esta área ainda não recebeu dados específicos deste tratamento."
                colors={colors}
                icon="layers"
              />
            </TreatmentSection>
          )}
        </View>
      </ScrollView>
    </WorkspaceContainer>
  );
}
