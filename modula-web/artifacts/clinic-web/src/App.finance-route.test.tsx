import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";

let role: "clinic_owner" | "profissional_saude" | "secretaria" | "patient" | null = "clinic_owner";

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () =>
    role ? { data: { id: 7, role, clinicId: 1 }, isLoading: false } : { data: null, isLoading: false },
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ isSignedIn: role !== null, clinicId: 1, signOut: vi.fn() }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/PortalBrandMark", () => ({
  PORTAL_NAME: "Portal",
  PortalBrandMark: () => null,
}));

vi.mock("@/components/ui/toaster", () => ({
  Toaster: () => null,
}));

vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/pages/agenda", () => ({ default: () => <div>Agenda mock</div> }));
vi.mock("@/pages/not-found", () => ({ default: () => <div>404</div> }));
vi.mock("@/pages/login", () => ({ default: () => <div>Login</div> }));
vi.mock("@/pages/register", () => ({ default: () => <div>Register</div> }));
vi.mock("@/pages/change-password", () => ({ default: () => <div>Change</div> }));
vi.mock("@/pages/forgot-password", () => ({ default: () => <div>Forgot</div> }));
vi.mock("@/pages/reset-password", () => ({ default: () => <div>Reset</div> }));
vi.mock("@/pages/select-clinic", () => ({ default: () => <div>Select clinic</div> }));
vi.mock("@/pages/dashboard", () => ({ default: () => <div>Dashboard</div> }));
vi.mock("@/pages/patients", () => ({ default: () => <div>Patients</div> }));
vi.mock("@/pages/patient-detail", () => ({ default: () => <div>Patient detail</div> }));
vi.mock("@/pages/doctors", () => ({ default: () => <div>Doctors</div> }));
vi.mock("@/pages/secretaries", () => ({ default: () => <div>Secretaries</div> }));
vi.mock("@/pages/conversations", () => ({ default: () => <div>Conversations</div> }));
vi.mock("@/pages/comunidade", () => ({ default: () => <div>Comunidade</div> }));
vi.mock("@/pages/leads", () => ({ default: () => <div>Leads</div> }));
vi.mock("@/pages/activity", () => ({ default: () => <div>Activity</div> }));
vi.mock("@/pages/billing", () => ({ default: () => <div>Billing</div> }));
vi.mock("@/pages/finance", () => ({ default: () => <div>Finance</div> }));
vi.mock("@/pages/branding", () => ({ default: () => <div>Branding</div> }));
vi.mock("@/pages/clinics", () => ({ default: () => <div>Clinics</div> }));
vi.mock("@/pages/clinic-detail", () => ({ default: () => <div>Clinic detail</div> }));
vi.mock("@/pages/profile", () => ({ default: () => <div>Profile</div> }));
vi.mock("@/pages/admin-clinics", () => ({ default: () => <div>Admin clinics</div> }));
vi.mock("@/pages/admin-clinic-detail", () => ({ default: () => <div>Admin clinic detail</div> }));
vi.mock("@/pages/public-page", () => ({ default: () => <div>Public page</div> }));
vi.mock("@/pages/public-clinic", () => ({ default: () => <div>Public clinic</div> }));
vi.mock("@/pages/lgpd", () => ({ default: () => <div>LGPD</div> }));
vi.mock("@/pages/forms", () => ({ default: () => <div>Forms</div> }));
vi.mock("@/pages/packages", () => ({ default: () => <div>Packages</div> }));

import App from "./App";

beforeEach(() => {
  role = "clinic_owner";
});

describe("App finance route access", () => {
  it("keeps clinic_owner on the finance page route", () => {
    window.history.pushState({}, "", "/finance");
    render(<App />);
    expect(screen.queryByText("Login")).toBeNull();
  });

  it("blocks secretaria and profissional on /finance", () => {
    role = "secretaria";
    window.history.pushState({}, "", "/finance");
    render(<App />);
    expect(screen.getAllByText("404").length).toBeGreaterThan(0);

    role = "profissional_saude";
    window.history.pushState({}, "", "/finance");
    render(<App />);
    expect(screen.getAllByText("404").length).toBeGreaterThan(0);
  });

  it("redirects anonymous users to login", () => {
    role = null;
    window.history.pushState({}, "", "/finance");
    render(<App />);
    expect(screen.getByText("Login")).toBeInTheDocument();
  });
});
