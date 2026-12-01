/**
 * Integration tests for the PatientsPage 'sem meta' filter chip.
 *
 * These tests render the full PatientsPage with:
 *   - a real wouter MemoryRouter (so URL-driven filterNoGoal state works)
 *   - mocked @workspace/api-client-react hooks backed by a mutable fixture
 *   - mocked AppShell / AuthContext to avoid unrelated infrastructure
 *
 * The critical regression path tested here is:
 *   filter toggled ON  →  all patients receive goals (noGoalCount → 0)
 *   →  badge must stay hidden while the chip remains clickable.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import React from "react";

import PatientsPage from "./patients";

/* ------------------------------------------------------------------ */
/* Mutable patient fixtures                                             */
/* ------------------------------------------------------------------ */

type PatientStub = { id: number; name: string; dailyCalorieGoal: number | null; role: string };

const ANA: PatientStub  = { id: 1, name: "Ana",   dailyCalorieGoal: 1800, role: "patient" };
const BRUNO: PatientStub = { id: 2, name: "Bruno", dailyCalorieGoal: null, role: "patient" };
const CARLA: PatientStub = { id: 3, name: "Carla", dailyCalorieGoal: null, role: "patient" };

let _patients: PatientStub[] = [];
const useListPatientsMock = vi.fn();

/* ------------------------------------------------------------------ */
/* Module mocks                                                         */
/* ------------------------------------------------------------------ */

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ signOut: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  Toaster: () => null,
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({ data: { id: 99, role: "profissional_saude" }, isLoading: false }),
  useListPatients: (...args: unknown[]) => {
    useListPatientsMock(...args);
    return { data: _patients, isLoading: false };
  },
  useListDoctors: () => ({ data: [], isLoading: false }),
  useListUpcomingBirthdays: () => ({ data: [] }),
  useAssignDoctor: () => ({ mutate: vi.fn() }),
  useResendPatientInvite: () => ({ mutate: vi.fn() }),
  useGetClinicSettings: () => ({ data: null }),
  useGetClinicBranding: () => ({ data: null }),
  getListPatientsQueryKey: () => ["patients"],
  getListDoctorsQueryKey: () => ["doctors"],
}));

/* ------------------------------------------------------------------ */
/* Render helper                                                        */
/* ------------------------------------------------------------------ */

function makeWrapper(loc: ReturnType<typeof memoryLocation>) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper() {
    return (
      <QueryClientProvider client={qc}>
        <Router hook={loc.hook}>
          <PatientsPage />
        </Router>
      </QueryClientProvider>
    );
  }
  return Wrapper;
}

/* ------------------------------------------------------------------ */
/* Tests                                                                */
/* ------------------------------------------------------------------ */

describe("PatientsPage — 'sem meta' chip: filter-on then all goals assigned", () => {
  let loc: ReturnType<typeof memoryLocation>;

  beforeEach(() => {
    loc = memoryLocation({ path: "/patients", record: true });
    _patients = [];
    useListPatientsMock.mockClear();
  });

  it("requests and labels only patients with a check-in this week when opened from the dashboard", () => {
    loc = memoryLocation({ path: "/patients?activeThisWeek=true", record: true });
    const Wrapper = makeWrapper(loc);
    render(<Wrapper />);

    expect(useListPatientsMock).toHaveBeenCalledWith(
      expect.objectContaining({ activeThisWeek: true }),
    );
    expect(screen.getByText("0 pacientes com check-in nesta semana")).toBeInTheDocument();
  });

  it("count badge shows the correct initial noGoalCount before any interaction", () => {
    _patients = [ANA, BRUNO, CARLA];
    const Wrapper = makeWrapper(loc);
    render(<Wrapper />);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("count badge disappears when filter is active and the last patient without a goal receives one", async () => {
    const user = userEvent.setup();
    _patients = [ANA, BRUNO];
    const Wrapper = makeWrapper(loc);
    const { rerender } = render(<Wrapper />);

    expect(screen.getByText("1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));

    expect(screen.getByText("1")).toBeInTheDocument();

    _patients = [ANA, { ...BRUNO, dailyCalorieGoal: 2000 }];

    await act(async () => {
      rerender(<Wrapper />);
    });

    expect(screen.queryByText("1")).toBeNull();
    expect(screen.queryByText("0")).toBeNull();
  });

  it("chip button stays in the DOM when filter is on and noGoalCount reaches 0", async () => {
    const user = userEvent.setup();
    _patients = [BRUNO];
    const Wrapper = makeWrapper(loc);
    const { rerender } = render(<Wrapper />);

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));

    _patients = [{ ...BRUNO, dailyCalorieGoal: 1500 }];
    await act(async () => { rerender(<Wrapper />); });

    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });

  it("step-by-step goal assignment: badge tracks correctly then disappears at 0 (filter stays on)", async () => {
    const user = userEvent.setup();
    _patients = [ANA, BRUNO, CARLA];
    const Wrapper = makeWrapper(loc);
    const { rerender } = render(<Wrapper />);

    expect(screen.getByText("2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));

    _patients = [ANA, { ...BRUNO, dailyCalorieGoal: 1800 }, CARLA];
    await act(async () => { rerender(<Wrapper />); });
    expect(screen.getByText("1")).toBeInTheDocument();

    _patients = [ANA, { ...BRUNO, dailyCalorieGoal: 1800 }, { ...CARLA, dailyCalorieGoal: 1600 }];
    await act(async () => { rerender(<Wrapper />); });
    expect(screen.queryByText("1")).toBeNull();
    expect(screen.queryByText("0")).toBeNull();
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });

  it("clicking the chip again after noGoalCount reaches 0 removes filter=no-goal from the URL", async () => {
    const user = userEvent.setup();
    _patients = [BRUNO];
    const Wrapper = makeWrapper(loc);
    const { rerender } = render(<Wrapper />);

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));

    _patients = [{ ...BRUNO, dailyCalorieGoal: 1500 }];
    await act(async () => { rerender(<Wrapper />); });

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));

    const recorded = loc.history ?? [];
    const lastPath = recorded[recorded.length - 1] ?? "";
    expect(lastPath).not.toContain("filter=no-goal");
  });

  it("no badge rendered when filter is toggled on while noGoalCount is already 0", async () => {
    const user = userEvent.setup();
    _patients = [ANA];
    const Wrapper = makeWrapper(loc);
    render(<Wrapper />);

    expect(screen.queryByText("0")).toBeNull();

    await user.click(screen.getByRole("button", { name: /sem meta nutricional/i }));

    expect(screen.queryByText("0")).toBeNull();
    expect(
      screen.getByRole("button", { name: /sem meta nutricional/i })
    ).toBeInTheDocument();
  });
});
