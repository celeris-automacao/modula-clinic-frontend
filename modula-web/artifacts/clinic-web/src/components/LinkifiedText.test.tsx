import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LinkifiedText } from "./LinkifiedText";

describe("LinkifiedText", () => {
  it("renders web and video URLs as safe clickable links", () => {
    render(
      <LinkifiedText text="Site: https://example.com e vídeo https://youtu.be/abc123" />,
    );

    const site = screen.getByRole("link", { name: "https://example.com" });
    const video = screen.getByRole("link", { name: "https://youtu.be/abc123" });
    expect(site).toHaveAttribute("href", "https://example.com");
    expect(site).toHaveAttribute("target", "_blank");
    expect(site).toHaveAttribute("rel", "noopener noreferrer");
    expect(video).toHaveAttribute("href", "https://youtu.be/abc123");
  });

  it("keeps punctuation outside links and leaves unsafe schemes as plain text", () => {
    const { container } = render(
      <LinkifiedText text="Veja https://example.com. javascript:alert(1)" />,
    );

    expect(screen.getByRole("link", { name: "https://example.com" })).toBeInTheDocument();
    expect(container.firstChild).toHaveTextContent(". javascript:alert(1)");
  });

  it("preserves ordinary text and line breaks", () => {
    render(<LinkifiedText text={"Olá!\nAté mais."} />);

    expect(screen.getByText(/Olá!/)).toHaveClass("whitespace-pre-wrap");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
