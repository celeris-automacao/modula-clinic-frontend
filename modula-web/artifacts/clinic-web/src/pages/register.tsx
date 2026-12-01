import { useState } from "react";
import { Link } from "wouter";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff } from "lucide-react";
import { PortalBrandMark } from "@/components/PortalBrandMark";
import { formatCpf, formatPhone, formatRg, getCpfError, getPhoneError, isValidCpf } from "@/lib/input-masks";
import { LocalPhotoInput } from "@/components/LocalPhotoInput";
import { uploadFile } from "@/utils/uploadFile";

export default function RegisterPage() {
  const { signIn } = useAuth();
  const { toast } = useToast();
  const registerMutation = useRegister();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cpf, setCpf] = useState("");
  const [rg, setRg] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!name.trim() || !trimmedEmail || !password) {
      toast({ title: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Senha muito curta", description: "Mínimo 6 caracteres.", variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Senhas diferentes", description: "A confirmação não coincide.", variant: "destructive" });
      return;
    }
    if (!cpf.trim()) {
      toast({ title: "CPF obrigatório", description: "Informe seu CPF para continuar.", variant: "destructive" });
      return;
    }
    if (!isValidCpf(cpf)) {
      toast({ title: "CPF inválido", description: getCpfError(cpf) ?? "Confira os 11 dígitos.", variant: "destructive" });
      return;
    }
    const phoneError = getPhoneError(phone);
    if (phoneError) {
      toast({ title: "Telefone inválido", description: phoneError, variant: "destructive" });
      return;
    }

    const payload: Parameters<typeof registerMutation.mutate>[0]["data"] = {
      email: trimmedEmail,
      password,
      name: name.trim(),
      role: "clinic_owner",
      cpf,
      rg: rg.trim() || undefined,
      phone: phone.trim() || undefined,
      birthDate: birthDate || undefined,
    };

    setIsUploadingPhoto(true);
    try {
      if (photoFile) payload.avatarUrl = await uploadFile(photoFile);
      const data = await registerMutation.mutateAsync({ data: payload });
      signIn(data.token, data.user.id);
      window.location.href = "/dashboard";
    } catch (err: any) {
      toast({
        title: "Erro ao criar conta",
        description: err?.response?.data?.error || err?.message || "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex flex-col items-center gap-2 mb-1">
            <PortalBrandMark size={40} />
          </div>
          <CardTitle className="text-base font-semibold">Criar Conta</CardTitle>
          <CardDescription>
            Cadastre-se como administrador para configurar sua clínica.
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
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="cpf">
                CPF <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cpf"
                value={cpf}
                onChange={(e) => setCpf(formatCpf(e.target.value))}
                placeholder="000.000.000-00"
                required
                inputMode="numeric"
                maxLength={14}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rg">RG</Label>
                <Input
                  id="rg"
                  value={rg}
                  onChange={(e) => setRg(formatRg(e.target.value))}
                  placeholder="0000000"
                  inputMode="numeric"
                  maxLength={12}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  placeholder="(00) 00000-0000"
                  inputMode="tel"
                  maxLength={15}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="birthDate">Data de nascimento</Label>
              <DateInput
                id="birthDate"
                value={birthDate}
                onValueChange={setBirthDate}
                max={new Date().toISOString().split("T")[0]}
              />
            </div>

            <LocalPhotoInput id="owner-photo" name={name} file={photoFile} onChange={setPhotoFile} disabled={isUploadingPhoto || registerMutation.isPending} />

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm">Confirmar senha</Label>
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

            <Button type="submit" className="w-full" disabled={isUploadingPhoto || registerMutation.isPending}>
              {isUploadingPhoto || registerMutation.isPending ? "Criando conta..." : "Criar conta"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Já tem uma conta?{" "}
              <Link href="/login" className="text-primary hover:underline">Entrar</Link>
            </p>
            <p className="text-center text-xs text-muted-foreground">
              Clínica com mais de 10 profissionais?{" "}
              <Link href="/enterprise" className="text-primary hover:underline">Conheça o Enterprise</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
