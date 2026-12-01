import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PublicClinicPage from "./public-clinic";

vi.mock("wouter", () => ({ useParams: () => ({ slug: "demo-aurora" }) }));
vi.mock("@workspace/api-client-react", () => ({
  useGetPublicClinicPage: () => ({
    data: { clinicName: "Aurora", contactEmail: "aurora@demo-test.invalid", team: [], services: [], gallery: [] },
    isLoading: false, isError: false,
  }),
}));
vi.mock("@/components/StorageImage", () => ({
  StorageImage: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock("@/components/PublicClinicContactRequest", () => ({
  PublicClinicContactRequest: ({ slug }: { slug: string }) => <div role="dialog">Falar com a clínica: {slug}</div>,
}));

describe("public clinic contact buttons", () => {
  it.each([0, 1])("opens the request form from CTA %i instead of a mailto link", (index) => {
    render(<PublicClinicPage />);
    const buttons = screen.getAllByRole("button", { name: "Falar com a clínica" });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[index]!);
    expect(screen.getByRole("dialog")).toHaveTextContent("demo-aurora");
    expect(screen.queryByRole("link", { name: "Falar com a clínica" })).not.toBeInTheDocument();
  });

  it("does not render a placeholder building icon when no company logo is configured", () => {
    const { container } = render(<PublicClinicPage />);

    expect(container.querySelector("svg.lucide-building-2")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Aurora" })).toBeInTheDocument();
  });
});
