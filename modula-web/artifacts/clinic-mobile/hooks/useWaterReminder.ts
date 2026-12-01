import { createReminderHook } from "./reminders";

export const useWaterReminder = createReminderHook({
  key: "waterReminder",
  title: "Hora de beber água! 💧",
  body: "Não esqueça de registrar sua ingestão de água hoje",
  navigateTo: "/log-water",
  mode: "hourly",
  frequencyOptions: [
    { value: 1, label: "A cada 1h" },
    { value: 2, label: "A cada 2h" },
    { value: 3, label: "A cada 3h" },
    { value: 4, label: "A cada 4h" },
    { value: 6, label: "A cada 6h" },
  ],
  defaultFrequency: 4,
  defaultHour: 10,
  defaultMinute: 0,
  syncField: "water",
});
