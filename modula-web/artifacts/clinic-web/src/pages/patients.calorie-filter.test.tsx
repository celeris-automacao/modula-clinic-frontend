import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hasNoGoal, NoGoalFilterChip } from "./patients";
import { Badge } from "@/components/ui/badge";
import { Flame } from "lucide-react";

type PatientStub = { id: number; dailyCalorieGoal?: number | null };

const patients: PatientStub[] = [
  { id: 1, dailyCalorieGoal: 2000 },
  { id: 2, dailyCalorieGoal: null },
  { id: 3, dailyCalorieGoal: 1500 },
  { id: 4, dailyCalorieGoal: null },
  { id: 5, dailyCalorieGoal: undefined },
];

describe("hasNoGoal predicate", () => {
  it("returns true when dailyCalorieGoal is null", () => {
    expect(hasNoGoal({ dailyCalorieGoal: null })).toBe(true);
  });

  it("returns true when dailyCalorieGoal is undefined", () => {
    expect(hasNoGoal({ dailyCalorieGoal: undefined })).toBe(true);
  });

  it("returns true when dailyCalorieGoal is absent", () => {
    expect(hasNoGoal({})).toBe(true);
  });

  it("returns false when dailyCalorieGoal is a positive number", () => {
    expect(hasNoGoal({ dailyCalorieGoal: 2000 })).toBe(false);
  });

  it("returns false when dailyCalorieGoal is zero (0 is not null)", () => {
    expect(hasNoGoal({ dailyCalorieGoal: 0 })).toBe(false);
  });
});

describe("calorie-goal filter chip: count", () => {
  it("noGoalCount matches the number of patients with dailyCalorieGoal == null", () => {
    const noGoalCount = patients.filter(hasNoGoal).length;
    const expectedCount = patients.filter(
      (p) => p.dailyCalorieGoal == null
    ).length;
    expect(noGoalCount).toBe(expectedCount);
  });

  it("noGoalCount is 3 for the fixture (null × 2, undefined × 1)", () => {
    const noGoalCount = patients.filter(hasNoGoal).length;
    expect(noGoalCount).toBe(3);
  });

  it("noGoalCount is 0 when every patient has a goal", () => {
    const allWithGoals: PatientStub[] = [
      { id: 1, dailyCalorieGoal: 1800 },
      { id: 2, dailyCalorieGoal: 2200 },
    ];
    expect(allWithGoals.filter(hasNoGoal).length).toBe(0);
  });

  it("noGoalCount equals the total list length when no patient has a goal", () => {
    const noneWithGoals: PatientStub[] = [
      { id: 1, dailyCalorieGoal: null },
      { id: 2, dailyCalorieGoal: null },
    ];
    expect(noneWithGoals.filter(hasNoGoal).length).toBe(noneWithGoals.length);
  });
});

describe("calorie-goal filter chip: filtered list", () => {
  it("when filter is active, only patients without a goal are returned", () => {
    const filtered = patients.filter(hasNoGoal);
    expect(filtered.every((p) => p.dailyCalorieGoal == null)).toBe(true);
  });

  it("when filter is active, patients with a goal are excluded", () => {
    const filtered = patients.filter(hasNoGoal);
    expect(filtered.some((p) => p.dailyCalorieGoal != null)).toBe(false);
  });

  it("when filter is inactive, the full list is returned unchanged", () => {
    const filtered = patients; // filterNoGoal === false
    expect(filtered).toHaveLength(patients.length);
  });

  it("filtered list ids match patients 2, 4, and 5 from the fixture", () => {
    const filtered = patients.filter(hasNoGoal);
    expect(filtered.map((p) => p.id)).toEqual([2, 4, 5]);
  });
});

const noop = () => {};

describe("'sem meta' chip — count badge visibility (NoGoalFilterChip)", () => {
  it("does not render the count badge when noGoalCount is 0", () => {
    render(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.getByText("Sem meta nutricional")).toBeInTheDocument();
    expect(screen.queryByText("0")).toBeNull();
  });

  it("still renders the chip button when noGoalCount is 0 so the filter can be toggled off", () => {
    render(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={false} onClick={noop} />
    );
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });

  it("renders the count inside the badge when noGoalCount > 0", () => {
    render(
      <NoGoalFilterChip noGoalCount={3} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("badge disappears when the last patient without a goal receives one (noGoalCount 1 → 0)", () => {
    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={1} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.getByText("1")).toBeInTheDocument();

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.queryByText("0")).toBeNull();
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });

  it("badge count updates correctly as patients receive goals (5 → 2 → 0)", () => {
    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={5} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.getByText("5")).toBeInTheDocument();

    rerender(
      <NoGoalFilterChip noGoalCount={2} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.getByText("2")).toBeInTheDocument();

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={false} onClick={noop} />
    );
    expect(screen.queryByText("0")).toBeNull();
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });
});

describe("'sem meta' chip — filter-on then all goals assigned (integration)", () => {
  it("count badge is hidden when filter is on and noGoalCount drops to 0", () => {
    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={3} filterNoGoal={true} onClick={noop} />
    );
    expect(screen.getByText("3")).toBeInTheDocument();

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={true} onClick={noop} />
    );
    expect(screen.queryByText("0")).toBeNull();
  });

  it("chip button stays in the DOM when filter is on and noGoalCount is 0", () => {
    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={2} filterNoGoal={true} onClick={noop} />
    );

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={true} onClick={noop} />
    );
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });

  it("chip remains clickable (onClick fires) when filter is on and noGoalCount is 0", async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={2} filterNoGoal={true} onClick={handleClick} />
    );

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={true} onClick={handleClick} />
    );

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("step-by-step reduction: badge updates while filter is on, then disappears at 0", () => {
    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={4} filterNoGoal={true} onClick={noop} />
    );
    expect(screen.getByText("4")).toBeInTheDocument();

    rerender(
      <NoGoalFilterChip noGoalCount={2} filterNoGoal={true} onClick={noop} />
    );
    expect(screen.getByText("2")).toBeInTheDocument();

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={true} onClick={noop} />
    );
    expect(screen.queryByText("0")).toBeNull();
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });

  it("no count badge rendered at any point when filter toggles on with noGoalCount already 0", async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    const { rerender } = render(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={false} onClick={handleClick} />
    );
    expect(screen.queryByText("0")).toBeNull();

    rerender(
      <NoGoalFilterChip noGoalCount={0} filterNoGoal={true} onClick={handleClick} />
    );
    expect(screen.queryByText("0")).toBeNull();
    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});

describe("calorie-goal badge rendering", () => {
  it("renders the kcal value when dailyCalorieGoal is set", () => {
    const goal = 1800;
    render(
      <Badge variant="secondary" className="text-orange-600 gap-1">
        <Flame className="h-3 w-3" />
        {goal} kcal/dia
      </Badge>
    );
    expect(screen.getByText(/1800 kcal\/dia/)).toBeInTheDocument();
  });

  it("renders 'sem meta' when dailyCalorieGoal is null", () => {
    const goal = null;
    render(
      <Badge variant="outline" className="text-muted-foreground gap-1">
        <Flame className="h-3 w-3" />
        {goal == null ? "sem meta" : `${goal} kcal/dia`}
      </Badge>
    );
    expect(screen.getByText("sem meta")).toBeInTheDocument();
  });

  it("renders the correct kcal for a zero goal (0 is not null)", () => {
    const goal = 0;
    render(
      <Badge variant="secondary" className="text-orange-600 gap-1">
        <Flame className="h-3 w-3" />
        {goal != null ? `${goal} kcal/dia` : "sem meta"}
      </Badge>
    );
    expect(screen.getByText(/0 kcal\/dia/)).toBeInTheDocument();
  });
});
