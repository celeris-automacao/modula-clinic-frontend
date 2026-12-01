/**
 * Component-level test for log-checkin.tsx.
 *
 * Verifies that:
 * 1. Two rapid presses on the save button result in exactly one API call
 *    (savingRef guard blocks the second call synchronously)
 * 2. The button is visually disabled (ActivityIndicator replaces the save text)
 *    while the create/update request is in-flight
 * 3. The button re-enables and shows its original label after the request completes
 */

import React from "react";
import { Platform } from "react-native";
import { render, fireEvent, act, waitFor } from "@testing-library/react-native";
import LogCheckInScreen from "../app/log-checkin";

// ─── Mock: safe area ──────────────────────────────────────────────────────────
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// ─── Mock: expo-router ────────────────────────────────────────────────────────
const mockRouterBack = jest.fn();
const mockRouterPush = jest.fn();
jest.mock("expo-router", () => ({
  router: { back: mockRouterBack, push: mockRouterPush },
}));

// ─── Mock: expo-haptics ───────────────────────────────────────────────────────
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Success: "success" },
}));

// ─── Mock: @expo/vector-icons ─────────────────────────────────────────────────
jest.mock("@expo/vector-icons", () => ({
  Feather: () => null,
}));

// ─── Mock: react-native-keyboard-controller ───────────────────────────────────
jest.mock("react-native-keyboard-controller", () => ({
  // require() is allowed inside jest.mock factories
  KeyboardAwareScrollView: require("react-native").ScrollView,
}));

// ─── Mock: useColors ─────────────────────────────────────────────────────────
jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({
    background: "#fff",
    foreground: "#000",
    muted: "#f0f0f0",
    mutedForeground: "#888",
    card: "#fff",
    border: "#ccc",
    primary: "#15A356",
    primaryForeground: "#fff",
  }),
}));

// ─── Mock: PhotoPicker ───────────────────────────────────────────────────────
jest.mock("@/components/PhotoPicker", () => ({
  PhotoPicker: () => null,
}));

// ─── Mock: KeyboardAwareScrollViewCompat ─────────────────────────────────────
jest.mock("@/components/KeyboardAwareScrollViewCompat", () => ({
  KeyboardAwareScrollViewCompat: ({
    children,
    ...rest
  }: {
    children: React.ReactNode;
    [key: string]: unknown;
  }) => {
    const { ScrollView } = require("react-native");
    return <ScrollView {...(rest as object)}>{children}</ScrollView>;
  },
}));

// ─── Mock: @tanstack/react-query ─────────────────────────────────────────────
const mockInvalidateQueries = jest.fn();
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

// ─── Mock: @workspace/api-client-react ────────────────────────────────────────
// mockMutateAsync is replaced per test via setMutateImpl() below.
const mockMutateAsync = jest.fn();

jest.mock("@workspace/api-client-react", () => ({
  useListCheckIns: () => ({ data: [] }),
  useListSabotageNotes: () => ({ data: [] }),
  useCreateCheckIn: () => ({ mutateAsync: mockMutateAsync }),
  useUpdateCheckIn: () => ({ mutateAsync: jest.fn() }),
  useCreateSabotageNote: () => ({ mutateAsync: jest.fn() }),
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Controllable promise — used for in-flight state tests */
function makeControllable() {
  let resolve: () => void = () => {};
  let reject: (e: Error) => void = () => {};
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Flush all pending microtasks (multiple ticks for deeply chained awaits) */
async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

// ─── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockInvalidateQueries.mockResolvedValue(undefined);
  Platform.OS = "ios" as typeof Platform.OS;
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("LogCheckInScreen — save button double-tap guard", () => {
  it("allows the first press to trigger the API call", async () => {
    mockMutateAsync.mockResolvedValue(undefined);

    const { getByText } = render(<LogCheckInScreen />);

    await act(async () => {
      fireEvent.press(getByText("Salvar nota"));
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
  });

  it("blocks a second rapid press — only one API call is made", async () => {
    const { promise, resolve } = makeControllable();
    mockMutateAsync.mockReturnValue(promise);

    const { getByText } = render(<LogCheckInScreen />);
    const saveBtn = getByText("Salvar nota");

    // Two rapid presses before any re-render
    fireEvent.press(saveBtn);
    fireEvent.press(saveBtn);

    // savingRef was set to true on the first call, blocking the second
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);

    // Resolve and clean up
    await act(async () => {
      resolve();
      await flushAsync();
    });
  });

  it("blocks multiple rapid presses — still exactly one API call", async () => {
    const { promise, resolve } = makeControllable();
    mockMutateAsync.mockReturnValue(promise);

    const { getByText } = render(<LogCheckInScreen />);
    const saveBtn = getByText("Salvar nota");

    fireEvent.press(saveBtn);
    fireEvent.press(saveBtn);
    fireEvent.press(saveBtn);
    fireEvent.press(saveBtn);

    expect(mockMutateAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolve();
      await flushAsync();
    });
  });

  it("hides the save text and shows a loading indicator while the request is in-flight", async () => {
    const { promise, resolve } = makeControllable();
    mockMutateAsync.mockReturnValue(promise);

    const { getByText, queryByText } = render(<LogCheckInScreen />);

    // Confirm button text is visible before press
    expect(getByText("Salvar nota")).toBeTruthy();

    // Trigger save and flush state so saving=true takes effect
    fireEvent.press(getByText("Salvar nota"));
    await act(async () => {
      await Promise.resolve();
    });

    // Button text replaced by ActivityIndicator while in-flight
    expect(queryByText("Salvar nota")).toBeNull();

    // Resolve and restore
    await act(async () => {
      resolve();
      await flushAsync();
    });
  });

  it("re-enables the button after the request completes", async () => {
    mockMutateAsync.mockResolvedValue(undefined);

    const { getByText } = render(<LogCheckInScreen />);

    // First save completes
    await act(async () => {
      fireEvent.press(getByText("Salvar nota"));
      await flushAsync();
    });

    // savingRef is now false — button re-enables; a second press must go through
    mockMutateAsync.mockResolvedValue(undefined);

    await act(async () => {
      fireEvent.press(getByText("Salvar nota"));
      await flushAsync();
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(2);
  });

  it("resets the guard even when the API call throws", async () => {
    mockMutateAsync.mockRejectedValue(new Error("network error"));

    const { getByText } = render(<LogCheckInScreen />);

    // First save fails
    await act(async () => {
      fireEvent.press(getByText("Salvar nota"));
      await flushAsync();
    });

    // Guard must be cleared — subsequent press should trigger a new call
    mockMutateAsync.mockResolvedValue(undefined);

    await act(async () => {
      fireEvent.press(getByText("Salvar nota"));
      await flushAsync();
    });

    expect(mockMutateAsync).toHaveBeenCalledTimes(2);
  });
});
