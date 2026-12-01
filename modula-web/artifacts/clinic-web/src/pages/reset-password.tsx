import { useState, useEffect } from "react";
import { useResetPassword } from "@workspace/api-client-react";
import { PortalBrandMark } from "@/components/PortalBrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, XCircle, KeyRound } from "lucide-react";
import { Link, useLocation } from "wouter";

export default function ResetPasswordPage() {
  const [, setLocation] = useLocation();
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const mutation = useResetPassword();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    if (t) setToken(t);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (newPassword.length < 8) {
      setLocalError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError("As senhas não coincidem.");
      return;
    }
    if (!token) {
      setLocalError("Token inválido. Use o link enviado para seu email.");
      return;
    }

    mutation.mutate(
      { data: { token, newPassword } },
      {
        onSuccess: () => {
          sessionStorage.setItem("password_reset_success", "1");
          setLocation("/login");
        },
        onError: (err: any) => {
          setLocalError(
            err?.response?.data?.error || "Token inválido ou expirado. Solicite um novo link."
          );
        },
      }
    );
  }

  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordLongEnough = newPassword.length >= 8;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="bg-[#1a1a2e] px-6 py-4 flex items-center gap-3 shadow-md">
        <PortalBrandMark size={28} />
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
          <div className="mb-7">
            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-green-50 mb-4">
              <KeyRound className="h-6 w-6 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Nova senha</h2>
            <p className="mt-1.5 text-sm text-gray-500">
              Escolha uma senha segura com pelo menos 8 caracteres.
            </p>
          </div>

          {localError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 mb-5">
              <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">Nova senha</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  autoComplete="new-password"
                  required
                  className={`pr-10 transition-colors ${
                    newPassword.length > 0
                      ? passwordLongEnough
                        ? "border-green-400 focus:ring-green-400"
                        : "border-red-300"
                      : ""
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirmar senha</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  autoComplete="new-password"
                  required
                  className={`pr-10 transition-colors ${
                    confirmPassword.length > 0
                      ? passwordsMatch
                        ? "border-green-400 focus:ring-green-400"
                        : "border-red-300"
                      : ""
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors"
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11 text-sm font-semibold bg-green-600 hover:bg-green-700 text-white"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <span className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  Salvando…
                </span>
              ) : (
                "Redefinir senha"
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link href="/forgot-password">
              <button className="text-sm text-gray-400 hover:text-gray-700 transition-colors">
                Solicitar novo link
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
