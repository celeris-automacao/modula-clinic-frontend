/**
 * Unit tests for useConsentGuard (hooks/useConsentGuard.ts).
 *
 * Covers the cold-start / direct deep-link bypass path that auth.tsx does NOT
 * protect: a patient who already has a clinic-scoped token in AsyncStorage can
 * land on /(tabs) without going through the login flow.  The consent guard in
 * the tab layout must catch this and redirect to /lgpd-consent when the server
 * reports hasConsent === false.
 *
 * Scenarios tested:
 *  1. Cold-start: signed-in patient with no consent → redirect to /lgpd-consent
 *  2. Cold-start: signed-in patient with consent → no redirect
 *  3. Not signed in → query disabled, no redirect (splash/welcome screens)
 *  4. Query still loading (isSuccess: false) → no premature redirect
 *  5. Consent revoked mid-session (query refetch, hasConsent flips false) → redirect
 */

import { renderHook, act } from "@testing-library/react-native";
import { router } from "expo-router";

// ─── Mock: expo-router ────────────────────────────────────────────────────────
jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
}));

// ─── Mock: AuthContext ────────────────────────────────────────────────────────
let mockIsSignedIn = true;

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ isSignedIn: mockIsSignedIn }),
}));

// ─── Mock: @workspace/api-client-react ───────────────────────────────────────
const mockUseGetMyConsent = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useGetMyConsent: (...args: unknown[]) => mockUseGetMyConsent(...args),
  getGetMyConsentQueryKey: () => ["/api/patients/me/consent"],
}));

// ─── Import hook after all mocks ─────────────────────────────────────────────
import { useConsentGuard } from "../hooks/useConsentGuard";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setupConsent(hasConsent: boolean) {
  mockUseGetMyConsent.mockReturnValue({ data: { hasConsent }, isSuccess: true });
}

function setupConsentPending() {
  mockUseGetMyConsent.mockReturnValue({ data: undefined, isSuccess: false });
}

// ─── Setup / Teardown ─────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockIsSignedIn = true;
  setupConsentPending();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("useConsentGuard", () => {
  it("redirects to /lgpd-consent on cold-start when hasConsent is false", () => {
    setupConsent(false);

    renderHook(() => useConsentGuard());

    expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/lgpd-consent");
  });

  it("does NOT redirect when hasConsent is true", () => {
    setupConsent(true);

    renderHook(() => useConsentGuard());

    expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");
  });

  it("does NOT redirect while the consent query is still loading (isSuccess: false)", () => {
    setupConsentPending();

    renderHook(() => useConsentGuard());

    expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");
  });

  it("passes enabled: false to the consent query when the user is not signed in", () => {
    mockIsSignedIn = false;
    setupConsentPending();

    renderHook(() => useConsentGuard());

    expect(mockUseGetMyConsent).toHaveBeenCalledWith(
      expect.objectContaining({
        query: expect.objectContaining({ enabled: false }),
      })
    );
    expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");
  });

  it("redirects when consent is revoked mid-session (query refetch returns hasConsent: false)", () => {
    // Patient starts with valid consent.
    setupConsent(true);

    const { rerender } = renderHook(() => useConsentGuard());

    expect(jest.mocked(router.replace)).not.toHaveBeenCalledWith("/lgpd-consent");

    // Consent is revoked server-side; simulate query refetch returning false.
    act(() => {
      mockUseGetMyConsent.mockReturnValue({
        data: { hasConsent: false },
        isSuccess: true,
      });
      rerender({});
    });

    expect(jest.mocked(router.replace)).toHaveBeenCalledWith("/lgpd-consent");
  });
});
