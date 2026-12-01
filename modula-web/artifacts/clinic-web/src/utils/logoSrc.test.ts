import { describe, it, expect } from "vitest";
import { logoSrc } from "./logoSrc";

describe("logoSrc", () => {
  it("returns null for null/undefined/empty input", () => {
    expect(logoSrc(null)).toBeNull();
    expect(logoSrc(undefined)).toBeNull();
    expect(logoSrc("")).toBeNull();
  });

  it("returns legacy absolute URLs unchanged", () => {
    expect(logoSrc("https://example.com/legacy-logo.png")).toBe(
      "https://example.com/legacy-logo.png"
    );
    expect(logoSrc("http://example.com/logo.png")).toBe("http://example.com/logo.png");
  });

  it("proxies object storage paths through the API storage route", () => {
    const result = logoSrc("/objects/uploads/test-logo.png");
    expect(result).not.toBe("/objects/uploads/test-logo.png");
    expect(result).toContain("/api/storage/objects/uploads/test-logo.png");
  });
});
