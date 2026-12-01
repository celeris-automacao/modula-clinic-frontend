import { useState } from "react";
import { useCompleteProfile } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { PortalBrandMark } from "@/components/PortalBrandMark";

type Role = "profissional_saude" | "clinic_owner";

export default function CompleteProfilePage() {
  const { mutate, isPending } = useCompleteProfile();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("profissional_saude");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    mutate(
      { data: { name, role } },
      {
        onSuccess: () => {
          window.location.href = "/dashboard";
        },
        onError: () => {
          toast({ title: "Erro ao salvar perfil", variant: "destructive" });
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
          <CardTitle className="text-base font-semibold">Complete seu Perfil</CardTitle>
          <CardDescription>
            Informe seus dados para continuar no sistema da clínica.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome completo</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. João Silva"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Função</Label>
              <div className="grid grid-cols-2 gap-3">
                {(["profissional_saude", "clinic_owner"] as Role[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-lg border-2 p-4 text-left transition-colors ${
                      role === r
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border hover:border-muted-foreground"
                    }`}
                  >
                    <p className="font-medium text-sm">
                      {r === "profissional_saude" ? "Profissional de Saúde" : "Proprietário"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {r === "profissional_saude"
                        ? "Acompanha seus pacientes"
                        : "Gerencia toda a clínica"}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Salvando..." : "Continuar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
