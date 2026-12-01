import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { AvatarUpload } from "./AvatarUpload";

const mocks = vi.hoisted(() => ({
  setQueryData: vi.fn(),
  mutateAsync: vi.fn(),
  uploadFile: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ setQueryData: mocks.setQueryData }),
}));

vi.mock("@workspace/api-client-react", () => ({
  getGetMeQueryKey: () => ["/api/auth/me"],
  useUpdateMe: () => ({ mutateAsync: mocks.mutateAsync }),
}));

vi.mock("@/utils/uploadFile", () => ({
  uploadFile: mocks.uploadFile,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/components/Avatar", () => ({
  UserAvatar: ({ avatarUrl }: { avatarUrl?: string | null }) => (
    <img alt="Profile avatar" src={avatarUrl ?? ""} />
  ),
}));

vi.mock("lucide-react", () => ({
  Loader2: () => null,
  Upload: () => null,
}));

describe("AvatarUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("writes the saved avatar to both current-user query caches", async () => {
    const updatedUser = { id: 1, avatarUrl: "/objects/new-avatar.webp" };
    mocks.uploadFile.mockResolvedValue("/objects/new-avatar.webp");
    mocks.mutateAsync.mockResolvedValue(updatedUser);

    const { container } = render(<AvatarUpload name="Owner" avatarUrl="/objects/old.webp" />);
    const input = container.querySelector('input[type="file"]');
    expect(input).not.toBeNull();

    fireEvent.change(input!, {
      target: { files: [new File(["image"], "avatar.jpg", { type: "image/jpeg" })] },
    });

    await waitFor(() => {
      expect(mocks.setQueryData).toHaveBeenCalledWith(["/api/auth/me"], updatedUser);
      expect(mocks.setQueryData).toHaveBeenCalledWith(["me"], updatedUser);
    });
  });
});
