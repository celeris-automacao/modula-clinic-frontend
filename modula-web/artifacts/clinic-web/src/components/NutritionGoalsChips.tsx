import { Flame, Dumbbell, Salad, Droplets, Utensils, Zap } from "lucide-react";
import type { NutritionGoals } from "@workspace/api-client-react";

interface Props {
  goals: Partial<NutritionGoals> | undefined | null;
  children?: React.ReactNode;
}

export function hasAnyNutritionGoal(goals: Partial<NutritionGoals> | undefined | null): boolean {
  if (goals == null) return false;
  return (
    goals.dailyCalorieGoal != null ||
    goals.dailyWaterGoalMl != null ||
    goals.dailyExerciseCalorieGoal != null ||
    goals.proteinGoalG != null ||
    goals.carbGoalG != null ||
    goals.fatGoalG != null ||
    goals.mealsPerDay != null
  );
}

export function NutritionGoalsChips({ goals, children }: Props) {
  if (!hasAnyNutritionGoal(goals)) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 mr-1">
        <Utensils className="h-3.5 w-3.5" />
        Metas nutricionais:
      </span>
      {goals!.dailyCalorieGoal != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 border border-amber-200">
          <Flame className="h-3 w-3" />
          {goals!.dailyCalorieGoal} kcal
        </span>
      )}
      {goals!.dailyWaterGoalMl != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 border border-sky-200">
          <Droplets className="h-3 w-3" />
          {goals!.dailyWaterGoalMl} ml água
        </span>
      )}
      {goals!.dailyExerciseCalorieGoal != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700 border border-orange-200">
          <Zap className="h-3 w-3" />
          {goals!.dailyExerciseCalorieGoal} kcal exercício
        </span>
      )}
      {goals!.proteinGoalG != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 border border-blue-200">
          <Dumbbell className="h-3 w-3" />
          {goals!.proteinGoalG}g prot.
        </span>
      )}
      {goals!.carbGoalG != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700 border border-green-200">
          <Salad className="h-3 w-3" />
          {goals!.carbGoalG}g carb.
        </span>
      )}
      {goals!.fatGoalG != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 border border-rose-200">
          <Droplets className="h-3 w-3" />
          {goals!.fatGoalG}g gord.
        </span>
      )}
      {goals!.mealsPerDay != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 border border-purple-200">
          <Utensils className="h-3 w-3" />
          {goals!.mealsPerDay}x/dia
        </span>
      )}
      {children}
    </div>
  );
}
