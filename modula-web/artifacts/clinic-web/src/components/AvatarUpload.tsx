import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { UserAvatar } from "@/components/Avatar";
import { uploadFile } from "@/utils/uploadFile";
import { getGetMeQueryKey, useUpdateMe } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

interface AvatarUploadProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  colorClass?: string;
  onUploaded?: (newAvatarUrl: string) => void;
}

/**
 * Clickable avatar that opens a file picker, uploads the image,
 * and calls PATCH /users/me to persist the new avatarUrl.
 */
export function AvatarUpload({
  name,
  avatarUrl,
  size = "xl",
  colorClass,
  onUploaded,
}: AvatarUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const updateMe = useUpdateMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({ title: "Formato inválido", description: "Selecione uma imagem JPG, PNG ou WEBP.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const objectPath = await uploadFile(file);
      const updatedMe = await updateMe.mutateAsync({ data: { avatarUrl: objectPath } });
      queryClient.setQueryData(getGetMeQueryKey(), updatedMe);
      queryClient.setQueryData(["me"], updatedMe);
      onUploaded?.(objectPath);
      toast({ title: "Foto atualizada!" });
    } catch (error) {
      toast({
        title: "Erro ao enviar foto",
        description: error instanceof Error ? error.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const sizeMap = { sm: "h-8 w-8", md: "h-10 w-10", lg: "h-14 w-14", xl: "h-20 w-20" };
  const overlaySize = sizeMap[size];

  return (
    <div className="relative group cursor-pointer inline-block" onClick={() => fileRef.current?.click()}>
      <UserAvatar name={name} avatarUrl={avatarUrl} size={size} colorClass={colorClass} />

      {/* Upload overlay on hover */}
      <div className={`absolute inset-0 rounded-full flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity ${overlaySize}`}>
        {uploading ? (
          <Loader2 className="h-5 w-5 text-white animate-spin" />
        ) : (
          <Upload className="h-5 w-5 text-white" />
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFile}
        disabled={uploading}
      />
    </div>
  );
}
