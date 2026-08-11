import { trpc } from "@/lib/trpc";
import { localDateStr } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Pencil, Trash2, ChevronDown, ChevronUp, Download, Users, CreditCard, AlertCircle, BarChart2, FileText } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";

function formatCurrency(cents: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(cents / 100);
}

type DateMode = "month" | "week" | "custom";

function getMonthRange(monthStr: string) {
  const [year, month] = monthStr.split("-").map(Number);
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

function getWeekRange(dateStr: string) {
  let date: Date;
  if (dateStr.includes("W")) {
    const [yearStr, weekStr] = dateStr.split("-W");
    const year = parseInt(yearStr);
    const week = parseInt(weekStr);
    const jan4 = new Date(year, 0, 4);
    const jan4Day = jan4.getDay() || 7;
    const mondayOfWeek1 = new Date(jan4);
    mondayOfWeek1.setDate(jan4.getDate() - jan4Day + 1);
    date = new Date(mondayOfWeek1);
    date.setDate(mondayOfWeek1.getDate() + (week - 1) * 7);
  } else {
    date = new Date(dateStr);
    const day = date.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    date.setDate(date.getDate() + diffToMonday);
  }
  const monday = new Date(date);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { startDate: monday.toISOString(), endDate: sunday.toISOString() };
}

function getCustomRange(start: string, end: string) {
  return {
    startDate: new Date(start + "T00:00:00").toISOString(),
    endDate: new Date(end + "T23:59:59").toISOString(),
  };
}

function formatDateLabel(startDate: string, endDate: string) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return `${start.toLocaleDateString("es-MX", { day: "2-digit", month: "short" })} - ${end.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })}`;
}

// ─── Componente de filtros de fecha (reutilizable) ───────────────────────────
function DateFilters({
  dateMode, setDateMode,
  monthValue, setMonthValue,
  weekValue, setWeekValue,
  customStart, setCustomStart,
  customEnd, setCustomEnd,
  dateRange,
}: any) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">Período</Label>
      <div className="flex flex-wrap gap-2">
        <Button variant={dateMode === "month" ? "default" : "outline"} size="sm" onClick={() => setDateMode("month")}>Por Mes</Button>
        <Button variant={dateMode === "week" ? "default" : "outline"} size="sm" onClick={() => setDateMode("week")}>Por Semana</Button>
        <Button variant={dateMode === "custom" ? "default" : "outline"} size="sm" onClick={() => setDateMode("custom")}>Intervalo</Button>
      </div>
      <div className="flex flex-wrap gap-3">
        {dateMode === "month" && <Input type="month" value={monthValue} onChange={(e) => setMonthValue(e.target.value)} className="w-48" />}
        {dateMode === "week" && <Input type="week" value={weekValue} onChange={(e) => setWeekValue(e.target.value)} className="w-48" />}
        {dateMode === "custom" && (
          <>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground shrink-0">Desde</Label>
              <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-40" />
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground shrink-0">Hasta</Label>
              <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-40" />
            </div>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{formatDateLabel(dateRange.startDate, dateRange.endDate)}</p>
    </div>
  );
}

// ─── Pestaña Movimientos ─────────────────────────────────────────────────────
function MovimientosTab() {
  const now = new Date();
  const [dateMode, setDateMode] = useState<DateMode>("month");
  const [monthValue, setMonthValue] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [weekValue, setWeekValue] = useState(localDateStr(now));
  const [customStart, setCustomStart] = useState(localDateStr(now));
  const [customEnd, setCustomEnd] = useState(localDateStr(now));
  const [type, setType] = useState<"income" | "expense">("income");
  const [selectedCategories, setSelectedCategories] = useState<number[]>([]);
  const [selectedBanks, setSelectedBanks] = useState<number[] | null>(null);
  const [showAllMovements, setShowAllMovements] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: banks } = trpc.catalogs.banks.list.useQuery();
  const { data: incomeCategories } = trpc.catalogs.incomeCategories.list.useQuery();
  const { data: expenseCategories } = trpc.catalogs.expenseCategories.list.useQuery();
  const { data: paymentTypes } = trpc.catalogs.paymentTypes.list.useQuery();
  const utils = trpc.useUtils();

  useEffect(() => {
    if (banks && selectedBanks === null) setSelectedBanks(banks.map((b) => b.id));
  }, [banks, selectedBanks]);

  const categories = type === "income" ? incomeCategories : expenseCategories;

  const dateRange = useMemo(() => {
    if (dateMode === "month") return getMonthRange(monthValue);
    if (dateMode === "week") return getWeekRange(weekValue);
    return getCustomRange(customStart, customEnd);
  }, [dateMode, monthValue, weekValue, customStart, customEnd]);

  const queryInput = useMemo(() => ({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    type,
    categoryIds: selectedCategories.length > 0 ? selectedCategories : undefined,
    bankIds: selectedBanks && selectedBanks.length > 0 ? selectedBanks : undefined,
  }), [dateRange, type, selectedCategories, selectedBanks]);

  const { data: report, isLoading } = trpc.cashflow.report.useQuery(queryInput);

  const deleteIncomeMutation = trpc.incomes.delete.useMutation({
    onSuccess: () => { utils.cashflow.report.invalidate(); setDeleteId(null); toast.success("Ingreso eliminado"); },
  });
  const deleteExpenseMutation = trpc.expenses.delete.useMutation({
    onSuccess: () => { utils.cashflow.report.invalidate(); setDeleteId(null); toast.success("Egreso eliminado"); },
  });
  const updateIncomeMutation = trpc.incomes.update.useMutation({
    onSuccess: () => { utils.cashflow.report.invalidate(); setEditItem(null); toast.success("Ingreso actualizado"); },
    onError: () => toast.error("Error al actualizar"),
  });
  const updateExpenseMutation = trpc.expenses.update.useMutation({
    onSuccess: () => { utils.cashflow.report.invalidate(); setEditItem(null); toast.success("Egreso actualizado"); },
    onError: () => toast.error("Error al actualizar"),
  });

  const handleDelete = () => {
    if (!deleteId) return;
    if (type === "income") deleteIncomeMutation.mutate({ id: deleteId });
    else deleteExpenseMutation.mutate({ id: deleteId });
  };

  const handleEdit = (item: any) => {
    setEditItem(item);
    setEditForm({
      date: new Date(item.date).toISOString().split("T")[0],
      bankId: String(item.bankId),
      categoryId: String(item.categoryId),
      paymentTypeId: item.paymentTypeId ? String(item.paymentTypeId) : undefined,
      amount: String(item.amount / 100),
      concept: item.concept,
    });
  };

  const handleSaveEdit = () => {
    if (!editItem) return;
    const data: any = {
      id: editItem.id,
      date: editForm.date,
      bankId: Number(editForm.bankId),
      categoryId: Number(editForm.categoryId),
      amount: Math.round(parseFloat(editForm.amount) * 100),
      concept: editForm.concept,
    };
    if (type === "income") { data.paymentTypeId = Number(editForm.paymentTypeId); updateIncomeMutation.mutate(data); }
    else updateExpenseMutation.mutate(data);
  };

  const toggleCategory = (id: number) => setSelectedCategories((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  const toggleBank = (id: number) => setSelectedBanks((prev) => { const current = prev ?? []; return current.includes(id) ? current.filter((b) => b !== id) : [...current, id]; });

  const handleExportCSV = () => {
    if (!movements || movements.length === 0) { toast.error("No hay movimientos para exportar"); return; }
    const headers = type === "income" ? ["Fecha", "Banco", "Categoría", "Tipo Cobro", "Concepto", "Monto"] : ["Fecha", "Banco", "Categoría", "Concepto", "Monto"];
    const rows = movements.map((mov: any) => {
      const date = new Date(mov.date).toLocaleDateString("es-MX");
      const bank = mov.bankName || "";
      const category = mov.categoryName || "";
      const concept = mov.concept.replace(/"/g, '""');
      const amount = (mov.amount / 100).toFixed(2);
      if (type === "income") return `"${date}","${bank}","${category}","${mov.paymentTypeName || ""}","${concept}",${amount}`;
      return `"${date}","${bank}","${category}","${concept}",${amount}`;
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte_${type === "income" ? "ingresos" : "egresos"}_${formatDateLabel(dateRange.startDate, dateRange.endDate).replace(/\s/g, "_")}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    toast.success("Reporte exportado correctamente");
  };

  const movements = report?.movements ?? [];
  const INITIAL_SHOW = 20;
  const visibleMovements = showAllMovements ? movements : movements.slice(0, INITIAL_SHOW);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Filtros</CardTitle>
            <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={isLoading || movements.length === 0} className="gap-1.5">
              <Download className="h-3.5 w-3.5" /> Exportar CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <DateFilters dateMode={dateMode} setDateMode={setDateMode} monthValue={monthValue} setMonthValue={setMonthValue} weekValue={weekValue} setWeekValue={setWeekValue} customStart={customStart} setCustomStart={setCustomStart} customEnd={customEnd} setCustomEnd={setCustomEnd} dateRange={dateRange} />

          {/* Type */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Tipo de Movimiento</Label>
            <div className="flex gap-2">
              <Button variant={type === "income" ? "default" : "outline"} size="sm" onClick={() => { setType("income"); setSelectedCategories([]); }} className="gap-1.5"><TrendingUp className="h-3.5 w-3.5" /> Ingresos</Button>
              <Button variant={type === "expense" ? "default" : "outline"} size="sm" onClick={() => { setType("expense"); setSelectedCategories([]); }} className="gap-1.5"><TrendingDown className="h-3.5 w-3.5" /> Egresos</Button>
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Categorías {type === "income" ? "de Ingreso" : "de Egreso"}{selectedCategories.length > 0 && <span className="text-xs text-muted-foreground ml-2">({selectedCategories.length} seleccionada{selectedCategories.length > 1 ? "s" : ""})</span>}</Label>
            <div className="flex flex-wrap gap-2">
              {categories?.map((cat) => (
                <label key={cat.id} className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm cursor-pointer transition-colors ${selectedCategories.includes(cat.id) ? "bg-primary/10 border-primary/30 text-primary" : "hover:bg-muted/50"}`}>
                  <Checkbox checked={selectedCategories.includes(cat.id)} onCheckedChange={() => toggleCategory(cat.id)} className="h-3.5 w-3.5" />
                  {cat.name}
                </label>
              ))}
              {selectedCategories.length > 0 && <Button variant="ghost" size="sm" onClick={() => setSelectedCategories([])} className="text-xs">Limpiar</Button>}
            </div>
            {selectedCategories.length === 0 && categories && categories.length > 0 && <p className="text-xs text-muted-foreground">Todas las categorías seleccionadas por defecto</p>}
          </div>

          {/* Banks */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Bancos / Cuentas{selectedBanks && selectedBanks.length > 0 && selectedBanks.length < (banks?.length ?? 0) && <span className="text-xs text-muted-foreground ml-2">({selectedBanks.length} seleccionado{selectedBanks.length > 1 ? "s" : ""})</span>}</Label>
            <div className="flex flex-wrap gap-2">
              {banks?.map((bank) => (
                <label key={bank.id} className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm cursor-pointer transition-colors ${(selectedBanks ?? []).includes(bank.id) ? "bg-primary/10 border-primary/30 text-primary" : "hover:bg-muted/50"}`}>
                  <Checkbox checked={(selectedBanks ?? []).includes(bank.id)} onCheckedChange={() => toggleBank(bank.id)} className="h-3.5 w-3.5" />
                  {bank.name}
                </label>
              ))}
              {selectedBanks && selectedBanks.length > 0 && selectedBanks.length < (banks?.length ?? 0) && <Button variant="ghost" size="sm" onClick={() => setSelectedBanks(banks?.map((b) => b.id) ?? [])} className="text-xs">Seleccionar todos</Button>}
            </div>
            {selectedBanks && selectedBanks.length === (banks?.length ?? 0) && <p className="text-xs text-muted-foreground">Todos los bancos seleccionados</p>}
          </div>
        </CardContent>
      </Card>

      {/* Summary cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">{[1,2,3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total {type === "income" ? "Ingresos" : "Egresos"}</p><p className={`text-2xl font-bold mt-1 ${type === "income" ? "text-green-600" : "text-red-600"}`}>{formatCurrency(report?.totalAmount ?? 0)}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Movimientos</p><p className="text-2xl font-bold mt-1 text-foreground">{movements.length}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Promedio por Movimiento</p><p className="text-2xl font-bold mt-1 text-foreground">{movements.length > 0 ? formatCurrency(Math.round((report?.totalAmount ?? 0) / movements.length)) : "$0.00"}</p></CardContent></Card>
        </div>
      )}

      {/* Movements list */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">Movimientos{movements.length > 0 && <span className="text-sm font-normal text-muted-foreground ml-2">({movements.length} resultado{movements.length !== 1 ? "s" : ""})</span>}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : movements.length === 0 ? (
            <div className="py-10 text-center"><p className="text-muted-foreground">No se encontraron movimientos con los filtros seleccionados</p></div>
          ) : (
            <div className="space-y-0 divide-y">
              {visibleMovements.map((mov: any) => (
                <div key={mov.id} className="flex items-center justify-between py-3 hover:bg-muted/20 transition-colors px-2 -mx-2 rounded-lg">
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{mov.concept}</p>
                      <Badge variant="outline" className="text-xs shrink-0">{mov.categoryName || "Sin categoría"}</Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{new Date(mov.date).toLocaleDateString("es-MX")}</span>
                      <span>&middot;</span>
                      <span>{mov.bankName || "Sin banco"}</span>
                      {type === "income" && mov.paymentTypeName && <><span>&middot;</span><span>{mov.paymentTypeName}</span></>}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-4">
                    <span className={`text-sm font-semibold ${type === "income" ? "text-green-600" : "text-red-600"}`}>{formatCurrency(mov.amount)}</span>
                    <div className="flex items-center gap-0.5">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(mov)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteId(mov.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </div>
              ))}
              {movements.length > INITIAL_SHOW && (
                <div className="pt-3 text-center">
                  <Button variant="ghost" size="sm" onClick={() => setShowAllMovements(!showAllMovements)} className="gap-1.5 text-muted-foreground">
                    {showAllMovements ? <><ChevronUp className="h-3.5 w-3.5" /> Mostrar menos</> : <><ChevronDown className="h-3.5 w-3.5" /> Ver todos ({movements.length - INITIAL_SHOW} más)</>}
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editItem !== null} onOpenChange={() => setEditItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Editar {type === "income" ? "Ingreso" : "Egreso"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2"><Label>Fecha</Label><Input type="date" value={editForm.date || ""} onChange={(e) => setEditForm({ ...editForm, date: e.target.value })} /></div>
            <div className="space-y-2"><Label>Banco</Label><Select value={editForm.bankId || ""} onValueChange={(v) => setEditForm({ ...editForm, bankId: v })}><SelectTrigger><SelectValue placeholder="Seleccionar banco" /></SelectTrigger><SelectContent>{banks?.map((b) => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Categoría</Label><Select value={editForm.categoryId || ""} onValueChange={(v) => setEditForm({ ...editForm, categoryId: v })}><SelectTrigger><SelectValue placeholder="Seleccionar categoría" /></SelectTrigger><SelectContent>{categories?.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent></Select></div>
            {type === "income" && <div className="space-y-2"><Label>Tipo de Cobro</Label><Select value={editForm.paymentTypeId || ""} onValueChange={(v) => setEditForm({ ...editForm, paymentTypeId: v })}><SelectTrigger><SelectValue placeholder="Seleccionar tipo" /></SelectTrigger><SelectContent>{paymentTypes?.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent></Select></div>}
            <div className="space-y-2"><Label>Monto</Label><Input type="number" step="0.01" min="0" value={editForm.amount || ""} onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })} /></div>
            <div className="space-y-2"><Label>Concepto</Label><Input value={editForm.concept || ""} onChange={(e) => setEditForm({ ...editForm, concept: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>Cancelar</Button>
            <Button onClick={handleSaveEdit} disabled={updateIncomeMutation.isPending || updateExpenseMutation.isPending}>Guardar Cambios</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar movimiento</AlertDialogTitle>
            <AlertDialogDescription>Esta acción no se puede deshacer. El movimiento será eliminado permanentemente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Pestaña Clientes ────────────────────────────────────────────────────────
function ClientesTab() {
  const now = new Date();
  const [dateMode, setDateMode] = useState<DateMode>("month");
  const [monthValue, setMonthValue] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [weekValue, setWeekValue] = useState(localDateStr(now));
  const [customStart, setCustomStart] = useState(localDateStr(now));
  const [customEnd, setCustomEnd] = useState(localDateStr(now));
  const [referralFilter, setReferralFilter] = useState<string>("all");

  const { data: referralSources } = trpc.referralSources.list.useQuery();

  const dateRange = useMemo(() => {
    if (dateMode === "month") return getMonthRange(monthValue);
    if (dateMode === "week") return getWeekRange(weekValue);
    return getCustomRange(customStart, customEnd);
  }, [dateMode, monthValue, weekValue, customStart, customEnd]);

  const queryInput = useMemo(() => ({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    referralSource: referralFilter !== "all" ? referralFilter : undefined,
  }), [dateRange, referralFilter]);

  const { data: report, isLoading } = trpc.cashflow.clientsReport.useQuery(queryInput);

  const handleExportCSV = () => {
    const clients = report?.clients ?? [];
    if (clients.length === 0) { toast.error("No hay clientes para exportar"); return; }
    const headers = ["Nombre", "Teléfono", "Email", "Cómo se enteró", "Órdenes", "Ventas", "Fecha registro"];
    const rows = clients.map((c: any) => `"${c.name}","${c.phone || ""}","${c.email || ""}","${c.referralSource || ""}",${c.totalOrders},${c.totalSales},"${new Date(c.createdAt).toLocaleDateString("es-MX")}"`);
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte_clientes_${formatDateLabel(dateRange.startDate, dateRange.endDate).replace(/\s/g, "_")}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    toast.success("Reporte exportado");
  };

  const clients = report?.clients ?? [];
  const byReferral = report?.byReferral ?? {};

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Filtros</CardTitle>
            <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={isLoading || clients.length === 0} className="gap-1.5"><Download className="h-3.5 w-3.5" /> Exportar CSV</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <DateFilters dateMode={dateMode} setDateMode={setDateMode} monthValue={monthValue} setMonthValue={setMonthValue} weekValue={weekValue} setWeekValue={setWeekValue} customStart={customStart} setCustomStart={setCustomStart} customEnd={customEnd} setCustomEnd={setCustomEnd} dateRange={dateRange} />
          <div className="space-y-2">
            <Label className="text-sm font-medium">Cómo se enteró</Label>
            <Select value={referralFilter} onValueChange={setReferralFilter}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Todos los medios" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los medios</SelectItem>
                {referralSources?.map((s: any) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Summary */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{[1,2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Clientes</p><p className="text-2xl font-bold mt-1 text-foreground">{report?.total ?? 0}</p></CardContent></Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Por Medio</p>
              <div className="space-y-1">
                {Object.entries(byReferral).length === 0 ? <p className="text-sm text-muted-foreground">Sin datos</p> : Object.entries(byReferral).map(([key, count]) => (
                  <div key={key} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{key}</span>
                    <Badge variant="secondary">{count as number}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Clients list */}
      <Card>
        <CardHeader><CardTitle className="text-base font-semibold">Clientes registrados{clients.length > 0 && <span className="text-sm font-normal text-muted-foreground ml-2">({clients.length})</span>}</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : clients.length === 0 ? (
            <div className="py-10 text-center"><p className="text-muted-foreground">No se encontraron clientes en el período seleccionado</p></div>
          ) : (
            <div className="divide-y">
              {clients.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between py-3 px-2 -mx-2 hover:bg-muted/20 rounded-lg">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{c.name}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {c.phone && <span>{c.phone}</span>}
                      {c.referralSource && <><span>&middot;</span><span>{c.referralSource}</span></>}
                      <span>&middot;</span>
                      <span>{new Date(c.createdAt).toLocaleDateString("es-MX")}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {Number(c.totalOrders) > 0 && <Badge variant="outline">{c.totalOrders} orden{Number(c.totalOrders) !== 1 ? "es" : ""}</Badge>}
                    {Number(c.totalSales) > 0 && <Badge variant="outline">{c.totalSales} venta{Number(c.totalSales) !== 1 ? "s" : ""}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Pestaña Pagos ───────────────────────────────────────────────────────────
function PagosTab() {
  const now = new Date();
  const [view, setView] = useState<"historial" | "adeudos">("historial");
  const [dateMode, setDateMode] = useState<DateMode>("month");
  const [monthValue, setMonthValue] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [weekValue, setWeekValue] = useState(localDateStr(now));
  const [customStart, setCustomStart] = useState(localDateStr(now));
  const [customEnd, setCustomEnd] = useState(localDateStr(now));

  const dateRange = useMemo(() => {
    if (dateMode === "month") return getMonthRange(monthValue);
    if (dateMode === "week") return getWeekRange(weekValue);
    return getCustomRange(customStart, customEnd);
  }, [dateMode, monthValue, weekValue, customStart, customEnd]);

  const paymentsInput = useMemo(() => ({ startDate: dateRange.startDate, endDate: dateRange.endDate }), [dateRange]);

  const { data: paymentsReport, isLoading: loadingPayments } = trpc.cashflow.paymentsReport.useQuery(paymentsInput, { enabled: view === "historial" });
  const { data: debtsReport, isLoading: loadingDebts } = trpc.cashflow.debtsReport.useQuery(undefined, { enabled: view === "adeudos" });

  const payments = paymentsReport?.payments ?? [];
  const debts = debtsReport?.orders ?? [];

  const handleExportPaymentsCSV = () => {
    if (payments.length === 0) { toast.error("No hay pagos para exportar"); return; }
    const headers = ["Folio", "Cliente", "Teléfono", "Banco", "Monto", "Fecha"];
    const rows = payments.map((p: any) => `"${p.folio}","${p.clientName}","${p.clientPhone || ""}","${p.bankName || ""}",${(p.amount / 100).toFixed(2)},"${new Date(p.date).toLocaleDateString("es-MX")}"`);
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `historial_pagos_${formatDateLabel(dateRange.startDate, dateRange.endDate).replace(/\s/g, "_")}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    toast.success("Exportado correctamente");
  };

  const handleExportDebtsCSV = () => {
    if (debts.length === 0) { toast.error("No hay adeudos para exportar"); return; }
    const headers = ["Folio", "Cliente", "Teléfono", "Estatus", "Total", "Pagado", "Saldo", "Fecha"];
    const rows = debts.map((o: any) => `"${o.folio}","${o.clientName}","${o.clientPhone || ""}","${o.statusName || ""}",${(o.totalAmount / 100).toFixed(2)},${(o.totalPaid / 100).toFixed(2)},${((o.totalAmount - o.totalPaid) / 100).toFixed(2)},"${new Date(o.createdAt).toLocaleDateString("es-MX")}"`);
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `adeudos_${new Date().toLocaleDateString("es-MX").replace(/\//g, "-")}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    toast.success("Exportado correctamente");
  };

  return (
    <div className="space-y-6">
      {/* Toggle historial / adeudos */}
      <div className="flex gap-2">
        <Button variant={view === "historial" ? "default" : "outline"} size="sm" onClick={() => setView("historial")} className="gap-1.5"><CreditCard className="h-3.5 w-3.5" /> Historial de pagos</Button>
        <Button variant={view === "adeudos" ? "default" : "outline"} size="sm" onClick={() => setView("adeudos")} className="gap-1.5"><AlertCircle className="h-3.5 w-3.5" /> Adeudos</Button>
      </div>

      {view === "historial" && (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Filtros de fecha</CardTitle>
                <Button variant="outline" size="sm" onClick={handleExportPaymentsCSV} disabled={loadingPayments || payments.length === 0} className="gap-1.5"><Download className="h-3.5 w-3.5" /> Exportar CSV</Button>
              </div>
            </CardHeader>
            <CardContent>
              <DateFilters dateMode={dateMode} setDateMode={setDateMode} monthValue={monthValue} setMonthValue={setMonthValue} weekValue={weekValue} setWeekValue={setWeekValue} customStart={customStart} setCustomStart={setCustomStart} customEnd={customEnd} setCustomEnd={setCustomEnd} dateRange={dateRange} />
            </CardContent>
          </Card>

          {/* Summary */}
          {!loadingPayments && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Cobrado</p><p className="text-2xl font-bold mt-1 text-green-600">{formatCurrency(paymentsReport?.totalAmount ?? 0)}</p></CardContent></Card>
              <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Número de Pagos</p><p className="text-2xl font-bold mt-1 text-foreground">{payments.length}</p></CardContent></Card>
            </div>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Historial de pagos{payments.length > 0 && <span className="text-sm font-normal text-muted-foreground ml-2">({payments.length})</span>}</CardTitle></CardHeader>
            <CardContent>
              {loadingPayments ? (
                <div className="space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
              ) : payments.length === 0 ? (
                <div className="py-10 text-center"><p className="text-muted-foreground">No se encontraron pagos en el período seleccionado</p></div>
              ) : (
                <div className="divide-y">
                  {payments.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between py-3 px-2 -mx-2 hover:bg-muted/20 rounded-lg">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs font-mono">{p.folio}</Badge>
                          <p className="text-sm font-medium">{p.clientName}</p>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {p.clientPhone && <span>{p.clientPhone}</span>}
                          {p.bankName && <><span>&middot;</span><span>{p.bankName}</span></>}
                          <span>&middot;</span>
                          <span>{new Date(p.date).toLocaleDateString("es-MX")}</span>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-green-600 ml-4">{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {view === "adeudos" && (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">Órdenes con saldo pendiente</CardTitle>
                <Button variant="outline" size="sm" onClick={handleExportDebtsCSV} disabled={loadingDebts || debts.length === 0} className="gap-1.5"><Download className="h-3.5 w-3.5" /> Exportar CSV</Button>
              </div>
            </CardHeader>
            <CardContent>
              {loadingDebts ? (
                <div className="space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
              ) : debts.length === 0 ? (
                <div className="py-10 text-center"><p className="text-muted-foreground">No hay órdenes con saldo pendiente</p></div>
              ) : (
                <>
                  <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/20 rounded-lg flex items-center justify-between">
                    <span className="text-sm font-medium text-red-700 dark:text-red-400">Total adeudado</span>
                    <span className="text-lg font-bold text-red-600">{formatCurrency(debtsReport?.totalDebt ?? 0)}</span>
                  </div>
                  <div className="divide-y">
                    {debts.map((o: any) => (
                      <div key={o.id} className="flex items-center justify-between py-3 px-2 -mx-2 hover:bg-muted/20 rounded-lg">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs font-mono">{o.folio}</Badge>
                            <p className="text-sm font-medium">{o.clientName}</p>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            {o.clientPhone && <span>{o.clientPhone}</span>}
                            {o.statusName && <><span>&middot;</span><span>{o.statusName}</span></>}
                            <span>&middot;</span>
                            <span>{new Date(o.createdAt).toLocaleDateString("es-MX")}</span>
                          </div>
                        </div>
                        <div className="text-right ml-4 space-y-0.5">
                          <p className="text-xs text-muted-foreground">Total: {formatCurrency(o.totalAmount)}</p>
                          <p className="text-xs text-muted-foreground">Pagado: {formatCurrency(o.totalPaid)}</p>
                          <p className="text-sm font-semibold text-red-600">Saldo: {formatCurrency(o.totalAmount - o.totalPaid)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ─── Pestaña Cotizaciones ────────────────────────────────────────────────────
function CotizacionesTab() {
  const now = new Date();
  const [dateMode, setDateMode] = useState<DateMode>("month");
  const [monthValue, setMonthValue] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [weekValue, setWeekValue] = useState(localDateStr(now));
  const [customStart, setCustomStart] = useState(localDateStr(now));
  const [customEnd, setCustomEnd] = useState(localDateStr(now));

  const dateRange = useMemo(() => {
    if (dateMode === "month") return getMonthRange(monthValue);
    if (dateMode === "week") return getWeekRange(weekValue);
    return getCustomRange(customStart, customEnd);
  }, [dateMode, monthValue, weekValue, customStart, customEnd]);
  const queryInput = useMemo(() => ({ startDate: dateRange.startDate, endDate: dateRange.endDate }), [dateRange]);
  const { data: report, isLoading } = trpc.cashflow.quotesReport.useQuery(queryInput);

  const quotes = report?.quotes ?? [];
  const summary = report?.summary ?? { total: 0, authorizedCount: 0, unauthorizedCount: 0, authorizedAmount: 0, unauthorizedAmount: 0, authorizationRate: 0 };
  const visibleQuotes = quotes;

  const handleExport = () => {
    if (visibleQuotes.length === 0) { toast.error("No hay cotizaciones para exportar"); return; }
    const headers = ["Folio", "Estatus", "Cliente", "Teléfono", "Total cotizado", "Orden vinculada", "Fecha"];
    const rows = visibleQuotes.map((quote: any) => [
      quote.folio,
      quote.status === "converted" ? "Autorizada" : "No autorizada",
      quote.clientName || "",
      quote.clientPhone || "",
      (Number(quote.totalAmount) / 100).toFixed(2),
      quote.convertedOrderFolio || quote.sourceOrderFolio || "",
      new Date(quote.createdAt).toLocaleDateString("es-MX"),
    ].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob(["\uFEFF" + [headers.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte_cotizaciones_${formatDateLabel(dateRange.startDate, dateRange.endDate).replace(/\s/g, "_")}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    toast.success("Reporte exportado");
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><CardTitle className="text-base font-semibold">Filtros de Cotizaciones</CardTitle><Button variant="outline" size="sm" onClick={handleExport} disabled={isLoading || visibleQuotes.length === 0} className="gap-1.5"><Download className="h-3.5 w-3.5" /> Exportar CSV</Button></div></CardHeader>
        <CardContent className="space-y-5">
          <DateFilters dateMode={dateMode} setDateMode={setDateMode} monthValue={monthValue} setMonthValue={setMonthValue} weekValue={weekValue} setWeekValue={setWeekValue} customStart={customStart} setCustomStart={setCustomStart} customEnd={customEnd} setCustomEnd={setCustomEnd} dateRange={dateRange} />
        </CardContent>
      </Card>

      {isLoading ? <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">{[1,2,3,4].map((item) => <Skeleton key={item} className="h-24" />)}</div> : <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total cotizaciones</p><p className="text-2xl font-bold mt-1">{summary.total}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Autorizadas</p><p className="text-2xl font-bold mt-1 text-emerald-600">{summary.authorizedCount}</p><p className="text-xs text-muted-foreground mt-1">{formatCurrency(summary.authorizedAmount)}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">No autorizadas</p><p className="text-2xl font-bold mt-1 text-amber-600">{summary.unauthorizedCount}</p><p className="text-xs text-muted-foreground mt-1">{formatCurrency(summary.unauthorizedAmount)}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Tasa de autorización</p><p className="text-2xl font-bold mt-1 text-primary">{summary.authorizationRate}%</p><div className="mt-3 h-2 rounded-full overflow-hidden bg-amber-100"><div className="h-full bg-emerald-500" style={{ width: `${summary.authorizationRate}%` }} /></div></CardContent></Card>
        </div>
        <Card>
          <CardHeader><CardTitle className="text-base font-semibold">Relación de cotizaciones{visibleQuotes.length > 0 && <span className="text-sm font-normal text-muted-foreground ml-2">({visibleQuotes.length})</span>}</CardTitle></CardHeader>
          <CardContent>{visibleQuotes.length === 0 ? <div className="py-10 text-center text-muted-foreground">No se encontraron cotizaciones en el período seleccionado</div> : <div className="divide-y">{visibleQuotes.map((quote: any) => <div key={quote.id} className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 -mx-2 hover:bg-muted/20 rounded-lg"><div className="min-w-0"><div className="flex items-center gap-2"><Badge variant="outline" className="font-mono">{quote.folio}</Badge><Badge className={quote.status === "converted" ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}>{quote.status === "converted" ? "Autorizada" : "No autorizada"}</Badge><p className="text-sm font-medium truncate">{quote.clientName}</p></div><div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground mt-1">{quote.clientPhone && <span>{quote.clientPhone}</span>}<span>{new Date(quote.createdAt).toLocaleDateString("es-MX")}</span>{(quote.convertedOrderFolio || quote.sourceOrderFolio) && <span>· {quote.convertedOrderFolio ? `OS: ${quote.convertedOrderFolio}` : `Diagnóstico: ${quote.sourceOrderFolio}`}</span>}</div></div><p className="text-sm font-semibold shrink-0">{formatCurrency(quote.totalAmount)}</p></div>)}</div>}</CardContent>
        </Card>
      </>}
    </div>
  );
}

// ─── Pestaña Gráficas ────────────────────────────────────────────────────────
function GraficasTab() {
  const now = new Date();
  const COLORS = { total: "#0ea5e9", paid: "#22c55e", orders: "#f59e0b", ticket: "#8b5cf6" };
  const fmtCurrency = (v: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(v);
  const tooltipFmt = (value: number, name: string) => {
    if (name === "Equipos ingresados") return [value, name];
    return [fmtCurrency(value), name];
  };

  // ── Filtros ──
  type ViewMode = "month" | "year";
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [monthValue, setMonthValue] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [yearValue, setYearValue] = useState(String(now.getFullYear()));

  // ── Opciones de visualización ──
  const [combineVentas, setCombineVentas] = useState(false); // false = separadas, true = combinadas

  // ── Opciones de exportación ──
  const [showExport, setShowExport] = useState(false);
  const [exportCols, setExportCols] = useState({ totalAmount: true, paidAmount: true, ordersCount: true, avgTicket: true });

  // ── Queries ──
  const [year, month] = useMemo(() => {
    const [y, m] = monthValue.split("-").map(Number);
    return [y, m];
  }, [monthValue]);
  const yearNum = useMemo(() => parseInt(yearValue) || now.getFullYear(), [yearValue]);

  const { data: monthData, isLoading: loadingMonth, error: errorMonth } = trpc.cashflow.chartsData.useQuery(
    { year, month }, { enabled: viewMode === "month" }
  );
  const { data: yearData, isLoading: loadingYear, error: errorYear } = trpc.cashflow.chartsDataByYear.useQuery(
    { year: yearNum }, { enabled: viewMode === "year" }
  );

  const isLoading = viewMode === "month" ? loadingMonth : loadingYear;
  const error = viewMode === "month" ? errorMonth : errorYear;

  // ── Datos normalizados ──
  const chartData = useMemo(() => {
    if (viewMode === "month") {
      return (monthData?.days ?? []).map((d: any) => ({
        label: `${parseInt(String(d.day).split("-")[2])}`,
        totalAmountPesos: d.totalAmount / 100,
        paidAmountPesos: d.paidAmount / 100,
        ordersCount: d.ordersCount,
        avgTicketPesos: d.avgTicket / 100,
      }));
    } else {
      return (yearData?.months ?? []).map((m: any) => ({
        label: m.label,
        totalAmountPesos: m.totalAmount / 100,
        paidAmountPesos: m.paidAmount / 100,
        ordersCount: m.ordersCount,
        avgTicketPesos: m.avgTicket / 100,
      }));
    }
  }, [viewMode, monthData, yearData]);

  const totalVentas = chartData.reduce((s, d) => s + d.totalAmountPesos, 0);
  const totalPagado = chartData.reduce((s, d) => s + d.paidAmountPesos, 0);
  const totalEquipos = chartData.reduce((s, d) => s + d.ordersCount, 0);
  const avgTicketPeriodo = totalEquipos > 0 ? totalVentas / totalEquipos : 0;

  const scaleLabel = viewMode === "month" ? "día" : "mes";

  // ── Exportación CSV ──
  const handleExport = () => {
    if (chartData.length === 0) { toast.error("No hay datos para exportar"); return; }
    const headers: string[] = [viewMode === "month" ? "Día" : "Mes"];
    if (exportCols.totalAmount) headers.push("Ventas totales");
    if (exportCols.paidAmount) headers.push("Total cobrado");
    if (exportCols.ordersCount) headers.push("Equipos ingresados");
    if (exportCols.avgTicket) headers.push("Ticket promedio");
    const rows = chartData.map((d) => {
      const cols: string[] = [d.label];
      if (exportCols.totalAmount) cols.push(d.totalAmountPesos.toFixed(2));
      if (exportCols.paidAmount) cols.push(d.paidAmountPesos.toFixed(2));
      if (exportCols.ordersCount) cols.push(String(d.ordersCount));
      if (exportCols.avgTicket) cols.push(d.avgTicketPesos.toFixed(2));
      return cols.join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `graficas_${viewMode === "month" ? monthValue : yearValue}.csv`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link); URL.revokeObjectURL(url);
    toast.success("Exportado correctamente");
    setShowExport(false);
  };

  return (
    <div className="space-y-6">
      {/* Controles */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-center gap-4">
            {/* Toggle mes/año */}
            <div className="flex gap-1 border rounded-lg p-1">
              <Button size="sm" variant={viewMode === "month" ? "default" : "ghost"} className="h-7 px-3 text-xs" onClick={() => setViewMode("month")}>Por Mes</Button>
              <Button size="sm" variant={viewMode === "year" ? "default" : "ghost"} className="h-7 px-3 text-xs" onClick={() => setViewMode("year")}>Por Año</Button>
            </div>
            {/* Selector */}
            {viewMode === "month" ? (
              <Input type="month" value={monthValue} onChange={(e) => setMonthValue(e.target.value)} className="w-44 h-8 text-sm" />
            ) : (
              <Input type="number" min="2020" max="2100" value={yearValue} onChange={(e) => setYearValue(e.target.value)} className="w-28 h-8 text-sm" placeholder="Año" />
            )}
            {/* Separador */}
            <div className="flex-1" />
            {/* Toggle combinar ventas */}
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={combineVentas} onCheckedChange={(v) => setCombineVentas(!!v)} className="h-4 w-4" />
              Combinar ventas totales y cobradas
            </label>
            {/* Exportar */}
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setShowExport(!showExport)}>
              <Download className="h-3.5 w-3.5" /> Exportar
            </Button>
          </div>

          {/* Panel de exportación */}
          {showExport && (
            <div className="mt-4 pt-4 border-t space-y-3">
              <p className="text-sm font-medium">Seleccionar columnas a exportar:</p>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer"><Checkbox checked={exportCols.totalAmount} onCheckedChange={(v) => setExportCols(p => ({...p, totalAmount: !!v}))} /> Ventas totales</label>
                <label className="flex items-center gap-2 text-sm cursor-pointer"><Checkbox checked={exportCols.paidAmount} onCheckedChange={(v) => setExportCols(p => ({...p, paidAmount: !!v}))} /> Total cobrado</label>
                <label className="flex items-center gap-2 text-sm cursor-pointer"><Checkbox checked={exportCols.ordersCount} onCheckedChange={(v) => setExportCols(p => ({...p, ordersCount: !!v}))} /> Equipos ingresados</label>
                <label className="flex items-center gap-2 text-sm cursor-pointer"><Checkbox checked={exportCols.avgTicket} onCheckedChange={(v) => setExportCols(p => ({...p, avgTicket: !!v}))} /> Ticket promedio</label>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleExport} disabled={!Object.values(exportCols).some(Boolean)}>Descargar CSV</Button>
                <Button size="sm" variant="ghost" onClick={() => setShowExport(false)}>Cancelar</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error */}
      {error && <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">Error al cargar datos: {error.message}</div>}

      {/* KPI cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{[1,2,3,4].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground uppercase tracking-wider">Ventas totales</p><p className="text-xl font-bold mt-1" style={{color: COLORS.total}}>{fmtCurrency(totalVentas)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground uppercase tracking-wider">Total cobrado</p><p className="text-xl font-bold mt-1" style={{color: COLORS.paid}}>{fmtCurrency(totalPagado)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground uppercase tracking-wider">Equipos ingresados</p><p className="text-xl font-bold mt-1" style={{color: COLORS.orders}}>{totalEquipos}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground uppercase tracking-wider">Ticket promedio</p><p className="text-xl font-bold mt-1" style={{color: COLORS.ticket}}>{fmtCurrency(avgTicketPeriodo)}</p></CardContent></Card>
        </div>
      )}

      {/* Gráfica ventas: separadas o combinadas */}
      {combineVentas ? (
        <Card>
          <CardHeader><CardTitle className="text-base font-semibold">Ventas totales y Cobrado por {scaleLabel}</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-64 w-full" /> : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} width={52} />
                  <Tooltip formatter={tooltipFmt} />
                  <Legend />
                  <Line type="monotone" dataKey="totalAmountPesos" name="Ventas totales" stroke={COLORS.total} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="paidAmountPesos" name="Cobrado" stroke={COLORS.paid} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Ventas totales por {scaleLabel}</CardTitle></CardHeader>
            <CardContent>
              {isLoading ? <Skeleton className="h-56 w-full" /> : (
                <ResponsiveContainer width="100%" height={230}>
                  <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} width={52} />
                    <Tooltip formatter={tooltipFmt} />
                    <Line type="monotone" dataKey="totalAmountPesos" name="Ventas totales" stroke={COLORS.total} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Total cobrado por {scaleLabel}</CardTitle></CardHeader>
            <CardContent>
              {isLoading ? <Skeleton className="h-56 w-full" /> : (
                <ResponsiveContainer width="100%" height={230}>
                  <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} width={52} />
                    <Tooltip formatter={tooltipFmt} />
                    <Line type="monotone" dataKey="paidAmountPesos" name="Cobrado" stroke={COLORS.paid} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Equipos ingresados */}
      <Card>
        <CardHeader><CardTitle className="text-base font-semibold">Equipos ingresados por {scaleLabel}</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <Skeleton className="h-52 w-full" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={35} />
                <Tooltip formatter={tooltipFmt} />
                <Bar dataKey="ordersCount" name="Equipos ingresados" fill={COLORS.orders} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Ticket promedio */}
      <Card>
        <CardHeader><CardTitle className="text-base font-semibold">Ticket promedio por {scaleLabel}</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <Skeleton className="h-52 w-full" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11 }} width={52} />
                <Tooltip formatter={tooltipFmt} />
                <Line type="monotone" dataKey="avgTicketPesos" name="Ticket promedio" stroke={COLORS.ticket} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function Reports() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Reportes</h1>
        <p className="text-muted-foreground mt-1">Consulta movimientos, clientes y pagos del negocio</p>
      </div>

      <Tabs defaultValue="movimientos" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 sm:w-auto sm:inline-flex">
          <TabsTrigger value="movimientos" className="gap-1.5"><TrendingUp className="h-3.5 w-3.5" /> Movimientos</TabsTrigger>
          <TabsTrigger value="clientes" className="gap-1.5"><Users className="h-3.5 w-3.5" /> Clientes</TabsTrigger>
          <TabsTrigger value="pagos" className="gap-1.5"><CreditCard className="h-3.5 w-3.5" /> Pagos</TabsTrigger>
          <TabsTrigger value="cotizaciones" className="gap-1.5"><FileText className="h-3.5 w-3.5" /> Cotizaciones</TabsTrigger>
          <TabsTrigger value="graficas" className="gap-1.5"><BarChart2 className="h-3.5 w-3.5" /> Gráficas</TabsTrigger>
        </TabsList>
        <TabsContent value="movimientos"><MovimientosTab /></TabsContent>
        <TabsContent value="clientes"><ClientesTab /></TabsContent>
        <TabsContent value="pagos"><PagosTab /></TabsContent>
        <TabsContent value="cotizaciones"><CotizacionesTab /></TabsContent>
        <TabsContent value="graficas"><GraficasTab /></TabsContent>
      </Tabs>
    </div>
  );
}
