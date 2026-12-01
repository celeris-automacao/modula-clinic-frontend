import { useState, useEffect } from "react";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, AlertTriangle, CheckCircle2, X, BadgeCheck } from "lucide-react";
import { PortalBrandMark, PORTAL_NAME } from "@/components/PortalBrandMark";
import { Link } from "wouter";
import { getPatientAppUrl } from "@/utils/patientAppUrl";

const patientAppUrl = getPatientAppUrl();
const defaultLoginError = "Email ou senha incorretos. Verifique suas credenciais e tente novamente.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorMessage(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value.trim() || undefined;
  }

  if (isRecord(value) && typeof value.message === "string") {
    return value.message.trim() || undefined;
  }

  return undefined;
}

function getLoginErrorMessage(error: unknown): string {
  if (!isRecord(error) || !isRecord(error.data)) {
    return defaultLoginError;
  }

  return getErrorMessage(error.data.error) ?? getErrorMessage(error.data) ?? defaultLoginError;
}

export default function LoginPage() {
  const { signIn } = useAuth();
  const [sessionExpired, setSessionExpired] = useState(false);
  const [passwordResetSuccess, setPasswordResetSuccess] = useState(false);
  const loginMutation = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [isPatientRedirect, setIsPatientRedirect] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("session_expired") === "1") {
      sessionStorage.removeItem("session_expired");
      setSessionExpired(true);
    }
    if (sessionStorage.getItem("password_reset_success") === "1") {
      sessionStorage.removeItem("password_reset_success");
      setPasswordResetSuccess(true);
    }
  }, []);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordFilled = password.length >= 1;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) return;

    loginMutation.mutate(
      { data: { email: trimmedEmail, password } },
      {
        onSuccess: (data) => {
          const token = data.token;
          const user = data.user;
          if (user.role === "patient") {
            setIsPatientRedirect(true);
            setErrorModal("Este acesso é exclusivo para a equipe da clínica. Use o app de pacientes para continuar.");
            return;
          }
          signIn(token, user.id);
          if (user.isTemporaryPassword) {
            window.location.href = "/change-password";
          } else if (user.role === "clinic_owner") {
            window.location.href = "/select-clinic";
          } else {
            window.location.href = "/dashboard";
          }
        },
        onError: (err: unknown) => {
          setIsPatientRedirect(false);
          setErrorModal(getLoginErrorMessage(err));
        },
      }
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#f5f6fa]">
      {/* ── Dark top header ─────────────────────────────────────── */}
      <header className="bg-[#1a1a2e] px-6 py-4 flex items-center gap-3 shadow-lg">
        <PortalBrandMark size={32} />
        <span className="text-sm font-semibold text-white">{PORTAL_NAME}</span>
      </header>

      {/* ── Main content ────────────────────────────────────────── */}
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <p className="text-lg font-bold text-gray-900">Modula Clinic</p>
            <p className="text-sm text-gray-500">Monte sua clínica do seu jeito</p>
          </div>
          {/* Card */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            {/* Card top accent */}
            <div className="h-1.5 bg-gradient-to-r from-green-500 to-emerald-400" />

            <div className="px-8 py-8">
              <div className="mb-7">
                <h2 className="text-2xl font-bold text-gray-900 leading-tight">Bem-vindo ao sistema</h2>
                <p className="mt-1.5 text-sm text-gray-500">
                  Acesso exclusivo para equipe da clínica.
                </p>
              </div>

              {/* Password reset success banner */}
              {passwordResetSuccess && (
                <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 mb-5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Senha redefinida com sucesso! Faça login com sua nova senha.</span>
                </div>
              )}

              {/* Session expired banner */}
              {sessionExpired && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 mb-5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Sessão expirada. Faça login novamente para continuar.</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email field */}
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                    Email profissional
                  </Label>
                  <div className="relative">
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                      autoComplete="email"
                      required
                      className={`pr-9 transition-colors duration-150 ${
                        email.length > 0
                          ? emailValid
                            ? "border-green-400 focus-visible:ring-green-300"
                            : "border-gray-300"
                          : ""
                      }`}
                    />
                    {email.length > 0 && emailValid && (
                      <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-500 pointer-events-none" />
                    )}
                  </div>
                </div>

                {/* Password field */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                      Senha
                    </Label>
                    <Link href="/forgot-password">
                      <button
                        type="button"
                        className="text-xs text-green-600 hover:text-green-800 font-medium transition-colors"
                      >
                        Esqueceu a senha?
                      </button>
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Digite sua senha"
                      autoComplete="current-password"
                      required
                      className={`pr-10 transition-colors duration-150 ${
                        passwordFilled
                          ? "border-green-400 focus-visible:ring-green-300"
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
                    {passwordFilled && (
                      <CheckCircle2 className="absolute right-9 top-1/2 -translate-y-1/2 h-4 w-4 text-green-500 pointer-events-none" />
                    )}
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-11 text-sm font-semibold bg-green-600 hover:bg-green-700 text-white shadow-sm"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? (
                    <span className="flex items-center gap-2">
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Entrando…
                    </span>
                  ) : (
                    "Entrar"
                  )}
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-gray-400">
                Pacientes usam o{" "}
                <a
                  href={patientAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-green-600 hover:text-green-800 underline underline-offset-2"
                >
                  app de pacientes
                </a>
                .
                  {" "}Conheça o{" "}
                  <Link href="/enterprise" className="font-medium text-green-600 underline underline-offset-2">
                    plano Enterprise
                  </Link>
                  .
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Error Modal ─────────────────────────────────────────── */}
      {errorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setErrorModal(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden">
            {/* Modal top accent */}
            <div className="h-1 bg-red-500" />
            <div className="px-6 py-5">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 flex h-9 w-9 items-center justify-center rounded-full bg-red-100">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-gray-900">Alerta</h3>
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">{errorModal}</p>
                </div>
                <button
                  onClick={() => setErrorModal(null)}
                  className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-5 flex gap-2.5">
                <Button
                  variant="outline"
                  className="flex-1 text-sm"
                  onClick={() => setErrorModal(null)}
                >
                  OK
                </Button>
                {isPatientRedirect ? (
                  <a href={patientAppUrl} target="_blank" rel="noopener noreferrer" className="flex-1">
                    <Button
                      className="w-full text-sm bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => setErrorModal(null)}
                    >
                      Ir para o app de pacientes
                    </Button>
                  </a>
                ) : (
                  <Link href="/forgot-password">
                    <Button
                      className="flex-1 text-sm bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => setErrorModal(null)}
                    >
                      Solicitar nova senha
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
