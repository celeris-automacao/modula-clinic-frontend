import { useState } from "react";
import { Link } from "wouter";
import { ApiError, customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PortalBrandMark } from "@/components/PortalBrandMark";
import { formatPhone } from "@/lib/input-masks";

function getErrorMessage(error: unknown) {
  if (error instanceof ApiError && typeof error.data === "object" && error.data !== null
    && "error" in error.data && typeof error.data.error === "string") return error.data.error;
  return "Não foi possível enviar sua solicitação. Tente novamente.";
}

export default function EnterpriseInquiryPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      await customFetch("/api/public/enterprise-inquiries", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          message: message.trim() || undefined,
          consent,
        }),
      });
      setSuccess(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-xl">
        <CardHeader className="space-y-3">
          <Link href="/" aria-label="Voltar ao início" className="w-fit">
            <PortalBrandMark size={40} />
          </Link>
          <CardTitle>Conheça o plano Enterprise</CardTitle>
          <CardDescription>
            Conte como podemos ajudar sua clínica. Nossa equipe comercial entrará em contato.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {success ? (
            <div className="space-y-4">
              <p role="status" className="font-medium">Solicitação recebida. Nossa equipe entrará em contato em breve.</p>
              <Link href="/login" className="text-sm text-primary underline underline-offset-4">Já tem uma conta? Acessar o sistema</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="enterprise-name">Nome completo</Label>
                <Input id="enterprise-name" autoComplete="name" required minLength={2} maxLength={120}
                  value={name} onChange={(event) => setName(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="enterprise-email">E-mail</Label>
                <Input id="enterprise-email" type="email" autoComplete="email" required maxLength={254}
                  value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="enterprise-phone">Telefone para contato</Label>
                <Input id="enterprise-phone" type="tel" autoComplete="tel" inputMode="tel"
                  placeholder="(11) 99999-9999" required maxLength={24}
                  value={phone} onChange={(event) => setPhone(formatPhone(event.target.value))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="enterprise-message">Como podemos ajudar? <span className="text-muted-foreground">(opcional)</span></Label>
                <Textarea id="enterprise-message" maxLength={1500} rows={4}
                  placeholder="Conte sobre sua clínica, equipe ou necessidade."
                  value={message} onChange={(event) => setMessage(event.target.value)} />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
                Autorizo a equipe comercial a usar meus dados para entrar em contato sobre a plataforma.
              </label>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button className="w-full" type="submit" disabled={sending}>
                {sending ? "Enviando..." : "Solicitar contato comercial"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
