import { useQuery } from "@tanstack/react-query";
import { z } from "zod/v4";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/date";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const demoDate = z.iso.date();
const billingSchema = z.object({
  version: z.literal(1),
  clinics: z.array(z.object({
    clinicId: z.number().int().positive(),
    nextChargeDate: demoDate,
    amountCents: z.number().int().nonnegative(),
    cardBrand: z.literal("Visa"),
    cardLast4: z.literal("4242"),
    history: z.array(z.object({ date: demoDate, amountCents: z.number().int().nonnegative() })),
  })),
});

export async function loadDemoBilling() {
  const response = await fetch(`${import.meta.env.BASE_URL}__local_demo__/billing.json`, { cache: "no-store" });
  // The optional manifest exists only after running the local demo seed.
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Não foi possível carregar a demonstração de cobrança (${response.status}).`);
  if (!response.headers.get("content-type")?.includes("application/json")) {
    // Vite serves the SPA fallback when the optional manifest does not exist.
    if (response.headers.get("content-type")?.includes("text/html")) return null;
    throw new Error("O arquivo local de demonstração de cobrança não é JSON.");
  }
  return billingSchema.parse(await response.json());
}

function money(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function DemoBilling() {
  const { clinicId } = useAuth();
  const enabled = import.meta.env.DEV && ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname) && clinicId !== null;
  const query = useQuery({
    queryKey: ["local-demo-billing", clinicId],
    queryFn: loadDemoBilling,
    enabled,
    retry: false,
    staleTime: 0,
  });
  if (!enabled) return null;
  if (query.error) return <p role="alert" className="text-sm text-destructive">Erro ao carregar a cobrança simulada. Execute novamente o seed local de demonstração.</p>;
  const billing = query.data?.clinics.find((item) => item.clinicId === clinicId);
  if (!billing) return null;

  return (
    <Card className="border-amber-300 bg-amber-50/50">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          Próxima cobrança no cartão <Badge variant="outline">SIMULAÇÃO LOCAL</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Dados fictícios para homologação. Nenhum cartão foi cadastrado e nenhuma cobrança será realizada.
          Este exemplo não acompanha alterações do plano.
        </p>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt className="text-sm text-muted-foreground">Data simulada</dt><dd className="font-semibold">{formatDate(billing.nextChargeDate)}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Valor simulado</dt><dd className="font-semibold">{money(billing.amountCents)}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Cartão fictício</dt><dd className="font-semibold">{billing.cardBrand} •••• {billing.cardLast4}</dd></div>
        </dl>
        <div>
          <h3 className="mb-2 text-sm font-medium">Histórico fictício</h3>
          <ul className="space-y-1 text-sm">
            {billing.history.map((item) => (
              <li key={item.date} className="flex flex-wrap justify-between gap-2">
                <span>{formatDate(item.date)}</span><span>{money(item.amountCents)} — Pago (simulado)</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
