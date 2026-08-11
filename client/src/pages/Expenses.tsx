import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { localDateStr } from "@/lib/utils";

function formatCurrency(cents: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(cents / 100);
}

export default function Expenses() {
  const [date, setDate] = useState(localDateStr());
  const { user } = useAuth();
  const minDate = user?.role === "admin" ? undefined : localDateStr(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000));
  const [bankId, setBankId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [concept, setConcept] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: banks } = trpc.catalogs.banks.list.useQuery();
  const { data: categories } = trpc.catalogs.expenseCategories.list.useQuery();
  const { data: expenses, isLoading } = trpc.expenses.list.useQuery({});
  const utils = trpc.useUtils();

  const createMutation = trpc.expenses.create.useMutation({
    onSuccess: () => {
      utils.expenses.list.invalidate();
      utils.cashflow.summary.invalidate();
      utils.cashflow.bankBalances.invalidate();
      utils.cashflow.recentMovements.invalidate();
      setBankId("");
      setCategoryId("");
      setAmount("");
      setConcept("");
      toast.success("Egreso registrado correctamente");
    },
    onError: () => toast.error("Error al registrar el egreso"),
  });

  const deleteMutation = trpc.expenses.delete.useMutation({
    onSuccess: () => {
      utils.expenses.list.invalidate();
      utils.cashflow.summary.invalidate();
      utils.cashflow.bankBalances.invalidate();
      utils.cashflow.recentMovements.invalidate();
      setDeleteId(null);
      toast.success("Egreso eliminado");
    },
    onError: () => toast.error("Error al eliminar"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankId || !categoryId || !amount || !concept) {
      toast.error("Todos los campos marcados son obligatorios");
      return;
    }
    createMutation.mutate({
      date,
      bankId: Number(bankId),
      categoryId: Number(categoryId),
      amount: Math.round(parseFloat(amount) * 100),
      concept,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Egresos</h1>
        <p className="text-muted-foreground mt-1">Registra y gestiona los egresos del sistema</p>
      </div>

      {/* Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Registrar Egreso</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Fecha</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} min={minDate} />
            </div>
            <div className="space-y-2">
              <Label>Banco *</Label>
              <Select value={bankId} onValueChange={setBankId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar banco" />
                </SelectTrigger>
                <SelectContent>
                  {banks?.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoría *</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar categoría" />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Monto *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Concepto *</Label>
              <Input
                placeholder="Descripción del egreso"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
              />
            </div>
            <div className="flex items-end sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={createMutation.isPending}>
                Guardar Egreso
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Egresos Registrados</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Fecha</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Banco</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Categoría</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Concepto</th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">Monto</th>
                    <th className="text-center py-3 px-2 font-medium text-muted-foreground">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses?.map((exp) => (
                    <tr key={exp.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-2">{new Date(exp.date).toLocaleDateString("es-MX")}</td>
                      <td className="py-3 px-2">{exp.bankName || "-"}</td>
                      <td className="py-3 px-2">{exp.categoryName || "-"}</td>
                      <td className="py-3 px-2">{exp.concept}</td>
                      <td className="py-3 px-2 text-right font-medium text-red-600">
                        {formatCurrency(exp.amount)}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => setDeleteId(exp.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(!expenses || expenses.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-muted-foreground">
                        No hay egresos registrados
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar egreso</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El egreso será eliminado permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
