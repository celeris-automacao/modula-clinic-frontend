import { getAuthToken } from "@workspace/api-client-react";
import * as FileSystem from "expo-file-system/legacy";
import type { ImagePickerAsset } from "expo-image-picker";
import { resolveApiBaseUrl } from "@/utils/apiBaseUrl";

export type UploadedCommunityMedia = {
  url: string;
  type: "photo" | "video";
  name: string;
  contentType: string;
};

export async function uploadMedia(asset: ImagePickerAsset): Promise<UploadedCommunityMedia> {
  const isVideo = asset.type === "video";
  const contentType = asset.mimeType ?? (isVideo ? "video/mp4" : "image/jpeg");
  const fileInfo = await FileSystem.getInfoAsync(asset.uri);
  if (!fileInfo.exists) {
    throw new Error("Não foi possível acessar o arquivo selecionado.");
  }
  const size = asset.fileSize ?? fileInfo.size ?? 0;
  if (size <= 0 || size > 50 * 1024 * 1024) {
    throw new Error("O arquivo deve ter até 50 MB.");
  }

  const token = await getAuthToken();
  if (!token) {
    throw new Error("Sua sessão expirou. Entre novamente para enviar o arquivo.");
  }

  const name = asset.fileName ?? `media-${Date.now()}.${isVideo ? "mp4" : "jpg"}`;
  let result: FileSystem.FileSystemUploadResult;
  try {
    result = await FileSystem.uploadAsync(
      `${resolveApiBaseUrl().replace(/\/$/, "")}/api/community/uploads`,
      asset.uri,
      {
        httpMethod: "POST",
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-Name": encodeURIComponent(name),
          "X-File-Content-Type": contentType,
          Authorization: `Bearer ${token}`,
        },
      }
    );
  } catch (error) {
    throw new Error(`Falha no envio: ${describeError(error)}`);
  }

  let response: unknown;
  try {
    response = JSON.parse(result.body);
  } catch {
    throw new Error(`Não foi possível interpretar a resposta do servidor (status ${result.status}).`);
  }

  if (result.status < 200 || result.status >= 300) {
    const message = typeof response === "object" && response !== null && "error" in response
      && typeof response.error === "string"
      ? response.error
      : `Falha no envio (status ${result.status}).`;
    throw new Error(message);
  }

  if (
    typeof response !== "object"
    || response === null
    || !("mediaUrl" in response)
    || typeof response.mediaUrl !== "string"
    || !("mediaType" in response)
    || (response.mediaType !== "photo" && response.mediaType !== "video")
    || !("mediaName" in response)
    || typeof response.mediaName !== "string"
    || !("mediaContentType" in response)
    || typeof response.mediaContentType !== "string"
  ) {
    throw new Error("A resposta do servidor não contém os dados do arquivo enviado.");
  }

  return {
    url: response.mediaUrl,
    type: response.mediaType,
    name: response.mediaName,
    contentType: response.mediaContentType,
  };
}

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "erro desconhecido";
}
