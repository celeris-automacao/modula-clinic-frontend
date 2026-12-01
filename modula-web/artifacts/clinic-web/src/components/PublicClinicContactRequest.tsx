import { useState } from "react";
import {
  ApiError, useCreatePublicClinicContactRequest,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatPhone } from "@/lib/input-masks";

function errorMessage(error: unknown) {
  if (error instanceof ApiError && typeof error.data === "object" && error.data !== null
    && "error" in error.data) {
    const apiError = error.data.error;
    if (typeof apiError === "string") return apiError;
    if (typeof apiError === "object" && apiError !== null
      && "message" in apiError && typeof apiError.message === "string") return apiError.message;
  }
  return "Não foi possível enviar seu recado. Tente novamente.";
}

export function PublicClinicContactRequest({ slug, onClose }: {
  slug: string;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const submit = useCreatePublicClinicContactRequest();
  const phoneDigits = contact.replace(/\D/g, "");
  const canSubmit = name.trim().length >= 2 && phoneDigits.length >= 10 && phoneDigits.length <= 15
    && /^[+\d\s().-]+$/.test(contact) && !!message.trim() && consent;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit || submit.isPending) return;
    setError("");
    try {
      const result = await submit.mutateAsync({
        slug, data: { name: name.trim(), contact: contact.trim(), message: message.trim(), consent },
      });
      setSuccess(result.message);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submit.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Falar com a clínica</DialogTitle>
          <DialogDescription>Deixe seus dados e um recado. A equipe da clínica entrará em contato.</DialogDescription>
        </DialogHeader>
        {success ? (
          <div className="space-y-4">
            <div role="status" className="space-y-1">
              <p className="font-semibold">{success}</p>
            </div>
            <Button onClick={onClose}>Concluir</Button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <fieldset disabled={submit.isPending} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="public-contact-name">Seu nome</Label>
                <Input id="public-contact-name" autoComplete="name" required minLength={2} maxLength={120}
                  value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="public-contact-details">Telefone para contato</Label>
                <Input id="public-contact-details" type="tel" autoComplete="tel" inputMode="tel"
                  placeholder="(11) 99999-9999" required maxLength={24}
                  value={contact} onChange={(event) => setContact(formatPhone(event.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="public-contact-message">Seu recado</Label>
                <Textarea id="public-contact-message" required minLength={1} maxLength={2000} rows={5}
                  value={message} onChange={(event) => setMessage(event.target.value)} />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
                Autorizo a clínica a usar meu nome e contato para responder a este recado.
              </label>
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" type="submit" disabled={!canSubmit || submit.isPending}>
              {submit.isPending ? "Enviando..." : "Enviar recado"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
