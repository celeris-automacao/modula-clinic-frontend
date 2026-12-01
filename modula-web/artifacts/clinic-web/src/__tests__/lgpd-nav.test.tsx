/**
 * Integration test: clinic_owner sees "Privacidade & LGPD" in the sidebar nav;
 * other staff roles do not.
 *
 * We render AppShell with a mocked `useGetMe` return value and assert the nav
 * link is (or isn't) present in the rendered DOM.
 */

import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";

// ── Pass lucide-react through unchanged (icons render as SVGs in jsdom) ────────
vi.mock("lucide-react", async (importOriginal) => {
  return await importOriginal();
});

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: vi.fn(),
  useGetClinicSettings: vi.fn(() => ({ data: undefined })),
  useGetClinicBranding: vi.fn(() => ({ data: undefined })),
  useListMyClinics: vi.fn(() => ({ data: undefined })),
  useSelectClinic: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useGetUnreadMessageCount: vi.fn(() => ({ data: undefined })),
  getGetUnreadMessageCountQueryKey: vi.fn(() => ["unread"]),
  useGetClinicPublicPageLink: vi.fn(() => ({ data: undefined })),
}));

vi.mock("wouter", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useLocation: vi.fn(() => ["/dashboard", vi.fn()]),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: vi.fn(() => ({
    clinicId: 1,
    setClinic: vi.fn(),
    signOut: vi.fn(),
  })),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: vi.fn(() => ({ clear: vi.fn(), invalidateQueries: vi.fn() })),
}));

vi.mock("@/hooks/useChatEvents", () => ({
  useChatEvents: vi.fn(),
}));

vi.mock("@/utils/logoSrc", () => ({
  logoSrc: vi.fn(() => null),
}));

vi.mock("@/components/PortalBrandMark", () => ({
  PortalBrandMark: () => <div data-testid="portal-brandmark" />,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({ toast: vi.fn() })),
}));

vi.mock("@/components/Avatar", () => ({
  UserAvatar: () => <div data-testid="user-avatar" />,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: React.PropsWithChildren<object>) => (
    <button {...(props as any)}>{children}</button>
  ),
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// ── Import after all mocks ─────────────────────────────────────────────────────

import { useGetMe } from "@workspace/api-client-react";
import { AppShell } from "@/components/layout/AppShell";

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeUser(role: string) {
  return { id: 1, email: "user@clinica.dev", name: "Test User", role, avatarUrl: null };
}

function renderShell(role: string) {
  (useGetMe as ReturnType<typeof vi.fn>).mockReturnValue({ data: makeUser(role) });
  return render(<AppShell><div data-testid="page-content" /></AppShell>);
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe("AppShell sidebar nav — Privacidade & LGPD visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("clinic_owner sees the 'Privacidade & LGPD' nav item", () => {
    renderShell("clinic_owner");
    expect(screen.getByText("Privacidade & LGPD")).toBeDefined();
  });

  it("clinic_owner 'Privacidade & LGPD' link points to /lgpd", () => {
    renderShell("clinic_owner");
    // Text lives inside <span> → <a> (AppShell) → <a href="/lgpd"> (Link mock)
    const link = screen.getByText("Privacidade & LGPD").closest("a[href]");
    expect(link?.getAttribute("href")).toBe("/lgpd");
  });

  it("profissional_saude does NOT see the 'Privacidade & LGPD' nav item", () => {
    renderShell("profissional_saude");
    expect(screen.queryByText("Privacidade & LGPD")).toBeNull();
  });

  it("secretaria does NOT see the 'Privacidade & LGPD' nav item", () => {
    renderShell("secretaria");
    expect(screen.queryByText("Privacidade & LGPD")).toBeNull();
  });

  it.each([
    ["clinic_owner", true, true],
    ["secretaria", true, false],
    ["profissional_saude", false, false],
  ])("shows leads and activity for %s according to its permissions", (role, leads, activity) => {
    renderShell(role);
    expect(!!screen.queryByText("Solicitações e Leads")).toBe(leads);
    expect(!!screen.queryByText("Atividade")).toBe(activity);
  });

  it("does not show restricted navigation while the profile is loading", () => {
    (useGetMe as ReturnType<typeof vi.fn>).mockReturnValue({ data: undefined });
    render(<AppShell><div /></AppShell>);
    expect(screen.queryByText("Solicitações e Leads")).toBeNull();
    expect(screen.queryByText("Atividade")).toBeNull();
  });
});
