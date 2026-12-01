/**
 * Unit tests for AuthContext persistence round-trip.
 *
 * Verifies that after `signIn` + `selectClinic`, a simulated cold-start
 * (unmount → remount of AuthProvider) restores the full staff auth state
 * from AsyncStorage — token, userId, role, selectedClinicId, and
 * selectedClinicName — exactly as written.
 */

import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react-native";
import { AuthProvider, useAuth } from "../context/AuthContext";

// ─── In-memory AsyncStorage mock ─────────────────────────────────────────────
// A minimal but realistic mock: reads and writes actually propagate so that
// a second AuthProvider mount sees what the first one wrote.
const store: Record<string, string> = {};

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn((key: string) => Promise.resolve(store[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => {
    store[key] = value;
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    delete store[key];
    return Promise.resolve();
  }),
  multiGet: jest.fn((keys: string[]) =>
    Promise.resolve(keys.map((k) => [k, store[k] ?? null]))
  ),
  multiRemove: jest.fn((keys: string[]) => {
    keys.forEach((k) => delete store[k]);
    return Promise.resolve();
  }),
}));

// ─── Mock: react-native (Alert) ───────────────────────────────────────────────
jest.mock("react-native", () => ({
  Alert: { alert: jest.fn() },
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
// Use a stable mock object so tests can assert against the same reference.
const mockQueryClient = { clear: jest.fn() };
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => mockQueryClient,
}));

// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
jest.mock("@workspace/api-client-react", () => ({
  setAuthTokenGetter: jest.fn(),
  setOnUnauthorized: jest.fn(),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

// ─── Setup / Teardown ─────────────────────────────────────────────────────────
beforeEach(() => {
  // Wipe the in-memory store before each test for isolation.
  Object.keys(store).forEach((k) => delete store[k]);
  jest.clearAllMocks();
  mockQueryClient.clear.mockClear();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("AuthContext — staff clinic persistence across cold-start", () => {
  it("restores token, userId, and staff role after a cold-start", async () => {
    // First mount: sign in as a profissional_saude.
    const { result: first, unmount } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(first.current.isLoading).toBe(false));

    await act(async () => {
      await first.current.signIn("tok_abc123", "user-42", "profissional_saude");
    });

    expect(first.current.isSignedIn).toBe(true);
    expect(first.current.role).toBe("profissional_saude");

    // Simulate backgrounding the app.
    unmount();

    // Second mount: fresh AuthProvider reads from AsyncStorage.
    const { result: second } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(second.current.isLoading).toBe(false));

    expect(second.current.isSignedIn).toBe(true);
    expect(second.current.token).toBe("tok_abc123");
    expect(second.current.userId).toBe("user-42");
    expect(second.current.role).toBe("profissional_saude");
  });

  it("restores selectedClinicId and selectedClinicName after signIn + selectClinic", async () => {
    const { result: first, unmount } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(first.current.isLoading).toBe(false));

    await act(async () => {
      await first.current.signIn("tok_xyz", "user-99", "clinic_owner");
    });

    await act(async () => {
      await first.current.selectClinic(7, "Clínica Saúde Total");
    });

    expect(first.current.selectedClinicId).toBe(7);
    expect(first.current.selectedClinicName).toBe("Clínica Saúde Total");

    unmount();

    // Cold-start: new provider should reload clinic selection.
    const { result: second } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(second.current.isLoading).toBe(false));

    expect(second.current.selectedClinicId).toBe(7);
    expect(second.current.selectedClinicName).toBe("Clínica Saúde Total");
    expect(second.current.role).toBe("clinic_owner");
  });

  it("preserves the role=profissional_saude across background/reopen", async () => {
    const { result: first, unmount } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(first.current.isLoading).toBe(false));

    await act(async () => {
      await first.current.signIn("tok_staff", "user-55", "profissional_saude");
      await first.current.selectClinic(3, "Clínica Bem Viver");
    });

    unmount();

    const { result: second } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(second.current.isLoading).toBe(false));

    // Role must survive — not defaulted to "patient".
    expect(second.current.role).toBe("profissional_saude");
    expect(second.current.selectedClinicId).toBe(3);
    expect(second.current.selectedClinicName).toBe("Clínica Bem Viver");
    expect(second.current.isSignedIn).toBe(true);
  });

  it("clears selectedClinicId after a fresh signIn (new session starts without a clinic)", async () => {
    // Populate store as if a previous session had chosen a clinic.
    const { result: first, unmount } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(first.current.isLoading).toBe(false));

    await act(async () => {
      await first.current.signIn("old-token", "old-user", "clinic_owner");
      await first.current.selectClinic(5, "Clínica Antiga");
    });

    unmount();

    // Second session: sign in again — clinic selection must be cleared.
    const { result: second } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(second.current.isLoading).toBe(false));

    await act(async () => {
      await second.current.signIn("new-token", "new-user", "profissional_saude");
    });

    expect(second.current.selectedClinicId).toBe(null);
    expect(second.current.selectedClinicName).toBe(null);
  });

  it("returns isSignedIn=false and no clinic on a fresh app with empty storage", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isSignedIn).toBe(false);
    expect(result.current.selectedClinicId).toBe(null);
    expect(result.current.selectedClinicName).toBe(null);
    expect(result.current.role).toBe(null);
  });

  it("clears all stored values including clinic after signOut", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.signIn("tok_abc", "user-1", "clinic_owner");
      await result.current.selectClinic(2, "Clínica Demo");
    });

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.isSignedIn).toBe(false);
    expect(result.current.selectedClinicId).toBe(null);

    // Verify AsyncStorage is also cleared (cold-start after sign-out shows empty state).
    const { result: after } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(after.current.isLoading).toBe(false));

    expect(after.current.isSignedIn).toBe(false);
    expect(after.current.selectedClinicId).toBe(null);
    expect(after.current.role).toBe(null);
  });
});

// ─── 401 / session-expiry ─────────────────────────────────────────────────────

describe("AuthContext — session expiry (401) clears the session", () => {
  it("invokes signOut(true) when the onUnauthorized callback fires, setting isSignedIn=false and showing the Alert", async () => {
    const { setOnUnauthorized } = jest.requireMock("@workspace/api-client-react");
    const { Alert } = jest.requireMock("react-native");

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Sign in so we start from an authenticated state.
    await act(async () => {
      await result.current.signIn("tok_expiry", "user-401", "patient");
    });

    expect(result.current.isSignedIn).toBe(true);

    // Capture the most-recently registered onUnauthorized callback.
    const registeredCallback: (() => void) | undefined =
      setOnUnauthorized.mock.calls.at(-1)?.[0];
    expect(typeof registeredCallback).toBe("function");

    // Simulate the API layer receiving a 401 and firing the callback.
    // Note: the callback calls async signOut() without awaiting it, so we use
    // waitFor to avoid a timing race between the state update and the assertion.
    act(() => {
      registeredCallback!();
    });
    await waitFor(() => expect(result.current.isSignedIn).toBe(false));

    // isSignedIn must be false and the expired-session Alert must have been shown.
    expect(Alert.alert).toHaveBeenCalledWith(
      "Sessão expirada",
      expect.any(String),
      expect.any(Array),
    );
  });

  it("clears the onUnauthorized callback (passes null) when the AuthProvider unmounts", async () => {
    const { setOnUnauthorized } = jest.requireMock("@workspace/api-client-react");

    const { result, unmount } = renderHook(() => useAuth(), { wrapper });

    // Wait until the provider has finished its initial load so the effect
    // registration has already fired at least once.
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Confirm a non-null handler was registered.
    expect(
      setOnUnauthorized.mock.calls.some(
        (c: Parameters<typeof setOnUnauthorized>) => typeof c[0] === "function",
      ),
    ).toBe(true);

    // Unmount — the useEffect cleanup must call setOnUnauthorized(null).
    unmount();

    const lastCall: Parameters<typeof setOnUnauthorized> | undefined =
      setOnUnauthorized.mock.calls.at(-1);
    expect(lastCall?.[0]).toBeNull();
  });
});

// ─── Sign-out: query cache clearing on shared devices ────────────────────────

describe("AuthContext — signOut clears the query cache", () => {
  it("calls queryClient.clear() on signOut so a second user on the same device never sees the first user's cached data", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.signIn("tok_patient_a", "user-patient-a", "patient");
    });

    expect(mockQueryClient.clear).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.signOut();
    });

    expect(mockQueryClient.clear).toHaveBeenCalledTimes(1);
  });
});

// ─── Sign-out: session clearing and cold-start gate ──────────────────────────

describe("AuthContext — signOut clears session and blocks re-entry", () => {
  it("resets isSignedIn, role, and selectedClinicId to null/false immediately after signOut", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.signIn("tok_staff", "user-10", "profissional_saude");
      await result.current.selectClinic(3, "Clínica Exemplo");
    });

    expect(result.current.isSignedIn).toBe(true);
    expect(result.current.role).toBe("profissional_saude");
    expect(result.current.selectedClinicId).toBe(3);

    await act(async () => {
      await result.current.signOut();
    });

    // All three fields must be cleared in-memory immediately — no stale state.
    expect(result.current.isSignedIn).toBe(false);
    expect(result.current.role).toBe(null);
    expect(result.current.selectedClinicId).toBe(null);
  });

  it("cold-start after sign-out finds empty AsyncStorage and stays on login screen (isSignedIn=false)", async () => {
    // First session: sign in and then sign out.
    const { result: session, unmount } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(session.current.isLoading).toBe(false));

    await act(async () => {
      await session.current.signIn("tok_patient", "user-77", "patient");
    });

    expect(session.current.isSignedIn).toBe(true);

    await act(async () => {
      await session.current.signOut();
    });

    // Simulate the app being closed after sign-out.
    unmount();

    // Cold-start: a brand-new AuthProvider mount reads from AsyncStorage.
    // All keys were removed by signOut, so isSignedIn must remain false —
    // the user stays on the login screen instead of being let back in.
    const { result: coldStart } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(coldStart.current.isLoading).toBe(false));

    expect(coldStart.current.isSignedIn).toBe(false);
    expect(coldStart.current.token).toBe(null);
    expect(coldStart.current.userId).toBe(null);
    expect(coldStart.current.role).toBe(null);
    expect(coldStart.current.selectedClinicId).toBe(null);
  });
});
