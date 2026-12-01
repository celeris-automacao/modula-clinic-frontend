import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Image as _Image, type ImageProps } from "expo-image";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useColors } from "@/hooks/useColors";
import { uploadPhoto } from "@/utils/uploadPhoto";
import { resolveAvatarUri } from "@/utils/avatarUrl";

// React 19.2 stricter class-component JSX check breaks expo-image 3.x;
// cast to FC to bypass the constructor-signature constraint.
const Image = _Image as unknown as React.FC<ImageProps>;

export function PhotoPicker({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  /** Currently uploaded objectPath, or null. */
  value: string | null;
  onChange: (objectPath: string | null) => void;
}) {
  const colors = useColors();
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const s = styles(colors);

  const remoteUri = resolveAvatarUri(value);
  const displayUri = previewUri ?? remoteUri;

  async function handlePick() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permissão necessária",
        "Permita o acesso às fotos para anexar uma imagem."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setPreviewUri(asset.uri);
    setUploading(true);
    try {
      const objectPath = await uploadPhoto(asset);
      onChange(objectPath);
    } catch (error) {
      setPreviewUri(null);
      const message = error instanceof Error && error.message
        ? error.message
        : "Não foi possível enviar a imagem. Tente novamente.";
      Alert.alert("Erro ao enviar imagem", message);
    } finally {
      setUploading(false);
    }
  }

  function handleRemove() {
    setPreviewUri(null);
    onChange(null);
  }

  return (
    <View style={s.wrapper}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.description}>{description}</Text>

      {displayUri ? (
        <View style={s.previewBox}>
          <Image source={{ uri: displayUri }} style={s.preview} contentFit="cover" />
          {uploading ? (
            <View style={s.uploadingOverlay}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : (
            <TouchableOpacity
              style={s.removeBtn}
              onPress={handleRemove}
              activeOpacity={0.8}
            >
              <Feather name="x" size={16} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <TouchableOpacity
          style={s.pickBtn}
          onPress={handlePick}
          disabled={uploading}
          activeOpacity={0.7}
        >
          <Feather name="camera" size={18} color={colors.primary} />
          <Text style={s.pickBtnText}>Anexar foto</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    wrapper: { marginBottom: 16 },
    label: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 2,
    },
    description: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      marginBottom: 10,
    },
    pickBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: colors.primary,
      backgroundColor: colors.secondary,
      paddingVertical: 14,
    },
    pickBtnText: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    previewBox: {
      position: "relative",
      borderRadius: 12,
      overflow: "hidden",
    },
    preview: {
      width: "100%",
      height: 180,
      borderRadius: 12,
      backgroundColor: colors.muted,
    },
    uploadingOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.35)",
    },
    removeBtn: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
