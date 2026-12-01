export type MealLabel = "breakfast" | "lunch" | "dinner" | "snack" | "other";

export const MEAL_LABELS: Record<MealLabel, { label: string; icon: string; color: string }> = {
  breakfast: { label: "Café da manhã", icon: "sunrise", color: "#f59e0b" },
  lunch: { label: "Almoço", icon: "sun", color: "#10b981" },
  dinner: { label: "Jantar", icon: "moon", color: "#8b5cf6" },
  snack: { label: "Lanche", icon: "coffee", color: "#3b82f6" },
  other: { label: "Outro", icon: "more-horizontal", color: "#6b7280" },
};

export function buildMealPhotoUri(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) return null;
  return `https://${domain}/api/storage${photoUrl}`;
}
