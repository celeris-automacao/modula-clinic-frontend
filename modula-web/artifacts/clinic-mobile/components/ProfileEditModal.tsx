import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Switch,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { resolveAvatarUri } from "@/utils/avatarUrl";
import { maskDateInput, maskPhoneInput, maskCpfInput, maskCepInput } from "@/utils/dateFormat";

type ProfileEditModalProps = {
  visible: boolean;
  onClose: () => void;
  avatarUrl?: string | null;
  initials: string;
  avatarUploading: boolean;
  onPickAvatar: () => void;
  editDob: string;
  setEditDob: (v: string) => void;
  editPhone: string;
  setEditPhone: (v: string) => void;
  editAllergies?: string;
  setEditAllergies?: (v: string) => void;
  editHasAllergies?: boolean;
  setEditHasAllergies?: (v: boolean) => void;
  editMedicalConditions?: string;
  setEditMedicalConditions?: (v: string) => void;
  editDietaryRestrictions?: string;
  setEditDietaryRestrictions?: (v: string) => void;
  editHasDietaryRestrictions?: boolean;
  setEditHasDietaryRestrictions?: (v: boolean) => void;
  editPsychologyNotes?: string;
  setEditPsychologyNotes?: (v: string) => void;
  editPhysicalActivityNotes?: string;
  setEditPhysicalActivityNotes?: (v: string) => void;
  editEndocrinologyNotes?: string;
  setEditEndocrinologyNotes?: (v: string) => void;
  editCpf?: string;
  setEditCpf?: (v: string) => void;
  editRg?: string;
  setEditRg?: (v: string) => void;
  editAddressStreet?: string;
  setEditAddressStreet?: (v: string) => void;
  editAddressNumber?: string;
  setEditAddressNumber?: (v: string) => void;
  editAddressComplement?: string;
  setEditAddressComplement?: (v: string) => void;
  editAddressNeighborhood?: string;
  setEditAddressNeighborhood?: (v: string) => void;
  editAddressCity?: string;
  setEditAddressCity?: (v: string) => void;
  editAddressState?: string;
  setEditAddressState?: (v: string) => void;
  editAddressZip?: string;
  setEditAddressZip?: (v: string) => void;
  editSaving: boolean;
  editError: string;
  onSave: () => void;
  showMedicalFields?: boolean;
  showDocumentFields?: boolean;
};

/**
 * Shared "edit profile" popup — photo + date of birth (and, when
 * `showMedicalFields` is true, allergies/medical conditions). Used by both
 * the Home screen icon (photo + DOB only) and the Profile tab (full form).
 */
export function ProfileEditModal({
  visible,
  onClose,
  avatarUrl,
  initials,
  avatarUploading,
  onPickAvatar,
  editDob,
  setEditDob,
  editPhone,
  setEditPhone,
  editAllergies,
  setEditAllergies,
  editHasAllergies,
  setEditHasAllergies,
  editMedicalConditions,
  setEditMedicalConditions,
  editDietaryRestrictions,
  setEditDietaryRestrictions,
  editHasDietaryRestrictions,
  setEditHasDietaryRestrictions,
  editPsychologyNotes,
  setEditPsychologyNotes,
  editPhysicalActivityNotes,
  setEditPhysicalActivityNotes,
  editEndocrinologyNotes,
  setEditEndocrinologyNotes,
  editCpf,
  setEditCpf,
  editRg,
  setEditRg,
  editAddressStreet,
  setEditAddressStreet,
  editAddressNumber,
  setEditAddressNumber,
  editAddressComplement,
  setEditAddressComplement,
  editAddressNeighborhood,
  setEditAddressNeighborhood,
  editAddressCity,
  setEditAddressCity,
  editAddressState,
  setEditAddressState,
  editAddressZip,
  setEditAddressZip,
  editSaving,
  editError,
  onSave,
  showMedicalFields = true,
  showDocumentFields = true,
}: ProfileEditModalProps) {
  const colors = useColors();
  const s = styles(colors);
  const resolvedAvatarUri = resolveAvatarUri(avatarUrl);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : -100}
      >
        <View style={[s.card, { backgroundColor: colors.card }]}>
          <View style={s.header}>
            <Text style={[s.title, { color: colors.foreground }]}>Editar perfil</Text>
            <TouchableOpacity onPress={onClose} activeOpacity={0.7} testID="profile-edit-modal-close">
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 460 }}>
            <View style={s.avatarSection}>
              <TouchableOpacity
                onPress={onPickAvatar}
                activeOpacity={0.8}
                style={s.avatarWrapper}
                testID="profile-edit-modal-avatar"
              >
                {resolvedAvatarUri ? (
                  <Image source={{ uri: resolvedAvatarUri }} style={s.avatar} />
                ) : (
                  <View style={[s.avatar, { backgroundColor: colors.primary }]}>
                    <Text style={s.initials}>{initials}</Text>
                  </View>
                )}
                <View style={s.avatarEditBadge}>
                  {avatarUploading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Feather name="camera" size={12} color="#fff" />
                  )}
                </View>
              </TouchableOpacity>
              <Text style={[s.avatarHint, { color: colors.mutedForeground }]}>Tocar para trocar a foto</Text>
            </View>

            <View style={s.field}>
              <Text style={[s.label, { color: colors.mutedForeground }]}>Data de nascimento</Text>
              <TextInput
                value={editDob}
                onChangeText={(text) => setEditDob(maskDateInput(text))}
                placeholder="DD/MM/AAAA"
                placeholderTextColor={colors.mutedForeground}
                style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                keyboardType="number-pad"
                maxLength={10}
                testID="profile-edit-modal-dob"
              />
            </View>

            <View style={s.field}>
              <Text style={[s.label, { color: colors.mutedForeground }]}>Telefone</Text>
              <TextInput
                value={editPhone}
                onChangeText={(text) => setEditPhone(maskPhoneInput(text))}
                placeholder="(00) 00000-0000"
                placeholderTextColor={colors.mutedForeground}
                style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                keyboardType="phone-pad"
                maxLength={15}
                testID="profile-edit-modal-phone"
              />
            </View>

            {showDocumentFields && (
              <>
                <Text style={[s.sectionTitle, { color: colors.foreground }]}>Documentos</Text>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>CPF</Text>
                  <TextInput
                    value={editCpf}
                    onChangeText={(text) => setEditCpf?.(maskCpfInput(text))}
                    placeholder="000.000.000-00"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                    keyboardType="number-pad"
                    maxLength={14}
                    testID="profile-edit-modal-cpf"
                  />
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>RG</Text>
                  <TextInput
                    value={editRg}
                    onChangeText={setEditRg}
                    placeholder="Ex.: 12.345.678-9"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                    maxLength={20}
                    testID="profile-edit-modal-rg"
                  />
                </View>

                <Text style={[s.sectionTitle, { color: colors.foreground }]}>Endereço</Text>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>CEP</Text>
                  <TextInput
                    value={editAddressZip}
                    onChangeText={(text) => setEditAddressZip?.(maskCepInput(text))}
                    placeholder="00000-000"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                    keyboardType="number-pad"
                    maxLength={9}
                    testID="profile-edit-modal-zip"
                  />
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>Logradouro</Text>
                  <TextInput
                    value={editAddressStreet}
                    onChangeText={setEditAddressStreet}
                    placeholder="Rua, Av., etc."
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                    testID="profile-edit-modal-street"
                  />
                </View>

                <View style={s.addressRow}>
                  <View style={[s.field, { flex: 1 }]}>
                    <Text style={[s.label, { color: colors.mutedForeground }]}>Número</Text>
                    <TextInput
                      value={editAddressNumber}
                      onChangeText={setEditAddressNumber}
                      placeholder="Nº"
                      placeholderTextColor={colors.mutedForeground}
                      style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                      keyboardType="default"
                      maxLength={10}
                      testID="profile-edit-modal-number"
                    />
                  </View>
                  <View style={[s.field, { flex: 2 }]}>
                    <Text style={[s.label, { color: colors.mutedForeground }]}>Complemento</Text>
                    <TextInput
                      value={editAddressComplement}
                      onChangeText={setEditAddressComplement}
                      placeholder="Apto, bloco..."
                      placeholderTextColor={colors.mutedForeground}
                      style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                      testID="profile-edit-modal-complement"
                    />
                  </View>
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>Bairro</Text>
                  <TextInput
                    value={editAddressNeighborhood}
                    onChangeText={setEditAddressNeighborhood}
                    placeholder="Bairro"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                    testID="profile-edit-modal-neighborhood"
                  />
                </View>

                <View style={s.addressRow}>
                  <View style={[s.field, { flex: 2 }]}>
                    <Text style={[s.label, { color: colors.mutedForeground }]}>Cidade</Text>
                    <TextInput
                      value={editAddressCity}
                      onChangeText={setEditAddressCity}
                      placeholder="Cidade"
                      placeholderTextColor={colors.mutedForeground}
                      style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                      testID="profile-edit-modal-city"
                    />
                  </View>
                  <View style={[s.field, { flex: 1 }]}>
                    <Text style={[s.label, { color: colors.mutedForeground }]}>UF</Text>
                    <TextInput
                      value={editAddressState}
                      onChangeText={(t) => setEditAddressState?.(t.toUpperCase().slice(0, 2))}
                      placeholder="SP"
                      placeholderTextColor={colors.mutedForeground}
                      style={[s.input, { color: colors.foreground, borderColor: colors.border }]}
                      maxLength={2}
                      autoCapitalize="characters"
                      testID="profile-edit-modal-state"
                    />
                  </View>
                </View>
              </>
            )}

            {showMedicalFields && (
              <>
                <Text style={[s.sectionTitle, { color: colors.foreground }]}>Saúde</Text>

                <View style={s.field}>
                  <View style={s.toggleRow}>
                    <Text style={[s.label, { color: colors.mutedForeground }]}>Possui alergia?</Text>
                    <Switch
                      testID="profile-edit-modal-has-allergies"
                      value={!!editHasAllergies}
                      onValueChange={setEditHasAllergies}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#fff"
                    />
                  </View>
                  {editHasAllergies && (
                    <TextInput
                      value={editAllergies}
                      onChangeText={setEditAllergies}
                      placeholder="Qual(is)? Ex.: amendoim, lactose..."
                      placeholderTextColor={colors.mutedForeground}
                      style={[s.input, s.textArea, { color: colors.foreground, borderColor: colors.border, marginTop: 8 }]}
                      multiline
                      numberOfLines={3}
                      testID="profile-edit-modal-allergies"
                    />
                  )}
                </View>

                <View style={s.field}>
                  <View style={s.toggleRow}>
                    <Text style={[s.label, { color: colors.mutedForeground }]}>Possui restrição alimentar?</Text>
                    <Switch
                      testID="profile-edit-modal-has-dietary-restrictions"
                      value={!!editHasDietaryRestrictions}
                      onValueChange={setEditHasDietaryRestrictions}
                      trackColor={{ false: colors.border, true: colors.primary }}
                      thumbColor="#fff"
                    />
                  </View>
                  {editHasDietaryRestrictions && (
                    <TextInput
                      value={editDietaryRestrictions}
                      onChangeText={setEditDietaryRestrictions}
                      placeholder="Qual(is)? Ex.: vegetariano, sem lactose, low carb..."
                      placeholderTextColor={colors.mutedForeground}
                      style={[s.input, s.textArea, { color: colors.foreground, borderColor: colors.border, marginTop: 8 }]}
                      multiline
                      numberOfLines={3}
                      testID="profile-edit-modal-dietary-restrictions"
                    />
                  )}
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>Condições médicas</Text>
                  <TextInput
                    value={editMedicalConditions}
                    onChangeText={setEditMedicalConditions}
                    placeholder="Ex.: diabetes, hipertensão..."
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, s.textArea, { color: colors.foreground, borderColor: colors.border }]}
                    multiline
                    numberOfLines={3}
                  />
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>Notas para psicólogo</Text>
                  <TextInput
                    value={editPsychologyNotes}
                    onChangeText={setEditPsychologyNotes}
                    placeholder="Opcional"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, s.textArea, { color: colors.foreground, borderColor: colors.border }]}
                    multiline
                    numberOfLines={3}
                    testID="profile-edit-modal-psychology-notes"
                  />
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>Notas para educador físico / atividade física</Text>
                  <TextInput
                    value={editPhysicalActivityNotes}
                    onChangeText={setEditPhysicalActivityNotes}
                    placeholder="Opcional"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, s.textArea, { color: colors.foreground, borderColor: colors.border }]}
                    multiline
                    numberOfLines={3}
                    testID="profile-edit-modal-physical-activity-notes"
                  />
                </View>

                <View style={s.field}>
                  <Text style={[s.label, { color: colors.mutedForeground }]}>Notas para endocrinologista</Text>
                  <TextInput
                    value={editEndocrinologyNotes}
                    onChangeText={setEditEndocrinologyNotes}
                    placeholder="Opcional"
                    placeholderTextColor={colors.mutedForeground}
                    style={[s.input, s.textArea, { color: colors.foreground, borderColor: colors.border }]}
                    multiline
                    numberOfLines={3}
                    testID="profile-edit-modal-endocrinology-notes"
                  />
                </View>
              </>
            )}

            {!!editError && <Text style={s.error}>{editError}</Text>}
          </ScrollView>

          <TouchableOpacity
            style={[s.saveBtn, { backgroundColor: colors.primary }]}
            onPress={onSave}
            activeOpacity={0.85}
            disabled={editSaving}
            testID="profile-edit-modal-save"
          >
            {editSaving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={s.saveBtnText}>Salvar</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    card: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      paddingBottom: 32,
      gap: 16,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { fontSize: 18, fontFamily: "Inter_700Bold" },
    avatarSection: { alignItems: "center", marginBottom: 8, gap: 6 },
    avatarWrapper: { position: "relative" },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarEditBadge: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "#fff",
    },
    initials: { fontSize: 32, fontFamily: "Inter_700Bold", color: "#fff" },
    avatarHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
    sectionTitle: { fontSize: 15, fontFamily: "Inter_700Bold", marginBottom: 4, marginTop: 4 },
    field: { gap: 6, marginBottom: 14 },
    addressRow: { flexDirection: "row", gap: 10 },
    toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    label: { fontSize: 13, fontFamily: "Inter_500Medium" },
    input: {
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
    },
    textArea: { minHeight: 70, textAlignVertical: "top" },
    error: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: colors.destructive,
      marginBottom: 4,
    },
    saveBtn: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    saveBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  });
}
