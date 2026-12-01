import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, CreditCard } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  getListAppointmentsQueryKey,
  getGetFinanceRevenueQueryKey,
  getGetFinanceCommissionsQueryKey,
  getGetFinanceSummaryQueryKey,
  useUpdateAppointment,
  type AppointmentPaymentMethod,
} from "@workspace/api-client-react";

const PAYMENT_METHOD_LABELS: Record<AppointmentPaymentMethod, string> = {
  dinheiro: "Dinheiro",
  cartao: "Cartão",
  pix: "PIX",
  convenio: "Convênio",
  outro: "Outro",
};

const PAYMENT_METHOD_OPTIONS = Object.keys(PAYMENT_METHOD_LABELS) as AppointmentPaymentMethod[];

interface QuickPayPopoverProps {
  appointmentId: number;
  isPaid: boolean;
  paymentMethod: AppointmentPaymentMethod | null;
  period: string;
}

export function QuickPayPopover({ appointmentId, isPaid, paymentMethod, period }: QuickPayPopoverProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<AppointmentPaymentMethod>(
    paymentMethod ?? "dinheiro"
  );
  const [saving, setSaving] = useState(false);

  const updateAppointment = useUpdateAppointment();

  async function handleConfirmPaid() {
    setSaving(true);
    try {
      await updateAppointment.mutateAsync({
        appointmentId,
        data: { isPaid: true, paymentMethod: selectedMethod },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetFinanceRevenueQueryKey({ period }) }),
        queryClient.invalidateQueries({ queryKey: getGetFinanceCommissionsQueryKey({ period }) }),
        queryClient.invalidateQueries({ queryKey: getGetFinanceSummaryQueryKey({ period }) }),
      ]);
      setOpen(false);
      toast({ title: "Pagamento registrado" });
    } catch {
      toast({ title: "Erro ao registrar pagamento", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleUndo() {
    setSaving(true);
    try {
      await updateAppointment.mutateAsync({
        appointmentId,
        data: { isPaid: false },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetFinanceRevenueQueryKey({ period }) }),
        queryClient.invalidateQueries({ queryKey: getGetFinanceCommissionsQueryKey({ period }) }),
        queryClient.invalidateQueries({ queryKey: getGetFinanceSummaryQueryKey({ period }) }),
      ]);
      setOpen(false);
      toast({ title: "Pagamento desfeito" });
    } catch {
      toast({ title: "Erro ao desfazer pagamento", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (isPaid) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-200 transition-colors cursor-pointer"
            title="Clique para desfazer pagamento"
          >
            Pago
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-3" align="start">
          <p className="text-sm font-medium mb-1">Consulta marcada como paga</p>
          {paymentMethod && (
            <p className="text-xs text-muted-foreground mb-3">
              Método: {PAYMENT_METHOD_LABELS[paymentMethod]}
            </p>
          )}
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleUndo}
            disabled={saving}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
            Desfazer pagamento
          </Button>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover open={open} onOpenChange={(o) => {
      if (o) setSelectedMethod(paymentMethod ?? "dinheiro");
      setOpen(o);
    }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors cursor-pointer"
          title="Clique para registrar pagamento"
        >
          <CreditCard className="h-3 w-3" />
          Pendente
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <p className="text-sm font-semibold mb-3">Registrar pagamento</p>
        <div className="space-y-2 mb-3">
          <Label className="text-xs">Método de pagamento</Label>
          <Select
            value={selectedMethod}
            onValueChange={(v) => setSelectedMethod(v as AppointmentPaymentMethod)}
          >
            <SelectTrigger className="h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <SelectItem key={m} value={m} className="text-sm">
                  {PAYMENT_METHOD_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={() => setOpen(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button size="sm" className="flex-1" onClick={handleConfirmPaid} disabled={saving}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
            Confirmar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
