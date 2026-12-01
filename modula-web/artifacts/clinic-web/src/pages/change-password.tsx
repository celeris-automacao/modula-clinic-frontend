import { useState } from "react";
import { useChangePassword, useGetMe } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff } from "lucide-react";
import { PortalBrandMark } from "@/components/PortalBrandMark";

export default function ChangePasswordPage() {
  const { signOut, isSignedIn } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const changePasswordMutation = useChangePassword();
  const { data: me } = useGetMe({ query: { enabled: isSignedIn, queryKey: ["me"] } });
  const isForced = Boolean(me?.isTemporaryPassword);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast({ title: "Senha muito curta", description: "Mínimo 6 caracteres.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Senhas diferentes", description: "A confirmação não coincide.", variant: "destructive" });
      return;
    }

    changePasswordMutation.mutate(
      {
        data: {
          currentPassword: currentPassword || undefined,
          newPassword,
        },
      },
      {
        onSuccess: () => {
          if (isForced) {
            toast({ title: "Senha definida!", description: "Bem-vindo ao sistema." });
            queryClient.invalidateQueries({ queryKey: ["me"] });
            navigate("/dashboard");
          } else {
            toast({ title: "Senha alterada!", description: "Faça login novamente com a nova senha." });
            signOut();
            setTimeout(() => {
              window.location.href = "/login";
            }, 1500);
          }
        },
        onError: (err: any) => {
          toast({
            title: "Erro",
            description: err?.response?.data?.error || "Não foi possível alterar a senha.",
            variant: "destructive",
          });
        },
      }
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex flex-col items-center gap-2 mb-1">
            <PortalBrandMark size={40} />
          </div>
          <CardTitle className="text-base font-semibold">{isForced ? "Defina sua senha" : "Alterar Senha"}</CardTitle>
          <CardDescription>
            {isForced
              ? "Você está usando uma senha temporária. Crie uma senha pessoal para continuar."
              : "Defina uma senha pessoal para maior segurança."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="current">Senha atual</Label>
              <Input
                id="current"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Deixe em branco se for temporária"
              />
              <p className="text-xs text-muted-foreground">
                Se sua senha for temporária, deixe este campo em branco.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="new">Nova senha</Label>
              <div className="relative">
                <Input
                  id="new"
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm">Confirmar nova senha</Label>
              <div className="relative">
                <Input
                  id="confirm"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Digite novamente"
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? "Salvando..." : "Salvar nova senha"}
            </Button>

            {isForced && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
                  onClick={async () => {
                    await signOut();
                    navigate("/login");
                  }}
                >
                  Voltar ao login
                </button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
