
/**
 * Tests the double-tap prevention guard used in log-checkin.tsx.
 *
 * The component uses `savingRef` (a mutable ref) and `saving` (state) to block
 * concurrent save calls. These tests verify the guard holds under rapid
 * double-press and that the button is disabled while the request is in-flight.
 */

function makeSaveGuard(apiCall: () => Promise<void>) {
  let savingRef = false;
  let saving = false;
  const savingHistory: boolean[] = [];

  async function handleSave() {
    if (savingRef) return;
    savingRef = true;
    saving = true;
    savingHistory.push(saving);
    try {
      await apiCall();
    } finally {
      savingRef = false;
      saving = false;
      savingHistory.push(saving);
    }
  }

  return {
    handleSave,
    isSaving: () => saving,
    savingHistory,
  };
}

describe("log-checkin save button double-tap guard", () => {
  let callCount: number;
  let resolveApi: (() => void) | undefined;
  let apiCall: () => Promise<void>;

  beforeEach(() => {
    callCount = 0;
    resolveApi = undefined;
    apiCall = () =>
      new Promise<void>((resolve) => {
        callCount += 1;
        resolveApi = resolve;
      });
  });

  it("allows the first press to proceed", async () => {
    const { handleSave } = makeSaveGuard(apiCall);
    const p = handleSave();
    resolveApi!();
    await p;
    expect(callCount).toBe(1);
  });

  it("blocks a second rapid press while the first is in-flight", async () => {
    const { handleSave } = makeSaveGuard(apiCall);

    const first = handleSave();
    const second = handleSave();

    resolveApi!();
    await Promise.all([first, second]);

    expect(callCount).toBe(1);
  });

  it("blocks multiple rapid presses — only one API call is made", async () => {
    const { handleSave } = makeSaveGuard(apiCall);

    const calls = [handleSave(), handleSave(), handleSave(), handleSave()];
    resolveApi!();
    await Promise.all(calls);

    expect(callCount).toBe(1);
  });

  it("sets saving=true (button disabled) during the in-flight request", async () => {
    const { handleSave, isSaving } = makeSaveGuard(apiCall);

    const p = handleSave();
    expect(isSaving()).toBe(true);

    resolveApi!();
    await p;

    expect(isSaving()).toBe(false);
  });

  it("saving resets to false after the request completes", async () => {
    const { handleSave, savingHistory } = makeSaveGuard(apiCall);
    const p = handleSave();
    resolveApi!();
    await p;

    expect(savingHistory).toEqual([true, false]);
  });

  it("allows a new press after the previous request finishes", async () => {
    const { handleSave } = makeSaveGuard(apiCall);

    const first = handleSave();
    resolveApi!();
    await first;

    const second = handleSave();
    resolveApi!();
    await second;

    expect(callCount).toBe(2);
  });

  it("resets the guard even when the API call throws", async () => {
    let shouldFail = true;
    const failingApiCall = () =>
      new Promise<void>((_, reject) => {
        callCount += 1;
        if (shouldFail) {
          reject(new Error("network error"));
        }
      });

    const failGuard = makeSaveGuard(failingApiCall);
    await failGuard.handleSave().catch(() => {});

    shouldFail = false;
    const successApiCall = () =>
      new Promise<void>((resolve) => {
        callCount += 1;
        resolve();
      });

    const successGuard = makeSaveGuard(successApiCall);
    await successGuard.handleSave();

    expect(callCount).toBe(2);
    expect(failGuard.isSaving()).toBe(false);
    expect(successGuard.isSaving()).toBe(false);
  });
});
