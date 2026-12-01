import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { NutritionGoalsChips, hasAnyNutritionGoal } from "./NutritionGoalsChips";

describe("hasAnyNutritionGoal", () => {
  it("returns false when goals is null", () => {
    expect(hasAnyNutritionGoal(null)).toBe(false);
  });

  it("returns false when goals is undefined", () => {
    expect(hasAnyNutritionGoal(undefined)).toBe(false);
  });

  it("returns false when all goal fields are null", () => {
    expect(
      hasAnyNutritionGoal({
        dailyCalorieGoal: null,
        proteinGoalG: null,
        carbGoalG: null,
        fatGoalG: null,
        mealsPerDay: null,
      })
    ).toBe(false);
  });

  it("returns false when all goal fields are undefined", () => {
    expect(hasAnyNutritionGoal({})).toBe(false);
  });

  it("returns true when dailyCalorieGoal is set", () => {
    expect(hasAnyNutritionGoal({ dailyCalorieGoal: 2000 })).toBe(true);
  });

  it("returns true when dailyCalorieGoal is 0 (falsy-zero edge case)", () => {
    expect(hasAnyNutritionGoal({ dailyCalorieGoal: 0 })).toBe(true);
  });

  it("returns true when proteinGoalG is 0 (falsy-zero edge case)", () => {
    expect(hasAnyNutritionGoal({ proteinGoalG: 0 })).toBe(true);
  });

  it("returns true when only one field is set", () => {
    expect(hasAnyNutritionGoal({ carbGoalG: 250 })).toBe(true);
    expect(hasAnyNutritionGoal({ fatGoalG: 70 })).toBe(true);
    expect(hasAnyNutritionGoal({ mealsPerDay: 5 })).toBe(true);
  });
});

describe("NutritionGoalsChips", () => {
  it("renders nothing when goals is undefined", () => {
    const { container } = render(<NutritionGoalsChips goals={undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when goals is null", () => {
    const { container } = render(<NutritionGoalsChips goals={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when all goal fields are null", () => {
    const { container } = render(
      <NutritionGoalsChips
        goals={{
          dailyCalorieGoal: null,
          proteinGoalG: null,
          carbGoalG: null,
          fatGoalG: null,
          mealsPerDay: null,
        }}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders the chip row when at least one goal is set", () => {
    render(<NutritionGoalsChips goals={{ dailyCalorieGoal: 2000 }} />);
    expect(screen.getByText("Metas nutricionais:")).toBeInTheDocument();
    expect(screen.getByText(/2000 kcal/)).toBeInTheDocument();
  });

  it("shows a zero calorie goal as a chip (0 is not null)", () => {
    render(<NutritionGoalsChips goals={{ dailyCalorieGoal: 0 }} />);
    expect(screen.getByText(/0 kcal/)).toBeInTheDocument();
  });

  it("shows a zero protein goal as a chip (0 is not null)", () => {
    render(<NutritionGoalsChips goals={{ proteinGoalG: 0 }} />);
    expect(screen.getByText(/0g prot\./)).toBeInTheDocument();
  });

  it("only renders chips for non-null goals", () => {
    render(
      <NutritionGoalsChips
        goals={{ dailyCalorieGoal: 1800, proteinGoalG: null, carbGoalG: 200 }}
      />
    );
    expect(screen.getByText(/1800 kcal/)).toBeInTheDocument();
    expect(screen.getByText(/200g carb\./)).toBeInTheDocument();
    expect(screen.queryByText(/prot\./)).toBeNull();
    expect(screen.queryByText(/gord\./)).toBeNull();
  });

  it("renders all five chips when all goals are set", () => {
    render(
      <NutritionGoalsChips
        goals={{
          dailyCalorieGoal: 2000,
          proteinGoalG: 150,
          carbGoalG: 250,
          fatGoalG: 65,
          mealsPerDay: 5,
        }}
      />
    );
    expect(screen.getByText(/2000 kcal/)).toBeInTheDocument();
    expect(screen.getByText(/150g prot\./)).toBeInTheDocument();
    expect(screen.getByText(/250g carb\./)).toBeInTheDocument();
    expect(screen.getByText(/65g gord\./)).toBeInTheDocument();
    expect(screen.getByText(/5x\/dia/)).toBeInTheDocument();
  });

  it("renders children when goals are present", () => {
    render(
      <NutritionGoalsChips goals={{ dailyCalorieGoal: 2000 }}>
        <button>Editar</button>
      </NutritionGoalsChips>
    );
    expect(screen.getByText("Editar")).toBeInTheDocument();
  });

  it("does not render children when goals row is hidden", () => {
    render(
      <NutritionGoalsChips goals={null}>
        <button>Editar</button>
      </NutritionGoalsChips>
    );
    expect(screen.queryByText("Editar")).toBeNull();
  });
});
