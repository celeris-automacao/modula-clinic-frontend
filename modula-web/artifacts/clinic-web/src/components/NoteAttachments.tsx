import { useRef, useState } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorageImage, StorageLink, StorageVideo } from "@/components/StorageImage";
import { uploadFile } from "@/utils/uploadFile";

export type NoteAttachment = { path: string; name: string; contentType: string; size: number };

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf,video/mp4,video/webm,video/quicktime,.docx,.xlsx";
const MAX_FILES = 10;

export function NoteAttachmentsView({ attachments }: { attachments?: NoteAttachment[] | null }) {
  if (!attachments?.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-3" data-testid="note-attachments">
      {attachments.map((a) =>
        a.contentType.startsWith("image/") ? (
          <StorageLink key={a.path} href={a.path} target="_blank" rel="noreferrer">
            <StorageImage src={a.path} alt={a.name} className="h-28 w-28 rounded-md border object-cover" />
          </StorageLink>
        ) : a.contentType.startsWith("video/") ? (
          <StorageVideo key={a.path} src={a.path} controls className="h-40 max-w-xs rounded-md border bg-black" />
        ) : (
          <StorageLink
            key={a.path}
            href={a.path}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm hover:bg-muted"
          >
            <FileText className="h-4 w-4 text-primary" />
            <span className="max-w-[12rem] truncate">{a.name}</span>
          </StorageLink>
        ),
      )}
    </div>
  );
}

export function NoteAttachmentsEditor({
  value,
  onChange,
}: {
  value: NoteAttachment[];
  onChange: (next: NoteAttachment[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    setUploading(true);
    try {
      const added: NoteAttachment[] = [];
      for (const file of Array.from(files)) {
        if (value.length + added.length >= MAX_FILES) {
          setError(`Máximo de ${MAX_FILES} anexos por nota.`);
          break;
        }
        const path = await uploadFile(file);
        added.push({ path, name: file.name, contentType: file.type, size: file.size });
      }
      onChange([...value, ...added]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar o arquivo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        data-testid="input-note-attachments"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="gap-2"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Paperclip className="h-4 w-4" />
        {uploading ? "Enviando..." : "Anexar arquivo"}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((a) => (
            <li key={a.path} className="flex items-center gap-1 rounded-full border bg-muted/40 py-1 pl-3 pr-1 text-xs">
              <span className="max-w-[12rem] truncate">{a.name}</span>
              <button
                type="button"
                className="rounded-full p-1 hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onChange(value.filter((x) => x.path !== a.path))}
                aria-label={`Remover ${a.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
