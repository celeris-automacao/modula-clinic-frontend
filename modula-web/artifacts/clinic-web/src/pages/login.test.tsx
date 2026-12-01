import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import LoginPage from "./login";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  signIn: vi.fn(),
}));

vi.mock("@workspace/api-client-react", () => ({
  useLogin: () => ({ mutate: mocks.login, isPending: false }),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ signIn: mocks.signIn }),
}));

vi.mock("wouter", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

function submitLogin() {
  fireEvent.change(screen.getByLabelText("Email profissional"), {
    target: { value: "owner@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: "password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("LoginPage", () => {
  beforeEach(() => {
    mocks.login.mockReset();
    mocks.signIn.mockReset();
    sessionStorage.clear();
  });

  it("shows a nested API error message instead of rendering the error object", () => {
    render(<LoginPage />);
    submitLogin();

    const options = mocks.login.mock.calls[0][1];
    act(() => {
      options.onError({
        data: { error: { code: "invalid_credentials", message: "Email ou senha incorretos" } },
      });
    });

    expect(screen.getByText("Email ou senha incorretos")).toBeInTheDocument();
  });

  it("keeps supporting string API error messages", () => {
    render(<LoginPage />);
    submitLogin();

    const options = mocks.login.mock.calls[0][1];
    act(() => {
      options.onError({ data: { error: "Conta desativada" } });
    });

    expect(screen.getByText("Conta desativada")).toBeInTheDocument();
  });
});
