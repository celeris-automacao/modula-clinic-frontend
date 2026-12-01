import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import {
  ApiError,
  customFetch,
  useCreatePublicPackageContactRequest,
  type PublicCarePackage,
} from "@workspace/api-client-react";
import { StorageImage } from "@/components/StorageImage";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BadgeCheck, Clock3, ExternalLink, Users } from "lucide-react";
import { formatPhone } from "@/lib/input-masks";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const SPECIALTY_LABELS: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Clínica geral",
  other: "Especialista",
};

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getErrorMessage(error: unknown) {
  if (error instanceof ApiError && typeof error.data === "object" && error.data !== null
    && "error" in error.data && typeof error.data.error === "string") {
    return error.data.error;
  }
  return "Não foi possível enviar seu cadastro. Tente novamente.";
}

function PublicProgramInterestDialog({
  packageId,
  programName,
  open,
  onClose,
}: {
  packageId: number;
  programName: string;
  open: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const submit = useCreatePublicPackageContactRequest();
  const digits = contact.replace(/\D/g, "");
  const canSubmit = name.trim().length >= 2 && digits.length >= 10 && digits.length <= 15
    && /^[+\d\s().-]+$/.test(contact) && consent;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit || submit.isPending) return;
    setError("");
    try {
      const result = await submit.mutateAsync({
        packageId,
        data: { name: name.trim(), contact: contact.trim(), consent: true },
      });
      setSuccess(result.message);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value && !submit.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tenho interesse neste programa</DialogTitle>
          <DialogDescription>
            Informe seus dados para que a equipe entre em contato sobre {programName}.
          </DialogDescription>
        </DialogHeader>
        {success ? (
          <div className="space-y-4">
            <p role="status" className="font-semibold">{success}</p>
            <Button onClick={onClose}>Concluir</Button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <fieldset disabled={submit.isPending} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="public-program-name">Seu nome</Label>
                <Input
                  id="public-program-name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="public-program-contact">Telefone com DDD</Label>
                <Input
                  id="public-program-contact"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="(11) 99999-9999"
                  required
                  maxLength={24}
                  value={contact}
                  onChange={(event) => setContact(formatPhone(event.target.value))}
                />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-1"
                />
                Autorizo a clínica a usar meu nome e telefone para falar comigo sobre este programa.
              </label>
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" type="submit" disabled={!canSubmit || submit.isPending}>
              {submit.isPending ? "Enviando..." : "Quero receber informações"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function PublicPackagePage() {
  const [, params] = useRoute("/programa/:packageId");
  const [interestOpen, setInterestOpen] = useState(false);
  const packageId = Number(params?.packageId);
  const validId = Number.isSafeInteger(packageId) && packageId > 0;
  const { data: program, isLoading, isError } = useQuery({
    queryKey: ["public-package", packageId],
    queryFn: () => customFetch<PublicCarePackage>(`/api/public/packages/${packageId}`),
    enabled: validId,
    retry: false,
  });

  if (!validId || isError) {
    return (
      <main className="min-h-screen bg-background px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Programa indisponível</h1>
        <p className="mt-2 text-muted-foreground">
          Este link pode ter expirado ou o programa não está mais ativo.
        </p>
      </main>
    );
  }

  if (isLoading || !program) {
    return (
      <main className="min-h-screen bg-background px-4 py-20 text-center text-muted-foreground">
        Carregando programa...
      </main>
    );
  }

  const color = program.primaryColor || "#16a34a";

  return (
    <main className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            {program.clinicLogoUrl && (
              <StorageImage
                src={program.clinicLogoUrl}
                alt="Logo da clínica"
                className="h-10 w-10 rounded-lg object-contain"
                fallback={null}
              />
            )}
            <div>
              <p className="font-semibold">{program.clinicName}</p>
              <p className="text-xs text-muted-foreground">Programa de atendimento</p>
            </div>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:py-16">
        <div className="space-y-3 text-center">
          <span
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium text-white"
            style={{ backgroundColor: color }}
          >
            <BadgeCheck className="h-4 w-4" />
            Conheça este programa
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{program.name}</h1>
          {program.description && (
            <p className="mx-auto max-w-2xl text-lg text-muted-foreground">{program.description}</p>
          )}
        </div>

        {program.images.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {program.images.map((image, index) => (
              <figure
                key={`${image.url}-${index}`}
                className={`overflow-hidden rounded-xl border bg-background ${index === 0 ? "sm:col-span-2" : ""}`}
              >
                <StorageImage
                  src={image.url}
                  alt={image.caption || `Imagem ${index + 1} do programa ${program.name}`}
                  className={`w-full object-cover ${index === 0 ? "max-h-[28rem]" : "h-56"}`}
                  fallback={<div className="h-56 bg-muted" />}
                />
                {image.caption && <figcaption className="px-4 py-2 text-sm text-muted-foreground">{image.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="h-2" style={{ backgroundColor: color }} />
          <CardContent className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Investimento</p>
              {program.originalPriceCents != null && (
                <p className="text-lg text-muted-foreground">
                  <s>
                  {formatPrice(program.originalPriceCents)}
                  </s>
                </p>
              )}
              <p className="text-4xl font-bold" style={{ color }}>{formatPrice(program.priceCents)}</p>
              <p className="text-sm text-muted-foreground">Valor total do programa</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-1">
              <div className="flex items-center gap-3">
                <Clock3 className="h-5 w-5" style={{ color }} />
                <div>
                  <p className="text-xs text-muted-foreground">Duração</p>
                  <p className="font-medium">{program.durationDays} dias</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5" style={{ color }} />
                <div>
                  <p className="text-xs text-muted-foreground">Atendimentos incluídos</p>
                  <p className="font-medium">
                    {program.slots.reduce((total, slot) => total + slot.quantity, 0)} atendimento(s)
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {program.slots.length > 0 && (
          <Card>
            <CardContent className="space-y-4 p-6 sm:p-8">
              <h2 className="text-xl font-semibold">O que está incluído</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {program.slots.map((slot, index) => (
                  <li key={`${slot.specialty}-${index}`} className="flex items-center gap-3 rounded-lg border p-4">
                    <BadgeCheck className="h-5 w-5 shrink-0" style={{ color }} />
                    <div className="min-w-0">
                      {slot.doctorName && <p className="font-medium">{slot.doctorName}</p>}
                      <p className="text-sm text-muted-foreground">
                        {SPECIALTY_LABELS[slot.specialty] ?? slot.specialty}
                        {" · "}
                        {slot.quantity} {slot.quantity === 1 ? "atendimento" : "atendimentos"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" style={{ backgroundColor: color }} onClick={() => setInterestOpen(true)}>
            Tenho interesse
          </Button>
          {program.clinicPageSlug && (
            <Button asChild variant="outline" size="lg">
              <a href={`${BASE}/p/${program.clinicPageSlug}`}>
                Conhecer a clínica <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
          )}
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Consulte a clínica para disponibilidade e condições do programa.
        </p>
      </section>
      <PublicProgramInterestDialog
        packageId={packageId}
        programName={program.name}
        open={interestOpen}
        onClose={() => setInterestOpen(false)}
      />
    </main>
  );
}
