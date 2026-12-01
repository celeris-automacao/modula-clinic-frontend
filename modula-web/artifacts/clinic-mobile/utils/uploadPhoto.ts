import { requestUploadUrl } from "@workspace/api-client-react";
import * as FileSystem from "expo-file-system/legacy";
import type { ImagePickerAsset } from "expo-image-picker";

/**
 * Uploads a picked image to object storage using the presigned-URL flow:
 *  1. Ask the API server for a presigned PUT URL (auth token + base URL are
 *     attached automatically by the shared custom-fetch).
 *  2. PUT the raw file bytes directly to the returned URL (Google Cloud Storage).
 *
 * We upload straight from the local file with `expo-file-system`'s
 * `FileSystem.uploadAsync()` instead of `fetch(uri).blob()`. On physical
 * devices, reading a local file into a JS `Blob` via `fetch` is unreliable
 * (it can hang, silently return truncated data, or throw platform-specific
 * errors for `content://`/`ph://`-backed URIs) — `uploadAsync()` streams the
 * bytes natively and is the approach Expo recommends for this use case.
 *
 * Returns the app-relative `objectPath` (e.g. `/objects/uploads/<uuid>`) to
 * store in the database and later serve via `GET /api/storage<objectPath>`.
 *
 * Throws an `Error` with a specific, user-presentable message on failure —
 * callers should surface `error.message` instead of a generic fallback.
 */
export async function uploadPhoto(asset: ImagePickerAsset): Promise<string> {
  const contentType = asset.mimeType ?? "image/jpeg";

  const fileInfo = await FileSystem.getInfoAsync(asset.uri);
  if (!fileInfo.exists) {
    throw new Error("Não foi possível acessar o arquivo da imagem selecionada.");
  }

  let uploadUrl: string;
  let objectPath: string;
  try {
    const size = asset.fileSize ?? fileInfo.size ?? 0;
    const name = asset.fileName ?? `photo-${Date.now()}.jpg`;
    const response = await requestUploadUrl({ name, size, contentType });
    uploadUrl = response.uploadUrl;
    objectPath = response.objectPath;
  } catch (error) {
    throw new Error(
      `Não foi possível preparar o envio da imagem: ${describeError(error)}`,
    );
  }

  let result: FileSystem.FileSystemUploadResult;
  try {
    result = await FileSystem.uploadAsync(uploadUrl, asset.uri, {
      httpMethod: "PUT",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { "Content-Type": contentType },
    });
  } catch (error) {
    throw new Error(`Falha no envio da imagem: ${describeError(error)}`);
  }

  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Falha no envio da imagem (status ${result.status}).`);
  }

  return objectPath;
}

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "erro desconhecido";
}
