import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  TextInput,
  Platform,
  Modal,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useListPatients, useListPatientAiSummaries } from "@workspace/api-client-react";
import type { Patient, AiPatientSummaryRecord } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { resolveAvatarUri } from "@/utils/avatarUrl";
import { formatDisplayDate as formatDate } from "@/utils/dateFormat";

export type SummaryType = "semanal" | "mensal" | "personalizado";

export const TYPE_LABELS: Record<SummaryType, string> = {
  semanal: "Semanal",
  mensal: "Mensal",
  personalizado: "Personalizado",
};

export function classifySummaryType(record: AiPatientSummaryRecord): SummaryType {
  if (!record.startDate || !record.endDate) return "personalizado";
  const start = new Date(record.startDate + "T00:00:00Z").getTime();
  const end = new Date(record.endDate + "T00:00:00Z").getTime();
  const days = (end - start) / (1000 * 60 * 60 * 24);
  if (days === 6) return "semanal";
  if (days >= 27 && days <= 31) return "mensal";
  return "personalizado";
}

function formatPeriod(record: AiPatientSummaryRecord): string | null {
  if (record.startDate && record.endDate) {
    return `${formatDate(record.startDate)} – ${formatDate(record.endDate)}`;
  }
  if (record.startDate) return `A partir de ${formatDate(record.startDate)}`;
  if (record.endDate) return `Até ${formatDate(record.endDate)}`;
  return null;
}

function toIsoDate(ddMmYyyy: string): string | null {
  const parts = ddMmYyyy.trim().split("/");
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  if (!dd || !mm || !yyyy || yyyy.length !== 4) return null;
  const iso = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  if (isNaN(Date.parse(iso))) return null;
  return iso;
}

function isoToDisplay(iso: string): string {
  const [yyyy, mm, dd] = iso.split("-");
  return `${dd}/${mm}/${yyyy}`;
}

function summaryMatchesDateRange(
  summary: AiPatientSummaryRecord,
  fromIso: string | null,
  toIso: string | null
): boolean {
  if (!fromIso && !toIso) return true;
  const created = summary.createdAt.slice(0, 10);
  const periodStart = summary.startDate ?? created;
  const periodEnd = summary.endDate ?? created;
  const from = fromIso ?? "0000-01-01";
  const to = toIso ?? "9999-12-31";
  return periodStart <= to && periodEnd >= from;
}

function DatePickerModal({
  visible,
  current,
  onConfirm,
  onClose,
  label,
}: {
  visible: boolean;
  current: string;
  onConfirm: (val: string) => void;
  onClose: () => void;
  label: string;
}) {
  const colors = useColors();
  const [value, setValue] = useState(current);
  const [error, setError] = useState("");

  const handleConfirm = useCallback(() => {
    if (!value.trim()) {
      onConfirm("");
      onClose();
      return;
    }
    const iso = toIsoDate(value);
    if (!iso) {
      setError("Use o formato DD/MM/AAAA");
      return;
    }
    setError("");
    onConfirm(iso);
    onClose();
  }, [value, onConfirm, onClose]);

  const handleOpen = useCallback(() => {
    setValue(current ? isoToDisplay(current) : "");
    setError("");
  }, [current]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={handleOpen}
    >
      <Pressable
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", alignItems: "center" }}
        onPress={onClose}
      >
        <Pressable
          style={{
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 24,
            width: 300,
            gap: 16,
          }}
          onPress={() => {}}
        >
          <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>
            {label}
          </Text>
          <TextInput
            style={{
              borderWidth: 1,
              borderColor: error ? "#ef4444" : colors.border,
              borderRadius: 10,
              paddingHorizontal: 14,
              paddingVertical: 10,
              fontSize: 15,
              fontFamily: "Inter_400Regular",
              color: colors.foreground,
            }}
            placeholder="DD/MM/AAAA"
            placeholderTextColor={colors.mutedForeground}
            value={value}
            onChangeText={(t) => { setValue(t); setError(""); }}
            keyboardType="numeric"
            autoFocus
          />
          {error ? (
            <Text style={{ fontSize: 12, color: "#ef4444", fontFamily: "Inter_400Regular" }}>{error}</Text>
          ) : null}
          <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end" }}>
            <TouchableOpacity
              onPress={onClose}
              style={{ paddingHorizontal: 16, paddingVertical: 8 }}
            >
              <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 14 }}>
                Cancelar
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleConfirm}
              style={{
                backgroundColor: colors.primary,
                borderRadius: 8,
                paddingHorizontal: 16,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 }}>
                OK
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function PatientSummarySection({
  patient,
  forceExpanded,
  dateFrom,
  dateTo,
  typeFilter,
}: {
  patient: Patient;
  forceExpanded: boolean;
  dateFrom: string | null;
  dateTo: string | null;
  typeFilter: SummaryType | null;
}) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const isExpanded = forceExpanded || expanded;

  const { data: summaries, isLoading } = useListPatientAiSummaries(patient.id, {
    query: {
      enabled: isExpanded,
      queryKey: ["/api/patients", patient.id, "ai-summaries"],
    },
  });

  const filteredSummaries = useMemo(() => {
    if (!summaries) return [];
    return summaries.filter((s) => {
      if (!summaryMatchesDateRange(s, dateFrom, dateTo)) return false;
      if (typeFilter && classifySummaryType(s) !== typeFilter) return false;
      return true;
    });
  }, [summaries, dateFrom, dateTo, typeFilter]);

  const initials = patient.name
    ? patient.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "P";
  const avatarUri = resolveAvatarUri(patient.avatarUrl);

  const s = sectionStyles(colors);

  const displaySummaries = forceExpanded ? filteredSummaries : (summaries ?? []);

  return (
    <View style={[s.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TouchableOpacity
        style={s.header}
        onPress={() => !forceExpanded && setExpanded((e) => !e)}
        activeOpacity={forceExpanded ? 1 : 0.75}
      >
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={s.avatar} />
        ) : (
          <View style={[s.avatar, { backgroundColor: colors.primary }]}>
            <Text style={s.initials}>{initials}</Text>
          </View>
        )}
        <View style={s.headerInfo}>
          <Text style={[s.name, { color: colors.foreground }]}>{patient.name}</Text>
          {!isExpanded && (
            <Text style={[s.sub, { color: colors.mutedForeground }]}>
              Toque para ver resumos
            </Text>
          )}
          {isExpanded && !isLoading && (
            <Text style={[s.sub, { color: colors.mutedForeground }]}>
              {displaySummaries.length === 0
                ? "Nenhum resumo encontrado"
                : `${displaySummaries.length} resumo${displaySummaries.length !== 1 ? "s" : ""}`}
            </Text>
          )}
        </View>
        {!forceExpanded && (
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.mutedForeground}
          />
        )}
      </TouchableOpacity>

      {isExpanded && (
        <View style={s.body}>
          {isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
          ) : displaySummaries.length === 0 ? (
            <Text style={[s.empty, { color: colors.mutedForeground }]}>
              Nenhum resumo{forceExpanded && (dateFrom || dateTo || typeFilter) ? " para os filtros selecionados" : " gerado ainda"}.
            </Text>
          ) : (
            displaySummaries.map((summary) => {
              const period = formatPeriod(summary);
              const isOpen = forceExpanded || selectedId === summary.id;
              return (
                <View key={summary.id}>
                  <TouchableOpacity
                    style={s.summaryRow}
                    onPress={() => !forceExpanded && setSelectedId(isOpen ? null : summary.id)}
                    activeOpacity={forceExpanded ? 1 : 0.75}
                  >
                    <View style={s.summaryMeta}>
                      <Text style={[s.summaryDate, { color: colors.mutedForeground }]}>
                        {formatDate(summary.createdAt)}
                      </Text>
                      <View style={[s.periodBadge, { backgroundColor: colors.primary + "20" }]}>
                        <Text style={[s.periodText, { color: colors.primary }]}>
                          {TYPE_LABELS[classifySummaryType(summary)]}
                        </Text>
                      </View>
                      {period && (
                        <View style={[s.periodBadge, { backgroundColor: colors.primary + "20" }]}>
                          <Text style={[s.periodText, { color: colors.primary }]}>
                            {period}
                          </Text>
                        </View>
                      )}
                    </View>
                    {!forceExpanded && (
                      <Feather
                        name={isOpen ? "chevron-up" : "chevron-down"}
                        size={14}
                        color={colors.mutedForeground}
                      />
                    )}
                  </TouchableOpacity>
                  {isOpen && (
                    <Text style={[s.summaryText, { color: colors.foreground }]}>
                      {summary.summaryText}
                    </Text>
                  )}
                  <View style={[s.divider, { backgroundColor: colors.border }]} />
                </View>
              );
            })
          )}
        </View>
      )}
    </View>
  );
}

const sectionStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    section: {
      borderRadius: 14,
      borderWidth: 1,
      marginBottom: 12,
      overflow: "hidden",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      gap: 12,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    initials: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" },
    headerInfo: { flex: 1 },
    name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
    sub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
    body: { paddingHorizontal: 14, paddingBottom: 8 },
    summaryRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
    },
    summaryMeta: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1 },
    summaryDate: { fontSize: 13, fontFamily: "Inter_400Regular" },
    periodBadge: {
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    periodText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
    summaryText: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 20,
      paddingBottom: 10,
    },
    divider: { height: StyleSheet.hairlineWidth },
    empty: { fontSize: 13, fontFamily: "Inter_400Regular", paddingVertical: 12, textAlign: "center" },
  });

const SUMMARY_TYPES: SummaryType[] = ["semanal", "mensal", "personalizado"];

export default function SummariesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState<string | null>(null);
  const [dateTo, setDateTo] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<SummaryType | null>(null);
  const [pickerTarget, setPickerTarget] = useState<"from" | "to" | null>(null);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const hasFilter = search.trim().length > 0 || dateFrom !== null || dateTo !== null || typeFilter !== null;

  const { data: patients, isLoading } = useListPatients();

  const filteredPatients = useMemo(() => {
    if (!patients) return [];
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) => p.name?.toLowerCase().includes(q));
  }, [patients, search]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
    setRefreshing(false);
  }, [queryClient]);

  const clearFilters = useCallback(() => {
    setSearch("");
    setDateFrom(null);
    setDateTo(null);
    setTypeFilter(null);
  }, []);

  const toggleType = useCallback((type: SummaryType) => {
    setTypeFilter((prev) => (prev === type ? null : type));
  }, []);

  const s = styles(colors);

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      <View style={[s.header, { paddingTop: topInset + 16 }]}>
        <Text style={s.title}>Resumos de IA</Text>

        <View style={[s.searchRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[s.searchInput, { color: colors.foreground }]}
            placeholder="Buscar paciente..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={8}>
              <Feather name="x" size={15} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>

        <View style={s.typeRow}>
          {SUMMARY_TYPES.map((type) => {
            const active = typeFilter === type;
            return (
              <TouchableOpacity
                key={type}
                style={[
                  s.typeChip,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => toggleType(type)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    s.typeChipText,
                    { color: active ? "#fff" : colors.mutedForeground },
                  ]}
                >
                  {TYPE_LABELS[type]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={s.dateRow}>
          <Feather name="calendar" size={14} color={colors.mutedForeground} />
          <TouchableOpacity
            style={[
              s.datePill,
              { borderColor: dateFrom ? colors.primary : colors.border, backgroundColor: colors.card },
            ]}
            onPress={() => setPickerTarget("from")}
            activeOpacity={0.75}
          >
            <Text
              style={[
                s.datePillText,
                { color: dateFrom ? colors.primary : colors.mutedForeground },
              ]}
            >
              {dateFrom ? isoToDisplay(dateFrom) : "De"}
            </Text>
          </TouchableOpacity>

          <Text style={[s.dateArrow, { color: colors.mutedForeground }]}>—</Text>

          <TouchableOpacity
            style={[
              s.datePill,
              { borderColor: dateTo ? colors.primary : colors.border, backgroundColor: colors.card },
            ]}
            onPress={() => setPickerTarget("to")}
            activeOpacity={0.75}
          >
            <Text
              style={[
                s.datePillText,
                { color: dateTo ? colors.primary : colors.mutedForeground },
              ]}
            >
              {dateTo ? isoToDisplay(dateTo) : "Até"}
            </Text>
          </TouchableOpacity>

          {(dateFrom || dateTo) && (
            <TouchableOpacity onPress={() => { setDateFrom(null); setDateTo(null); }} hitSlop={8}>
              <Feather name="x-circle" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}

          {hasFilter && (
            <TouchableOpacity onPress={clearFilters} style={s.clearAll} hitSlop={8}>
              <Text style={[s.clearAllText, { color: colors.primary }]}>Limpar tudo</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[s.list, { paddingBottom: bottomInset + 100 }]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {filteredPatients.length === 0 ? (
            <View style={s.empty}>
              <Feather name="file-text" size={40} color={colors.border} />
              <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
                {hasFilter ? "Nenhum paciente encontrado." : "Nenhum paciente cadastrado."}
              </Text>
            </View>
          ) : (
            filteredPatients.map((patient) => (
              <PatientSummarySection
                key={patient.id}
                patient={patient}
                forceExpanded={hasFilter}
                dateFrom={dateFrom}
                dateTo={dateTo}
                typeFilter={typeFilter}
              />
            ))
          )}
        </ScrollView>
      )}

      <DatePickerModal
        visible={pickerTarget === "from"}
        current={dateFrom ?? ""}
        label="De (data inicial)"
        onConfirm={(val) => setDateFrom(val || null)}
        onClose={() => setPickerTarget(null)}
      />
      <DatePickerModal
        visible={pickerTarget === "to"}
        current={dateTo ?? ""}
        label="Até (data final)"
        onConfirm={(val) => setDateTo(val || null)}
        onClose={() => setPickerTarget(null)}
      />
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1 },
    header: {
      paddingHorizontal: 20,
      paddingBottom: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: 10,
    },
    title: { fontSize: 28, fontFamily: "Inter_700Bold", color: colors.foreground },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 10,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
    },
    typeRow: {
      flexDirection: "row",
      gap: 8,
    },
    typeChip: {
      borderRadius: 20,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    typeChipText: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
    },
    dateRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    datePill: {
      borderRadius: 20,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    datePillText: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
    },
    dateArrow: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
    },
    clearAll: {
      marginLeft: "auto",
    },
    clearAllText: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
    },
    loading: { flex: 1, alignItems: "center", justifyContent: "center" },
    list: { paddingHorizontal: 20, paddingTop: 16 },
    empty: { alignItems: "center", paddingTop: 60, gap: 12 },
    emptyText: { fontSize: 15, fontFamily: "Inter_400Regular", textAlign: "center" },
  });
}
