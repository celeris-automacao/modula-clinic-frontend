import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/Avatar";
import { Droplet, Scale, BellOff } from "lucide-react";
import type { PatientReminderSettings } from "@workspace/api-client-react";

interface ReminderSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  avatarUrl?: string | null;
  reminderSettings?: PatientReminderSettings | null;
}

const WATER_FREQUENCY_LABELS: Record<number, string> = {
  1: "A cada 1h",
  2: "A cada 2h",
  3: "A cada 3h",
  4: "A cada 4h",
  6: "A cada 6h",
};

const WEIGHT_FREQUENCY_LABELS: Record<number, string> = {
  7: "Semanal",
  14: "Quinzenal",
  30: "Mensal",
};

function formatTime(hour?: number | null, minute?: number | null): string | null {
  if (hour === null || hour === undefined || minute === null || minute === undefined) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function ReminderRow({
  icon,
  label,
  enabled,
  hour,
  minute,
  frequency,
  frequencyLabels,
}: {
  icon: React.ReactNode;
  label: string;
  enabled?: boolean | null;
  hour?: number | null;
  minute?: number | null;
  frequency?: number | null;
  frequencyLabels: Record<number, string>;
}) {
  const configured = enabled !== null && enabled !== undefined;
  const time = formatTime(hour, minute);

  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-foreground">{label}</p>
          {configured ? (
            <Badge
              variant={enabled ? "default" : "secondary"}
              className={enabled ? "bg-green-100 text-green-700 hover:bg-green-100" : ""}
            >
              {enabled ? "Ativado" : "Desativado"}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              Não configurado
            </Badge>
          )}
        </div>
        {configured && enabled ? (
          <p className="text-xs text-muted-foreground mt-1">
            {time ? `Horário: ${time}` : ""}
            {time && frequency ? " · " : ""}
            {frequency ? (frequencyLabels[frequency] ?? `A cada ${frequency}`) : ""}
          </p>
        ) : configured ? (
          <p className="text-xs text-muted-foreground mt-1">Paciente desativou este lembrete.</p>
        ) : (
          <p className="text-xs text-muted-foreground mt-1">
            O paciente ainda não abriu esta seção no app.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * View-only panel showing a patient's water and weigh-in reminder settings,
 * as synced from their mobile app. Scheduling remains entirely on-device —
 * this is a read-only mirror for clinic staff visibility.
 */
export function ReminderSettingsDialog({
  open,
  onOpenChange,
  patientName,
  avatarUrl,
  reminderSettings,
}: ReminderSettingsDialogProps) {
  const hasAnySettings =
    reminderSettings &&
    ((reminderSettings.water?.enabled ?? null) !== null || (reminderSettings.weight?.enabled ?? null) !== null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <UserAvatar name={patientName} avatarUrl={avatarUrl} size="sm" colorClass="bg-primary/10 text-primary" />
            Lembretes de {patientName}
          </DialogTitle>
          <DialogDescription>
            Configuração de lembretes do app móvel, sincronizada a partir do dispositivo do paciente. Somente
            visualização — a agenda dos lembretes continua sendo gerenciada localmente no telefone.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <ReminderRow
            icon={<Droplet className="h-4 w-4 text-blue-500" />}
            label="Lembrete de água"
            enabled={reminderSettings?.water?.enabled}
            hour={reminderSettings?.water?.hour}
            minute={reminderSettings?.water?.minute}
            frequency={reminderSettings?.water?.frequency}
            frequencyLabels={WATER_FREQUENCY_LABELS}
          />
          <ReminderRow
            icon={<Scale className="h-4 w-4 text-primary" />}
            label="Lembrete de pesagem"
            enabled={reminderSettings?.weight?.enabled}
            hour={reminderSettings?.weight?.hour}
            minute={reminderSettings?.weight?.minute}
            frequency={reminderSettings?.weight?.frequency}
            frequencyLabels={WEIGHT_FREQUENCY_LABELS}
          />
          {!hasAnySettings && (
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              <BellOff className="h-4 w-4 shrink-0" />
              Este paciente ainda não configurou nenhum lembrete no app móvel.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
