import { useState } from "react";
import { Alert } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import {
  useGetMe,
  useGetPatient,
  useUpdateMe,
  useUpdatePatient,
  getGetPatientQueryKey,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { displayToIsoDate, isoToDisplayDate, maskPhoneInput, maskCpfInput, maskCepInput } from "@/utils/dateFormat";

/**
 * Shared profile-editing logic (avatar upload + date of birth / allergies /
 * medical conditions editing) used by both the Home screen icon and the
 * Profile tab, so the two entry points stay in sync via the React Query
 * cache instead of duplicating mutation logic.
 */
export function useProfileEditor(showMedicalFields = true) {
  const queryClient = useQueryClient();
  const { data: me } = useGetMe();
  const { data: patient } = useGetPatient(me?.patientId ?? 0, {
    query: { enabled: !!me?.patientId, queryKey: getGetPatientQueryKey(me?.patientId ?? 0) },
  });
  const updateMe = useUpdateMe();
  const updatePatient = useUpdatePatient();

  const [avatarUploading, setAvatarUploading] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editDob, setEditDob] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAllergies, setEditAllergies] = useState("");
  const [editHasAllergies, setEditHasAllergies] = useState(false);
  const [editMedicalConditions, setEditMedicalConditions] = useState("");
  const [editDietaryRestrictions, setEditDietaryRestrictions] = useState("");
  const [editHasDietaryRestrictions, setEditHasDietaryRestrictions] = useState(false);
  const [editPsychologyNotes, setEditPsychologyNotes] = useState("");
  const [editPhysicalActivityNotes, setEditPhysicalActivityNotes] = useState("");
  const [editEndocrinologyNotes, setEditEndocrinologyNotes] = useState("");
  const [editCpf, setEditCpf] = useState("");
  const [editRg, setEditRg] = useState("");
  const [editAddressStreet, setEditAddressStreet] = useState("");
  const [editAddressNumber, setEditAddressNumber] = useState("");
  const [editAddressComplement, setEditAddressComplement] = useState("");
  const [editAddressNeighborhood, setEditAddressNeighborhood] = useState("");
  const [editAddressCity, setEditAddressCity] = useState("");
  const [editAddressState, setEditAddressState] = useState("");
  const [editAddressZip, setEditAddressZip] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  async function uploadAndSaveAvatar(asset: ImagePicker.ImagePickerAsset) {
    setAvatarUploading(true);
    try {
      const objectPath = await uploadPhoto(asset);
      await updateMe.mutateAsync({ data: { avatarUrl: objectPath } });
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      // Also invalidate the patient record so staff screens (patient list,
      // patient detail) pick up the new avatar without waiting for their
      // normal cache expiry — they read `avatarUrl` from GET /patients/:id,
      // not from GET /auth/me.
      if (me?.patientId) {
        await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(me.patientId) });
      }
    } catch (error) {
      const message = error instanceof Error && error.message
        ? error.message
        : "Não foi possível enviar a foto. Tente novamente.";
      Alert.alert("Erro ao enviar foto", message);
    } finally {
      setAvatarUploading(false);
    }
  }

  async function pickAvatarFromLibrary() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso às fotos para trocar seu avatar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    await uploadAndSaveAvatar(result.assets[0]);
  }

  async function takeAvatarPhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permissão necessária", "Permita o acesso à câmera para tirar uma foto.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    await uploadAndSaveAvatar(result.assets[0]);
  }

  function handlePickAvatar() {
    Alert.alert("Foto de perfil", "Como deseja atualizar sua foto?", [
      { text: "Tirar foto", onPress: () => void takeAvatarPhoto() },
      { text: "Escolher da galeria", onPress: () => void pickAvatarFromLibrary() },
      { text: "Cancelar", style: "cancel" },
    ]);
  }

  function openEditProfile() {
    setEditDob(isoToDisplayDate(patient?.dateOfBirth));
    setEditPhone(maskPhoneInput(patient?.phone ?? ""));
    setEditAllergies(patient?.allergies ?? "");
    setEditHasAllergies(patient?.hasAllergies ?? false);
    setEditMedicalConditions(patient?.medicalConditions ?? "");
    setEditDietaryRestrictions(patient?.dietaryRestrictions ?? "");
    setEditHasDietaryRestrictions(patient?.hasDietaryRestrictions ?? false);
    setEditPsychologyNotes(patient?.psychologyNotes ?? "");
    setEditPhysicalActivityNotes(patient?.physicalActivityNotes ?? "");
    setEditEndocrinologyNotes(patient?.endocrinologyNotes ?? "");
    setEditCpf(maskCpfInput(patient?.cpf ?? ""));
    setEditRg(patient?.rg ?? "");
    setEditAddressStreet(patient?.addressStreet ?? "");
    setEditAddressNumber(patient?.addressNumber ?? "");
    setEditAddressComplement(patient?.addressComplement ?? "");
    setEditAddressNeighborhood(patient?.addressNeighborhood ?? "");
    setEditAddressCity(patient?.addressCity ?? "");
    setEditAddressState(patient?.addressState ?? "");
    setEditAddressZip(maskCepInput(patient?.addressZip ?? ""));
    setEditError("");
    setEditProfileOpen(true);
  }

  function closeEditProfile() {
    setEditProfileOpen(false);
  }

  async function handleSaveProfile() {
    if (!me?.patientId) return;
    setEditError("");

    const dobDisplay = editDob.trim();
    let dob = "";
    if (dobDisplay) {
      const isoDob = displayToIsoDate(dobDisplay);
      if (!isoDob) {
        setEditError("Data de nascimento inválida. Use o formato DD/MM/AAAA.");
        return;
      }
      const dobDate = new Date(isoDob + "T00:00:00");
      if (dobDate.getTime() > Date.now()) {
        setEditError("Data de nascimento não pode ser futura.");
        return;
      }
      dob = isoDob;
    }

    setEditSaving(true);
    try {
      await updatePatient.mutateAsync({
        patientId: me.patientId,
        data: {
          dateOfBirth: dob || undefined,
          phone: editPhone.trim() || null,
          cpf: editCpf.replace(/\D/g, "").replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") || null,
          rg: editRg.trim() || null,
          addressStreet: editAddressStreet.trim() || null,
          addressNumber: editAddressNumber.trim() || null,
          addressComplement: editAddressComplement.trim() || null,
          addressNeighborhood: editAddressNeighborhood.trim() || null,
          addressCity: editAddressCity.trim() || null,
          addressState: editAddressState.trim().toUpperCase().slice(0, 2) || null,
          addressZip: editAddressZip.replace(/\D/g, "").replace(/^(\d{5})(\d{3})$/, "$1-$2") || null,
          ...(showMedicalFields
            ? {
                allergies: editHasAllergies ? editAllergies.trim() || null : null,
                hasAllergies: editHasAllergies,
                medicalConditions: editMedicalConditions.trim() || null,
                dietaryRestrictions: editHasDietaryRestrictions ? editDietaryRestrictions.trim() || null : null,
                hasDietaryRestrictions: editHasDietaryRestrictions,
                psychologyNotes: editPsychologyNotes.trim() || null,
                physicalActivityNotes: editPhysicalActivityNotes.trim() || null,
                endocrinologyNotes: editEndocrinologyNotes.trim() || null,
              }
            : {}),
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(me.patientId) });
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setEditProfileOpen(false);
    } catch {
      setEditError("Não foi possível salvar. Tente novamente.");
    } finally {
      setEditSaving(false);
    }
  }

  return {
    me,
    patient,
    avatarUploading,
    handlePickAvatar,
    editProfileOpen,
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
    openEditProfile,
    closeEditProfile,
    handleSaveProfile,
  };
}
