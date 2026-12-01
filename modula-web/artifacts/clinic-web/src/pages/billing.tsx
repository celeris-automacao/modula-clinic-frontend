import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DemoBilling } from "@/components/DemoBilling";
import { ApiError, customFetch, useGetClinicSettings, useUpdateClinicSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CheckCircle2,
  Users,
  Zap,
  Crown,
  Building2,
  ArrowRight,
  AlertCircle,
  Mail,
} from "lucide-react";

type PlanId = "basic" | "pro" | "professional" | "enterprise";

interface Plan {
  id: PlanId;
  label: string;
  price: string;
  priceNote?: string;
  doctorLimit: number | null;
  description: string;
  focus: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  borderColor: string;
  recommended?: boolean;
}

const PLANS: Plan[] = [
  {
    id: "basic",
    label: "Basic",
    price: "R$ 149",
    priceNote: "/ mês",
    doctorLimit: 2,
    description: "Até 2 médicos / profissionais",
    focus: "Ideal para consultórios particulares e profissionais autônomos iniciando no mercado.",
    icon: Zap,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
    borderColor: "border-blue-200",
  },
  {
    id: "pro",
    label: "Pro",
    price: "R$ 299",
    priceNote: "/ mês",
    doctorLimit: 5,
    description: "Até 5 profissionais da saúde",
    focus: "O melhor custo-benefício para clínicas em fase ativa de crescimento e expansão de equipe.",
    icon: Users,
    color: "text-emerald-600",
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-300",
    recommended: true,
  },
  {
    id: "professional",
    label: "Professional",
    price: "R$ 499",
    priceNote: "/ mês",
    doctorLimit: 10,
    description: "Até 10 profissionais da saúde",
    focus: "Solução robusta e completa para clínicas consolidadas com times estabelecidos.",
    icon: Crown,
    color: "text-violet-600",
    bgColor: "bg-violet-50",
    borderColor: "border-violet-200",
  },
  {
    id: "enterprise",
    label: "Enterprise",
    price: "A partir de R$ 799",
    priceNote: "/ mês",
    doctorLimit: null,
    description: "Mais de 10 profissionais da saúde",
    focus: "Grandes clínicas, policlínicas, redes médicas ou franquias com alta demanda e fluxos complexos.",
    icon: Building2,
    color: "text-slate-700",
    bgColor: "bg-slate-50",
    borderColor: "border-slate-200",
  },
];

const ENTERPRISE_INQUIRY_EXAMPLE =
  "Somos uma clínica em expansão, com duas unidades e 15 profissionais. Estamos com dificuldade para centralizar a agenda e acompanhar os indicadores das equipes. Gostaríamos de conhecer o plano Enterprise da Modula Clinic.";

function getInquiryErrorMessage(error: unknown): string {
  if (error instanceof ApiError && typeof error.data === "object" && error.data !== null) {
    const apiError = "error" in error.data ? error.data.error : undefined;
    if (typeof apiError === "string" && apiError.trim()) {
      return apiError;
    }
  }

  return "Não foi possível enviar agora. Tente novamente mais tarde.";
}

export default function BillingPage() {
  const { data: settings, refetch } = useGetClinicSettings();
  const updatePlan = useUpdateClinicSettings();

  const [confirmPlan, setConfirmPlan] = useState<Plan | null>(null);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [enterpriseInquiryOpen, setEnterpriseInquiryOpen] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryError, setInquiryError] = useState("");
  const [inquirySending, setInquirySending] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [cancelSubscriptionOpen, setCancelSubscriptionOpen] = useState(false);
  const [cancelInterestShown, setCancelInterestShown] = useState(false);

  const currentPlan = settings?.plan ?? "basic";
  const doctorCount = settings?.doctorCount ?? 0;
  const doctorLimit = settings?.doctorLimit ?? 2;

  function handleChangePlan(plan: Plan) {
    if (plan.id === "enterprise") {
      setEnterpriseInquiryOpen(true);
      setInquiryError("");
      setInquirySent(false);
      setInquiryMessage((message) => message || ENTERPRISE_INQUIRY_EXAMPLE);
      return;
    }
    if (plan.id === currentPlan) return;
    setConfirmPlan(plan);
    setError("");
  }

  async function confirmChange() {
    if (!confirmPlan || confirmPlan.id === "enterprise") return;
    setUpdating(true);
    setError("");
    try {
      await updatePlan.mutateAsync({ data: { plan: confirmPlan.id } });
      await refetch();
      setConfirmPlan(null);
    } catch {
      setError("Erro ao atualizar plano. Tente novamente.");
    } finally {
      setUpdating(false);
    }
  }

  async function submitEnterpriseInquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInquirySending(true);
    setInquiryError("");
    try {
      await customFetch<{ received: boolean }>("/api/clinic/plan-inquiry", {
        method: "POST",
        body: JSON.stringify({ message: inquiryMessage.trim() || undefined }),
      });
      setEnterpriseInquiryOpen(false);
      setInquiryMessage("");
      setInquirySent(true);
    } catch (requestError) {
      setInquiryError(getInquiryErrorMessage(requestError));
    } finally {
      setInquirySending(false);
    }
  }

  const usagePct = doctorLimit ? Math.min((doctorCount / doctorLimit) * 100, 100) : 0;
  const usageColor =
    usagePct >= 90 ? "bg-red-500" : usagePct >= 70 ? "bg-amber-500" : "bg-emerald-500";

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground">Plano & Uso</h1>
          <p className="text-muted-foreground mt-1">
            Gerencie o plano da clínica e acompanhe o uso atual.
          </p>
        </div>

        {import.meta.env.DEV && <DemoBilling />}

        {/* Current usage card */}
        <Card className="border-2 border-primary/20 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Plano atual: <span className="text-primary">{settings?.planLabel ?? "—"}</span>
              <Badge className="ml-1">{settings?.planPrice ?? ""}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-muted-foreground">Profissionais cadastrados</span>
                <span className="font-semibold">
                  {doctorCount} / {doctorLimit ?? "∞"}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${usageColor}`}
                  style={{ width: doctorLimit ? `${usagePct}%` : "30%" }}
                />
              </div>
              {doctorLimit && usagePct >= 90 && (
                <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Você está próximo do limite. Considere fazer upgrade.
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2 border-t border-primary/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Ao efetivar o cancelamento, seu plano continua ativo até o fim do período já pago e
                não haverá cobrança no próximo ciclo.
              </p>
              <Button
                variant="ghost"
                className="shrink-0 text-destructive hover:text-destructive"
                onClick={() => {
                  setCancelInterestShown(false);
                  setCancelSubscriptionOpen(true);
                }}
              >
                Cancelar assinatura
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Plan comparison */}
        <div>
          <h2 className="text-lg font-semibold mb-4">Escolha o plano ideal</h2>
          {inquirySent && (
            <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Solicitação de demonstração registrada nos leads da sua clínica. O envio direto à equipe Modula Clinic ainda não está disponível.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PLANS.map((plan) => {
              const isCurrent = plan.id === currentPlan;
              const isEnterprise = plan.id === "enterprise";
              const Icon = plan.icon;

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl border-2 p-5 transition-all ${
                    isCurrent
                      ? "border-primary shadow-md bg-primary/5"
                      : `${plan.borderColor} bg-card hover:shadow-md`
                  }`}
                >
                  {plan.recommended && !isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-emerald-600 text-white shadow-sm text-[11px] px-2">
                        Recomendado
                      </Badge>
                    </div>
                  )}
                  {isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-primary text-primary-foreground shadow-sm text-[11px] px-2">
                        Plano atual
                      </Badge>
                    </div>
                  )}

                  {/* Icon + label */}
                  <div className={`inline-flex items-center justify-center h-10 w-10 rounded-xl mb-3 ${plan.bgColor}`}>
                    <Icon className={`h-5 w-5 ${plan.color}`} />
                  </div>
                  <h3 className="font-bold text-lg text-foreground">{plan.label}</h3>

                  {/* Price */}
                  <div className="mt-1 mb-3">
                    <span className="text-2xl font-extrabold text-foreground">{plan.price}</span>
                    {plan.priceNote && (
                      <span className="text-sm text-muted-foreground ml-1">{plan.priceNote}</span>
                    )}
                  </div>

                  {/* Capacity */}
                  <div className={`flex items-center gap-1.5 text-sm font-medium mb-2 ${plan.color}`}>
                    <Users className="h-4 w-4" />
                    {plan.description}
                  </div>

                  {/* Focus */}
                  <p className="text-xs text-muted-foreground leading-relaxed flex-1">
                    {plan.focus}
                  </p>
                  {isEnterprise && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Fale com a Modula Clinic para avaliar as necessidades da sua clínica. A solicitação não altera o plano automaticamente.
                    </p>
                  )}

                  {/* Action */}
                  <Button
                    className={`mt-4 w-full gap-1.5 ${isEnterprise ? "h-auto min-h-11 flex-wrap whitespace-normal px-2 py-2 text-center leading-tight" : ""} ${isCurrent && !isEnterprise ? "bg-primary/10 text-primary hover:bg-primary/20" : ""}`}
                    variant={isCurrent && !isEnterprise ? "ghost" : isEnterprise ? "outline" : "default"}
                    disabled={updating || inquirySending || (isCurrent && !isEnterprise)}
                    onClick={() => handleChangePlan(plan)}
                  >
                    {isEnterprise ? (
                      <>
                        <Mail className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 whitespace-normal break-words">Solicitar contato comercial</span>
                      </>
                    ) : isCurrent ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Plano atual
                      </>
                    ) : (
                      <>
                        {plan.doctorLimit && plan.doctorLimit > (doctorLimit ?? 0)
                          ? "Fazer upgrade"
                          : plan.doctorLimit && plan.doctorLimit < (doctorLimit ?? 0)
                          ? "Fazer downgrade"
                          : "Selecionar"}{" "}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Feature comparison table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resumo dos planos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 pr-4 font-medium text-muted-foreground">Recurso</th>
                    <th className="text-center py-2 px-3 font-medium">Basic</th>
                    <th className="text-center py-2 px-3 font-medium text-emerald-600">Pro</th>
                    <th className="text-center py-2 px-3 font-medium">Professional</th>
                    <th className="text-center py-2 px-3 font-medium">Enterprise</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "Profissionais", values: ["2", "5", "10", "10+"] },
                    { label: "Pacientes", values: ["Ilimitado", "Ilimitado", "Ilimitado", "Ilimitado"] },
                    { label: "Check-ins & XP", values: ["✓", "✓", "✓", "✓"] },
                    { label: "Materiais ao paciente", values: ["✓", "✓", "✓", "✓"] },
                    { label: "Dashboard & relatórios", values: ["✓", "✓", "✓", "✓"] },
                    { label: "Suporte prioritário", values: ["—", "—", "✓", "✓"] },
                    { label: "Suporte dedicado", values: ["—", "—", "—", "✓"] },
                  ].map((row) => (
                    <tr key={row.label} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-2.5 pr-4 text-muted-foreground">{row.label}</td>
                      {row.values.map((v, i) => (
                        <td key={i} className="text-center py-2.5 px-3">
                          <span className={v === "✓" ? "text-emerald-600 font-semibold" : v === "—" ? "text-muted-foreground" : "font-medium"}>
                            {v}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={cancelSubscriptionOpen}
        onOpenChange={(open) => {
          setCancelSubscriptionOpen(open);
          if (!open) setCancelInterestShown(false);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Cancelar assinatura</DialogTitle>
            <DialogDescription>
              Quando o cancelamento for efetivado, você mantém o acesso ao plano até o fim do
              período já pago. No próximo ciclo, não haverá cobrança.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Esta é uma prévia da opção de cancelamento. A integração com o Mercado Pago ainda
              não está ativa; portanto, esta ação não cancela sua assinatura nem impede cobranças.
            </p>
            {cancelInterestShown && (
              <p role="status" className="text-sm text-muted-foreground">
                Entendemos seu interesse. Nenhuma solicitação foi enviada ou salva, e seu plano e
                suas cobranças permanecem inalterados.
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelSubscriptionOpen(false)}
              >
                Fechar
              </Button>
              {!cancelInterestShown && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setCancelInterestShown(true)}
                >
                  Tenho interesse em cancelar
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={enterpriseInquiryOpen}
        onOpenChange={(open) => {
          if (!open && inquirySending) return;
          setEnterpriseInquiryOpen(open);
          if (open) {
            setInquiryError("");
            setInquirySent(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Falar com a Modula Clinic sobre o plano Enterprise</DialogTitle>
            <DialogDescription>
              Escreva sua mensagem para a Modula Clinic. Por enquanto, ela será registrada como uma solicitação de demonstração nos leads da sua clínica; o canal direto ainda não está disponível.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitEnterpriseInquiry} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="enterprise-inquiry-message" className="text-sm font-medium">
                Mensagem para a Modula Clinic
              </label>
              <textarea
                id="enterprise-inquiry-message"
                value={inquiryMessage}
                onChange={(event) => setInquiryMessage(event.target.value)}
                required
                maxLength={1500}
                rows={4}
                placeholder="Conte sobre a necessidade da sua clínica."
                className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="text-xs text-muted-foreground">
                Mensagem fictícia de demonstração — edite para descrever a necessidade da sua clínica.
              </p>
            </div>
            {inquiryError && (
              <p role="alert" className="text-sm text-destructive">{inquiryError}</p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setEnterpriseInquiryOpen(false)} disabled={inquirySending}>
                Cancelar
              </Button>
              <Button type="submit" className="gap-2" disabled={inquirySending}>
                {inquirySending ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Enviando...
                  </>
                ) : (
                  <>
                    Enviar solicitação <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm plan change dialog */}
      <Dialog open={!!confirmPlan} onOpenChange={(o) => !o && setConfirmPlan(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {confirmPlan?.doctorLimit && confirmPlan.doctorLimit < (doctorLimit ?? 0)
                ? "Fazer downgrade para "
                : "Fazer upgrade para "}
              Plano {confirmPlan?.label}
            </DialogTitle>
            <DialogDescription>
              {confirmPlan?.doctorLimit && confirmPlan.doctorLimit < (doctorLimit ?? 0)
                ? `O novo limite será de ${confirmPlan.doctorLimit} profissionais. Você atualmente tem ${doctorCount} cadastrados.`
                : `Novo limite: ${confirmPlan?.doctorLimit ?? "ilimitado"} profissionais da saúde.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            {confirmPlan?.doctorLimit != null &&
              doctorCount > confirmPlan.doctorLimit && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>
                    Você tem {doctorCount} profissionais cadastrados, mas o plano {confirmPlan.label} permite
                    apenas {confirmPlan.doctorLimit}. Remova {doctorCount - confirmPlan.doctorLimit} profissional(is)
                    antes de fazer o downgrade.
                  </span>
                </div>
              )}
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmPlan(null)}>
                Cancelar
              </Button>
              <Button
                onClick={confirmChange}
                disabled={
                  updating ||
                  (confirmPlan?.doctorLimit != null && doctorCount > confirmPlan.doctorLimit)
                }
                className="gap-1.5"
              >
                {updating && (
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Confirmar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
