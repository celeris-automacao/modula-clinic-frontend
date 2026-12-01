/**
 * Unit tests: "Notificado por email em …" badge in the LGPD panel.
 *
 * Scenarios:
 *  1. An audit failure row WITH ownerNotifiedAt → badge appears with correct pt-BR timestamp.
 *  2. An audit failure row WITHOUT ownerNotifiedAt (null) → no badge rendered.
 *
 * The badge lives in the "Log de Acesso" tab, so each test clicks that tab first.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

// ── Passthrough lucide icons ───────────────────────────────────────────────────
vi.mock("lucide-react", async (importOriginal) => {
  return await importOriginal();
});

// ── Thin AppShell ──────────────────────────────────────────────────────────────
vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));

// ── Auth ───────────────────────────────────────────────────────────────────────
vi.mock("@/context/AuthContext", () => ({
  useAuth: vi.fn(() => ({ token: "tok-test", clinicId: 1, signOut: vi.fn() })),
}));

// ── Toast ─────────────────────────────────────────────────────────────────────
vi.mock("@/hooks/use-toast", () => ({
  useToast: vi.fn(() => ({ toast: vi.fn() })),
}));

// ── API hooks — these are overridden per-test via mockReturnValue ──────────────
const mockUseGetAuditFailures = vi.fn();
const mockUseGetAccessLogs = vi.fn(() => ({ data: [], isLoading: false }));
const mockUseResolveAuditFailure = vi.fn(() => ({ mutate: vi.fn(), isPending: false }));
const mockUseListDeletionRequests = vi.fn(() => ({ data: [], isLoading: false }));
const mockUseProcessDeletionRequest = vi.fn(() => ({ mutate: vi.fn(), isPending: false }));

vi.mock("@workspace/api-client-react", () => ({
  useGetAuditFailures: () => mockUseGetAuditFailures(),
  useGetAccessLogs: () => mockUseGetAccessLogs(),
  useResolveAuditFailure: () => mockUseResolveAuditFailure(),
  useListDeletionRequests: () => mockUseListDeletionRequests(),
  useProcessDeletionRequest: () => mockUseProcessDeletionRequest(),
  getListDeletionRequestsQueryKey: () => ["deletion-requests"],
}));

// ── Stub the /clinics/me/access-logs fetch (returns empty) ─────────────────────
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const real = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...real,
    useQuery: vi.fn(({ queryKey }: { queryKey: unknown[] }) => {
      if (Array.isArray(queryKey) && queryKey[0] === "access-logs") {
        return { data: [], isLoading: false };
      }
      return { data: undefined, isLoading: false };
    }),
  };
});

import LgpdPage from "./lgpd";

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeQC() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderPage() {
  return render(
    <QueryClientProvider client={makeQC()}>
      <LgpdPage />
    </QueryClientProvider>
  );
}

/** Switch to the "Log de Acesso" tab so the audit panel is visible. */
async function openAccessLogsTab() {
  const tab = screen.getByRole("tab", { name: /log de acesso/i });
  await act(async () => {
    await userEvent.click(tab);
  });
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe("LGPD audit failure — ownerNotifiedAt badge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseListDeletionRequests.mockReturnValue({ data: [], isLoading: false });
    mockUseGetAccessLogs.mockReturnValue({ data: [], isLoading: false });
    mockUseGetAccessLogs.mockReturnValue({ data: [], isLoading: false });
    mockUseProcessDeletionRequest.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockUseResolveAuditFailure.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  it("shows 'Notificado por email em …' badge when ownerNotifiedAt is set", async () => {
    const notifiedAt = "2025-06-15T14:30:00.000Z";

    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 42,
            clinicId: 1,
            accessorName: "Dr. Silva",
            accessorRole: "profissional_saude",
            patientId: 7,
            fieldsAccessed: ["cpf"],
            failedAt: "2025-06-15T14:00:00.000Z",
            ownerNotifiedAt: notifiedAt,
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    // Badge text must be visible
    const badge = screen.getByText(/notificado por email em/i);
    expect(badge).toBeDefined();

    // Timestamp must be formatted in pt-BR locale
    const expected = new Date(notifiedAt).toLocaleString("pt-BR");
    expect(badge.textContent).toContain(expected);
  });

  it("does NOT show the email badge when ownerNotifiedAt is null", async () => {
    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 43,
            clinicId: 1,
            accessorName: "Dr. Souza",
            accessorRole: "profissional_saude",
            patientId: 8,
            fieldsAccessed: ["rg"],
            failedAt: "2025-06-10T09:00:00.000Z",
            ownerNotifiedAt: null,
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    // The audit failure row itself must be present
    expect(screen.getByText(/dr. souza/i)).toBeDefined();

    // Badge must NOT be present
    expect(screen.queryByText(/notificado por email em/i)).toBeNull();
  });

  it("does NOT show the badge when ownerNotifiedAt is undefined", async () => {
    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 44,
            clinicId: 1,
            accessorName: "Dra. Lima",
            accessorRole: "profissional_saude",
            patientId: 9,
            fieldsAccessed: [],
            failedAt: "2025-06-12T11:00:00.000Z",
            // ownerNotifiedAt omitted → undefined
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    expect(screen.getByText(/dra. lima/i)).toBeDefined();
    expect(screen.queryByText(/notificado por email em/i)).toBeNull();
  });

  it("renders the pt-BR formatted timestamp that matches toLocaleString('pt-BR')", async () => {
    const iso = "2025-03-15T08:45:00.000Z";

    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 45,
            clinicId: 1,
            accessorName: "Teste TZ",
            accessorRole: "profissional_saude",
            patientId: 10,
            fieldsAccessed: [],
            failedAt: iso,
            ownerNotifiedAt: iso,
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    const badge = screen.getByText(/notificado por email em/i);
    // Compute the expected string exactly as the component does, so TZ is not hardcoded
    const expected = new Date(iso).toLocaleString("pt-BR");
    expect(badge.textContent).toContain(expected);
  });

  it("calls resolve mutation with correct id when 'Marcar como investigado' is clicked", async () => {
    const mutate = vi.fn();
    mockUseResolveAuditFailure.mockReturnValue({ mutate, isPending: false });

    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 99,
            clinicId: 1,
            accessorName: "Dr. Resolve",
            accessorRole: "profissional_saude",
            patientId: 11,
            fieldsAccessed: ["cpf"],
            failedAt: "2025-07-01T10:00:00.000Z",
            ownerNotifiedAt: "2025-07-01T10:05:00.000Z",
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    const button = screen.getByRole("button", { name: /marcar como investigado/i });
    await act(async () => {
      await userEvent.click(button);
    });

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({ id: 99 });
  });

  it("disables the 'Marcar como investigado' button while the resolve mutation is pending", async () => {
    mockUseResolveAuditFailure.mockReturnValue({ mutate: vi.fn(), isPending: true });

    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 100,
            clinicId: 1,
            accessorName: "Dr. Pending",
            accessorRole: "profissional_saude",
            patientId: 12,
            fieldsAccessed: ["cpf"],
            failedAt: "2025-07-01T10:00:00.000Z",
            ownerNotifiedAt: "2025-07-01T10:05:00.000Z",
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    const button = screen.getByRole("button", { name: /marcar como investigado/i });
    expect(button).toBeDisabled();
  });

  it("re-enables the button when the resolve mutation settles with an error", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockUseResolveAuditFailure.mockReturnValue({ mutate: vi.fn(), isPending: false, isError: true } as any);

    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 1,
        recent: [
          {
            id: 101,
            clinicId: 1,
            accessorName: "Dr. Error",
            accessorRole: "profissional_saude",
            patientId: 13,
            fieldsAccessed: ["cpf"],
            failedAt: "2025-07-01T10:00:00.000Z",
            ownerNotifiedAt: "2025-07-01T10:05:00.000Z",
          },
        ],
      },
    });

    renderPage();
    await openAccessLogsTab();

    const button = screen.getByRole("button", { name: /marcar como investigado/i });
    expect(button).not.toBeDisabled();
  });

  it("hides the audit failure panel entirely when count drops to 0 after resolution", async () => {
    mockUseGetAuditFailures.mockReturnValue({
      data: {
        count: 0,
        recent: [],
      },
    });

    renderPage();
    await openAccessLogsTab();

    // Panel heading must NOT be present
    expect(screen.queryByText(/falha de auditoria não investigada/i)).toBeNull();
    // "Marcar como investigado" button must NOT be present
    expect(screen.queryByRole("button", { name: /marcar como investigado/i })).toBeNull();
  });
});
