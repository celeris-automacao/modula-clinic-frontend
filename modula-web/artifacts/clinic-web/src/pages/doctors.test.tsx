import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DoctorsPage from "./doctors";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  uploadFile: vi.fn(),
  doctor: {
    id: 7,
    name: "Dra. Ana",
    email: "ana@clinica.com",
    specialty: "nutritionist",
    avatarUrl: null,
    bio: null,
    consultationPrice: null,
    acceptsInsurance: false,
    showOnPublicPage: false,
    insurances: [],
    phone: null,
    cpf: null,
    rg: null,
    birthDate: null,
    salary: null,
    commissionPercent: null,
    patientCount: 0,
    reviewCount: 0,
  },
}));

vi.mock("@/components/layout/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@workspace/api-client-react", () => ({
  useGetMe: () => ({ data: { role: "clinic_owner" } }),
  useListDoctors: () => ({ data: [mocks.doctor], isLoading: false, refetch: vi.fn() }),
  useCreateDoctor: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateDoctor: () => ({ mutate: mocks.update, isPending: false }),
  useDeleteDoctor: () => ({ mutate: vi.fn(), isPending: false }),
  useReassignDoctorPatients: () => ({ mutate: vi.fn(), isPending: false }),
  useGetDoctorReviews: () => ({ data: null, isLoading: false }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/utils/uploadFile", () => ({
  uploadFile: mocks.uploadFile,
}));

vi.mock("@/components/Avatar", () => ({
  UserAvatar: () => <div />,
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/ui/badge", () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

vi.mock("@/components/ui/skeleton", () => ({
  Skeleton: () => <div />,
}));

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("@/components/ui/alert-dialog", () => ({
  AlertDialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogAction: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
  AlertDialogCancel: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
  AlertDialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  AlertDialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: { children: React.ReactNode }) => <h3>{children}</h3>,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.uploadFile.mockResolvedValue("/objects/doctor-photo.webp");
});

describe("DoctorsPage", () => {
  it("allows entering and saving a free-form specialty without translating legacy values", () => {
    render(<DoctorsPage />);
    fireEvent.click(screen.getByTitle("Editar profissional"));

    const specialtyInput = screen.getByLabelText("Especialidade *") as HTMLInputElement;
    expect(specialtyInput.tagName).toBe("INPUT");
    expect(specialtyInput.value).toBe("nutritionist");
    expect(screen.getByLabelText("Email")).not.toBeDisabled();

    fireEvent.change(specialtyInput, { target: { value: "Cardiologista pediátrica" } });
    fireEvent.submit(specialtyInput.closest("form")!);

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        doctorId: 7,
        data: expect.objectContaining({ specialty: "Cardiologista pediátrica" }),
      }),
      expect.any(Object),
    );
  });

  it("uploads a local photo when updating a professional", async () => {
    render(<DoctorsPage />);
    fireEvent.click(screen.getByTitle("Editar profissional"));

    const file = new File(["photo"], "perfil.webp", { type: "image/webp" });
    fireEvent.change(screen.getByLabelText("Foto do profissional (opcional)"), {
      target: { files: [file] },
    });
    fireEvent.submit(screen.getByLabelText("Especialidade *").closest("form")!);

    await vi.waitFor(() => expect(mocks.uploadFile).toHaveBeenCalledWith(file));
    await vi.waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          doctorId: 7,
          data: expect.objectContaining({ avatarUrl: "/objects/doctor-photo.webp" }),
        }),
        expect.any(Object),
      )
    );
  });
});
