import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { memoryLocation } from "wouter/memory-location";

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({ data: { id: 7, role: "secretaria" }, isLoading: false }),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ isSignedIn: true, signOut: vi.fn() }),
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
vi.mock("@/pages/patient-new", () => ({ default: () => <div>Novo paciente mock</div> }));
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
vi.mock("@/pages/package-detail", () => ({ default: () => <div>Package detail</div> }));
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

describe("App — secretary route guard", () => {
  it("redirects /patients/new to agenda for secretaria", () => {
    window.history.pushState({}, "", "/patients/new");
    render(<App />);
    expect(screen.getByText("Agenda mock")).toBeInTheDocument();
    expect(screen.queryByText("Novo paciente mock")).toBeNull();
  });
});
