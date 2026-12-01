import { requestUploadUrl } from "@workspace/api-client-react";

/**
 * Uploads a browser File to object storage using the presigned-URL flow:
 *  1. Ask the API server for a presigned PUT URL
 *  2. PUT the raw file bytes directly to the returned storage URL
 *
 * Returns the app-relative `objectPath` to store in the database.
 */
async function upload(file: File, purpose?: "care-package-promotion"): Promise<string> {
  const allowedTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ]);
  const maxSizeBytes = (file.type.startsWith("video/") ? 50 : 10) * 1024 * 1024;

  if (!allowedTypes.has(file.type)) {
    throw new Error("Formato não suportado. Use imagem, PDF, DOCX, XLSX ou vídeo MP4/WEBM/MOV.");
  }
  if (file.size <= 0) {
    throw new Error("O arquivo está vazio. Escolha outro arquivo.");
  }
  if (file.size > maxSizeBytes) {
    throw new Error(`O arquivo é muito grande. O limite é de ${maxSizeBytes / 1024 / 1024} MB.`);
  }

  const { uploadUrl, objectPath } = await requestUploadUrl({
    name: file.name,
    size: file.size,
    contentType: file.type || "application/octet-stream",
    purpose,
  });

  let putResponse: Response;
  try {
    putResponse = await fetch(uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    });
  } catch {
    throw new Error("Não foi possível conectar ao armazenamento. Verifique sua conexão e tente novamente.");
  }

  if (!putResponse.ok) {
    throw new Error("Não foi possível enviar o arquivo. Tente novamente.");
  }

  return objectPath;
}

export function uploadFile(file: File): Promise<string> {
  return upload(file);
}

export function uploadPromotionImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Use uma imagem JPG, PNG ou WEBP.");
  }
  return upload(file, "care-package-promotion");
}
