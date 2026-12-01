import { useState } from "react";
import { useForgotPassword } from "@workspace/api-client-react";
import { PortalBrandMark } from "@/components/PortalBrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, ArrowLeft, Mail } from "lucide-react";
import { Link } from "wouter";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const mutation = useForgotPassword();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    mutation.mutate(
      { data: { email: trimmed } },
      {
        onSuccess: () => setSent(true),
        onError: () => setSent(true),
      }
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="bg-[#1a1a2e] px-6 py-4 flex items-center gap-3 shadow-md">
        <PortalBrandMark size={28} />
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
          {sent ? (
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <CheckCircle2 className="h-14 w-14 text-green-500" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Email enviado!</h2>
              <p className="text-gray-500 text-sm leading-relaxed">
                Se esse endereço estiver cadastrado, você receberá um link para redefinir
                sua senha em instantes. Verifique também a pasta de spam.
              </p>
              <Link href="/login">
                <Button variant="outline" className="mt-4 w-full gap-2">
                  <ArrowLeft className="h-4 w-4" />
                  Voltar ao login
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-7">
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-green-50 mb-4">
                  <Mail className="h-6 w-6 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Esqueceu a senha?</h2>
                <p className="mt-1.5 text-sm text-gray-500 leading-relaxed">
                  Informe seu email profissional e enviaremos um link para criar uma nova senha.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email profissional</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    autoComplete="email"
                    required
                  />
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
                      Enviando…
                    </span>
                  ) : (
                    "Enviar link de redefinição"
                  )}
                </Button>
              </form>

              <div className="mt-6 text-center">
                <Link href="/login">
                  <button className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Voltar ao login
                  </button>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
