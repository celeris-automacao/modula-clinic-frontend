import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

let signedIn = true;
let role: "clinic_owner" | "profissional_saude" | "secretaria" | "patient" | null = "clinic_owner";

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => (role ? { data: { id: 1, role }, isLoading: false } : { data: null, isLoading: false }),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ isSignedIn: signedIn, clinicId: 1, signOut: vi.fn() }),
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

vi.mock("@/pages/dashboard", () => ({ default: () => <div>Dashboard mock</div> }));
vi.mock("@/pages/login", () => ({ default: () => <div>Login</div> }));
vi.mock("@/pages/not-found", () => ({ default: () => <div>404</div> }));
vi.mock("@/pages/agenda", () => ({ default: () => <div>Agenda mock</div> }));
vi.mock("@/pages/patients", () => ({ default: () => <div>Patients</div> }));
vi.mock("@/pages/patient-detail", () => ({ default: () => <div>Patient detail</div> }));
vi.mock("@/pages/patient-new", () => ({ default: () => <div>Patient new</div> }));
vi.mock("@/pages/doctors", () => ({ default: () => <div>Doctors</div> }));
vi.mock("@/pages/secretaries", () => ({ default: () => <div>Secretaries</div> }));
vi.mock("@/pages/conversations", () => ({ default: () => <div>Conversations</div> }));
vi.mock("@/pages/comunidade", () => ({ default: () => <div>Comunidade</div> }));
vi.mock("@/pages/leads", () => ({ default: () => <div>Leads</div> }));
vi.mock("@/pages/activity", () => ({ default: () => <div>Activity</div> }));
vi.mock("@/pages/billing", () => ({ default: () => <div>Billing</div> }));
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
vi.mock("@/pages/finance", () => ({ default: () => <div>Finance</div> }));

import App from "./App";

describe("App dashboard route", () => {
  it("keeps clinic_owner on dashboard", () => {
    signedIn = true;
    role = "clinic_owner";
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(screen.getByText("Dashboard mock")).toBeInTheDocument();
  });

  it("shows login to anonymous users", () => {
    signedIn = false;
    role = null;
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(screen.getByText("Login")).toBeInTheDocument();
  });

  it("renders dashboard mock for staff roles", () => {
    signedIn = true;
    role = "secretaria";
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(screen.getByText("Dashboard mock")).toBeInTheDocument();
  });

  it.each([
    ["profissional_saude", "/leads", "404"],
    ["profissional_saude", "/activity", "404"],
    ["secretaria", "/leads", "Leads"],
    ["secretaria", "/activity", "404"],
    ["clinic_owner", "/leads", "Leads"],
    ["clinic_owner", "/activity", "Activity"],
  ] as const)("restricts %s access to %s", (userRole, path, expected) => {
    signedIn = true;
    role = userRole;
    window.history.pushState({}, "", path);
    render(<App />);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
