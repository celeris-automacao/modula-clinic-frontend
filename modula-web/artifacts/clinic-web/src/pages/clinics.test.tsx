import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClinicsPage from "./clinics";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  update: vi.fn(),
  refetch: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@workspace/api-client-react", () => ({
  useListMyClinics: () => ({ data: [{ id: 1, name: "Clinic A", logoUrl: "/objects/old", primaryColor: "#16a34a" }], refetch: mocks.refetch }),
  useCreateClinic: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateClinic: () => ({ mutate: mocks.update, isPending: false }),
  useSelectClinic: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/components/layout/AppShell", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ clinicId: 1, setClinic: vi.fn() }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/utils/uploadFile", () => ({ uploadFile: mocks.upload }));
vi.mock("@/components/StorageImage", () => ({
  StorageImage: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:local-logo-preview");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

describe("clinic logo upload", () => {
  it("uses a local preview until saved and persists the private object path, not the blob URL", async () => {
    mocks.upload.mockResolvedValue("/objects/uploads/new-logo");
    render(<ClinicsPage />);
    fireEvent.click(screen.getByTitle("Editar clínica"));
    const input = document.querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(["png"], "logo.png", { type: "image/png" })] } });
    await waitFor(() => expect(screen.getByAltText("Logo").getAttribute("src")).toBe("blob:local-logo-preview"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(mocks.update).toHaveBeenCalledWith(
      { id: 1, data: { name: "Clinic A", primaryColor: "#16a34a", logoUrl: "/objects/uploads/new-logo" } },
      expect.any(Object),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:local-logo-preview");
  });

  it("rejects unsupported SVG before uploading and reports the supported formats", () => {
    render(<ClinicsPage />);
    fireEvent.click(screen.getByTitle("Editar clínica"));
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })] },
    });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "Selecione uma imagem PNG, JPG ou WEBP." }));
  });
});
