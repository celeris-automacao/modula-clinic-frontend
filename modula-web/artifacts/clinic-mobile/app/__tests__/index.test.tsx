import React from "react";
import { render } from "@testing-library/react-native";
import IndexRoute from "../index";

const mockRedirect = jest.fn();

jest.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    isSignedIn: true,
    isLoading: false,
    role: "patient",
  }),
}));

jest.mock("@/hooks/useColors", () => ({
  useColors: () => ({ background: "#fff", primary: "#15A356" }),
}));

describe("app/index", () => {
  beforeEach(() => {
    mockRedirect.mockClear();
  });

  it("redirects a signed-in patient directly to the tabs home", () => {
    render(<IndexRoute />);
    expect(mockRedirect).toHaveBeenCalledWith("/(tabs)");
  });
});