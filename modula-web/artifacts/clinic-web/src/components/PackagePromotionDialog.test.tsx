import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

const mocks = vi.hoisted(() => ({
  createCommunityPost: vi.fn(),
  createConversation: vi.fn(),
  sendMessage: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@workspace/api-client-react", () => ({
  createCommunityPost: mocks.createCommunityPost,
  createConversation: mocks.createConversation,
  getGetUnreadMessageCountQueryKey: () => ["unread-count"],
  getListCommunityPostsQueryKey: () => ["community-posts"],
  getListConversationsQueryKey: () => ["conversations"],
  getListConversationRecipientsQueryKey: () => ["conversation-recipients"],
  sendMessage: mocks.sendMessage,
  useListConversationRecipients: () => ({
    data: {
      patients: [
        { userId: 31, name: "Ana Paciente" },
        { userId: 32, name: "Bruno Paciente" },
      ],
    },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

import { PackagePromotionDialog } from "./PackagePromotionDialog";

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PackagePromotionDialog
        open
        onClose={vi.fn()}
        packageId={4}
        name="Programa Bem-Estar"
        description="Acompanhamento integrado."
      />
    </QueryClientProvider>,
  );
}

describe("PackagePromotionDialog", () => {
  it("publishes the page and sends it to all selected patients through internal conversations", async () => {
    const user = userEvent.setup();
    mocks.createCommunityPost.mockReset().mockResolvedValue({});
    mocks.createConversation.mockReset().mockResolvedValue({ id: 55 });
    mocks.sendMessage.mockReset().mockResolvedValue({});
    renderDialog();

    await user.click(screen.getByLabelText("Enviar por conversa interna a pacientes"));
    await user.click(screen.getByRole("button", { name: "Selecionar todos os ativos" }));
    await user.click(screen.getByRole("button", { name: "Divulgar" }));

    await waitFor(() => {
      expect(mocks.createCommunityPost).toHaveBeenCalledOnce();
      expect(mocks.createConversation).toHaveBeenCalledTimes(2);
      expect(mocks.sendMessage).toHaveBeenCalledTimes(2);
    });
    expect(mocks.createCommunityPost.mock.calls[0][0].content).toContain("/programa/4");
    expect(mocks.sendMessage.mock.calls[0][1].content).toContain("Acompanhamento integrado.");
  });
});
