import { createReminderHook } from "./reminders";

export const useWeightReminder = createReminderHook({
  key: "weightReminder",
  title: "Hora de se pesar! ⚖️",
  body: "Registre seu peso hoje e acompanhe seu progresso 💪",
  navigateTo: "/log-weight",
  mode: "daily-interval",
  frequencyOptions: [
    { value: 7, label: "Semanal" },
    { value: 14, label: "Quinzenal" },
    { value: 30, label: "Mensal" },
  ],
  defaultFrequency: 7,
  defaultHour: 8,
  defaultMinute: 0,
  syncField: "weight",
});
