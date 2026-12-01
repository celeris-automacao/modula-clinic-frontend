import { useEffect, useState } from "react";
import { UserAvatar } from "@/components/Avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface LocalPhotoInputProps {
  id: string;
  name: string;
  avatarUrl?: string | null;
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

export function LocalPhotoInput({
  id,
  name,
  avatarUrl,
  file,
  onChange,
  disabled = false,
}: LocalPhotoInputProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    if (typeof URL.createObjectURL !== "function") return;

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Foto (opcional)</Label>
      <div className="flex items-center gap-3">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={`Prévia da foto de ${name || "perfil"}`}
            className="h-14 w-14 shrink-0 rounded-full object-cover"
          />
        ) : (
          <UserAvatar name={name} avatarUrl={avatarUrl} size="lg" />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <Input
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.currentTarget.value = "";
              onChange(file);
            }}
            disabled={disabled}
          />
          <p className="text-xs text-muted-foreground">
            {file ? file.name : "Selecione JPG, PNG ou WEBP (até 10 MB)."}
          </p>
        </div>
      </div>
    </div>
  );
}
