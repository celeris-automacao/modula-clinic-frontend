import { useMemo, useRef, useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/utils/uploadFile";
import {
  useGetMe,
  useGetFinanceRevenue,
  useGetFinanceCommissions,
  useGetFinanceSummary,
  getGetFinanceSummaryQueryKey,
  getListExpensesQueryKey,
  useListExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
  useUpdateDoctor,
  type Expense,
  type ExpenseCategory,
} from "@workspace/api-client-react";
import { QuickPayPopover } from "@/components/QuickPayPopover";
import { StorageLink } from "@/components/StorageImage";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Receipt,
  Plus,
  Trash2,
  Paperclip,
  Loader2,
  Pencil,
} from "lucide-react";

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  salario: "Salário",
  agua: "Água",
  luz: "Luz",
  telefone: "Telefone",
  internet: "Internet",
  outro: "Outro",
};

const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS) as ExpenseCategory[];

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function periodOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    options.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
  }
  return options;
}

interface InlinePercentInputProps {
  doctorId: number;
  value: number;
  period: string;
}

function InlinePercentInput({ doctorId, value, period }: InlinePercentInputProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const updateDoctor = useUpdateDoctor();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEditing = useCallback(() => {
    setDraft(String(value));
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }, [value]);

  const cancel = useCallback(() => {
    setEditing(false);
    setDraft(String(value));
  }, [value]);

  const save = useCallback(async () => {
    const parsed = Number(draft);
    if (isNaN(parsed) || parsed < 0 || parsed > 100) {
      cancel();
      return;
    }
    if (parsed === value) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await updateDoctor.mutateAsync({ doctorId, data: { commissionPercent: parsed } });
      await queryClient.invalidateQueries({ queryKey: ["finance-commissions", period] });
      setEditing(false);
    } catch {
      toast({ title: "Erro ao salvar comissão", variant: "destructive" });
      setDraft(String(value));
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }, [draft, value, doctorId, period, updateDoctor, queryClient, toast, cancel]);

  if (!editing) {
    return (
      <button
        onClick={startEditing}
        className="group inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-muted transition-colors text-sm font-medium"
        title="Clique para editar"
      >
        {value}%
        <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1">
      <input
        ref={inputRef}
        type="number"
        min={0}
        max={100}
        step={0.01}
        value={draft}
        disabled={saving}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); save(); }
          if (e.key === "Escape") { e.preventDefault(); cancel(); }
        }}
        className="w-20 rounded border border-input bg-background px-2 py-0.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
      />
      <span className="text-sm text-muted-foreground">%</span>
      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
    </div>
  );
}

export default function FinancePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState(currentPeriod());
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const { data: me } = useGetMe();
  const canQuickPay = me?.role === "clinic_owner" || me?.role === "secretaria";

  const [category, setCategory] = useState<ExpenseCategory>("outro");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [expensePeriod, setExpensePeriod] = useState(currentPeriod());
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const periods = useMemo(periodOptions, []);

  const { data: revenue, isLoading: revenueLoading } = useGetFinanceRevenue(
    { period },
    { query: { queryKey: ["finance-revenue", period] } }
  );
  const { data: commissions, isLoading: commissionsLoading } = useGetFinanceCommissions(
    { period },
    { query: { queryKey: ["finance-commissions", period] } }
  );
  const { data: summary, isLoading: summaryLoading } = useGetFinanceSummary(
    { period }
  );
  const { data: expenses, isLoading: expensesLoading } = useListExpenses(
    { period }
  );

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();

  async function refreshExpenseQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetFinanceSummaryQueryKey() }),
    ]);
  }

  function openNewExpenseDialog() {
    setEditingExpense(null);
    setCategory("outro");
    setDescription("");
    setAmount("");
    setExpensePeriod(period);
    setReceiptUrl(null);
    setReceiptFileName(null);
    setExpenseDialogOpen(true);
  }

  function openEditExpenseDialog(expense: Expense) {
    setEditingExpense(expense);
    setCategory(expense.category);
    setDescription(expense.description);
    setAmount(String(expense.amount));
    setExpensePeriod(expense.period);
    setReceiptUrl(expense.receiptUrl ?? null);
    setReceiptFileName(expense.receiptUrl ? "Comprovante anexado" : null);
    setExpenseDialogOpen(true);
  }

  async function handleReceiptChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const objectPath = await uploadFile(file);
      setReceiptUrl(objectPath);
      setReceiptFileName(file.name);
    } catch {
      toast({ title: "Erro ao enviar comprovante", variant: "destructive" });
    } finally {
      setUploadingReceipt(false);
    }
  }

  async function handleSaveExpense() {
    const parsedAmount = Number(amount.replace(",", "."));
    if (!description.trim()) {
      toast({ title: "Informe uma descrição", variant: "destructive" });
      return;
    }
    if (!parsedAmount || parsedAmount <= 0) {
      toast({ title: "Informe um valor válido", variant: "destructive" });
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(expensePeriod)) {
      toast({ title: "Período inválido", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      if (editingExpense) {
        await updateExpense.mutateAsync({
          expenseId: editingExpense.id,
          data: {
            category,
            description: description.trim(),
            amount: parsedAmount,
            period: expensePeriod,
            receiptUrl,
          },
        });
      } else {
        await createExpense.mutateAsync({
          data: {
            category,
            description: description.trim(),
            amount: parsedAmount,
            period: expensePeriod,
            receiptUrl,
          },
        });
      }
      setExpenseDialogOpen(false);
      await refreshExpenseQueries();
      toast({ title: editingExpense ? "Despesa atualizada" : "Despesa registrada" });
    } catch {
      toast({ title: "Erro ao salvar despesa", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteExpense() {
    if (!deleteTarget) return;
    try {
      await deleteExpense.mutateAsync({ expenseId: deleteTarget.id });
      setDeleteTarget(null);
      await refreshExpenseQueries();
      toast({ title: "Despesa removida" });
    } catch {
      toast({ title: "Erro ao remover despesa", variant: "destructive" });
    }
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Financeiro</h1>
            <p className="text-muted-foreground mt-1">
              Receitas, comissões e despesas da clínica.
            </p>
          </div>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-full sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-2 border-emerald-200 bg-emerald-50/50">
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-2 text-emerald-700 text-sm font-medium mb-1">
                <TrendingUp className="h-4 w-4" /> Receita total
              </div>
              <p className="text-2xl font-bold text-foreground">
                {summaryLoading ? "—" : formatCurrency(summary?.totalRevenue ?? 0)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-2 border-red-200 bg-red-50/50">
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-2 text-red-700 text-sm font-medium mb-1">
                <TrendingDown className="h-4 w-4" /> Despesas totais
              </div>
              <p className="text-2xl font-bold text-foreground">
                {summaryLoading ? "—" : formatCurrency(summary?.totalExpenses ?? 0)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-2 border-primary/20 bg-primary/5">
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-2 text-primary text-sm font-medium mb-1">
                <Wallet className="h-4 w-4" /> Saldo de caixa
              </div>
              <p
                className={`text-2xl font-bold ${
                  (summary?.cashBalance ?? 0) < 0 ? "text-red-600" : "text-foreground"
                }`}
              >
                {summaryLoading ? "—" : formatCurrency(summary?.cashBalance ?? 0)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Revenue breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Receita de consultas</CardTitle>
          </CardHeader>
          <CardContent>
            {revenueLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Consultas</p>
                    <p className="font-semibold text-lg">{revenue?.appointmentCount ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Pago</p>
                    <p className="font-semibold text-lg text-emerald-600">
                      {formatCurrency(revenue?.totalPaid ?? 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Pendente</p>
                    <p className="font-semibold text-lg text-amber-600">
                      {formatCurrency(revenue?.totalPending ?? 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total</p>
                    <p className="font-semibold text-lg">{formatCurrency(revenue?.totalRevenue ?? 0)}</p>
                  </div>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead className="text-right">Pago</TableHead>
                      <TableHead className="text-right">Pendente</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(revenue?.byPaymentType ?? []).map((row) => (
                      <TableRow key={row.label}>
                        <TableCell>{row.label}</TableCell>
                        <TableCell className="text-right">{formatCurrency(row.paid)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(row.pending)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(row.total)}</TableCell>
                      </TableRow>
                    ))}
                    {(revenue?.byPaymentType ?? []).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                          Nenhuma receita registrada neste período.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Despesas</CardTitle>
            <Button size="sm" className="gap-1.5" onClick={openNewExpenseDialog}>
              <Plus className="h-4 w-4" /> Nova despesa
            </Button>
          </CardHeader>
          <CardContent>
            {expensesLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Comprovante</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(expenses ?? []).map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{CATEGORY_LABELS[expense.category]}</TableCell>
                      <TableCell>{expense.description}</TableCell>
                      <TableCell>
                        {expense.receiptUrl ? (
                          <StorageLink
                            href={expense.receiptUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
                          >
                            <Paperclip className="h-3.5 w-3.5" /> Ver
                          </StorageLink>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(expense.amount)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEditExpenseDialog(expense)}>
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Remover despesa ${expense.description}`}
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(expense)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(expenses ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        Nenhuma despesa registrada neste período.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Per-appointment revenue list */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Consultas do período</CardTitle>
          </CardHeader>
          <CardContent>
            {revenueLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Paciente</TableHead>
                    <TableHead>Profissional</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(revenue?.appointments ?? []).map((appt) => (
                    <TableRow key={appt.appointmentId}>
                      <TableCell>{new Date(appt.date + "T00:00:00").toLocaleDateString("pt-BR")}</TableCell>
                      <TableCell>{appt.patientName}</TableCell>
                      <TableCell>{appt.doctorName}</TableCell>
                      <TableCell>{appt.paymentMethod === "convenio" ? "Convênio" : "Particular"}</TableCell>
                      <TableCell>
                        {canQuickPay ? (
                          <QuickPayPopover
                            appointmentId={appt.appointmentId}
                            isPaid={appt.isPaid}
                            paymentMethod={appt.paymentMethod}
                            period={period}
                          />
                        ) : (
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                              appt.isPaid
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {appt.isPaid ? "Pago" : "Pendente"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {appt.amountCharged != null ? formatCurrency(appt.amountCharged) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(revenue?.appointments ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-6">
                        Nenhuma consulta neste período.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Commissions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Comissões por profissional</CardTitle>
          </CardHeader>
          <CardContent>
            {commissionsLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Profissional</TableHead>
                    <TableHead className="text-right">Comissão</TableHead>
                    <TableHead className="text-right">Receita gerada</TableHead>
                    <TableHead className="text-right">Valor da comissão</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(commissions ?? []).map((c) => (
                    <TableRow key={c.doctorId}>
                      <TableCell>{c.doctorName}</TableCell>
                      <TableCell className="text-right">
                        {me?.role === "clinic_owner" ? (
                          <InlinePercentInput
                            doctorId={c.doctorId}
                            value={c.commissionPercent}
                            period={period}
                          />
                        ) : (
                          <span>{c.commissionPercent}%</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(c.revenue)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(c.commissionAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(commissions ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                        Nenhum profissional cadastrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
            {me?.role === "clinic_owner" && (
              <p className="text-xs text-muted-foreground mt-3">
                Clique no percentual para editar a comissão de cada profissional.
              </p>
            )}
          </CardContent>
        </Card>

      </div>

      {/* Create/Edit expense dialog */}
      <Dialog open={expenseDialogOpen} onOpenChange={setExpenseDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingExpense ? "Editar despesa" : "Nova despesa"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as ExpenseCategory)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expense-description">Descrição</Label>
              <Input id="expense-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="expense-amount">Valor (R$)</Label>
                <Input
                  id="expense-amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0,00"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Período</Label>
                <Select value={expensePeriod} onValueChange={setExpensePeriod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {periods.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Comprovante (opcional)</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={handleReceiptChange}
              />
              <Button
                type="button"
                variant="outline"
                className="w-full gap-1.5"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingReceipt}
              >
                {uploadingReceipt ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Paperclip className="h-4 w-4" />
                )}
                {receiptFileName ?? "Anexar comprovante"}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExpenseDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveExpense} disabled={saving || uploadingReceipt}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Remover despesa?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Esta ação não pode ser desfeita. A despesa "{deleteTarget?.description}" será removida permanentemente.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDeleteExpense}>
              Remover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
