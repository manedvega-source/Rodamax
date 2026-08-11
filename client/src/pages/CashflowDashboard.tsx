import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, DollarSign, Wallet } from "lucide-react";
import { useState, useMemo } from "react";

function formatCurrency(cents: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(cents / 100);
}

function getMonthRange(monthStr: string) {
  const [year, month] = monthStr.split("-").map(Number);
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

export default function CashflowDashboard() {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  );

  const range = useMemo(() => getMonthRange(month), [month]);

  const { data: summary, isLoading: loadingSummary } = trpc.cashflow.summary.useQuery(range);
  const { data: bankBalances, isLoading: loadingBanks } = trpc.cashflow.bankBalances.useQuery(range);
  const { data: movements, isLoading: loadingMovements } = trpc.cashflow.recentMovements.useQuery({ limit: 10 });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Flujo de Ingresos y Egresos
          </h1>
          <p className="text-muted-foreground mt-1">
            Resumen financiero mensual del sistema ibrist
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Mes:</span>
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-44"
          />
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Ingresos del mes"
          value={summary?.totalIncome}
          icon={<TrendingUp className="h-4 w-4" />}
          color="text-green-600"
          loading={loadingSummary}
        />
        <SummaryCard
          title="Egresos del mes"
          value={summary?.totalExpense}
          icon={<TrendingDown className="h-4 w-4" />}
          color="text-red-600"
          loading={loadingSummary}
        />
        <SummaryCard
          title="Flujo neto del mes"
          value={summary?.netFlow}
          icon={<DollarSign className="h-4 w-4" />}
          color="text-blue-600"
          loading={loadingSummary}
        />
        <SummaryCard
          title="Saldo Acumulado"
          value={summary?.accumulatedBalance}
          icon={<Wallet className="h-4 w-4" />}
          color="text-foreground"
          loading={loadingSummary}
        />
      </div>

      {/* Bank balances */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Saldos al momento por banco / cuenta
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingBanks ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Banco / Cuenta</th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">Ingresos mes</th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">Egresos mes</th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">Saldo Acumulado</th>
                  </tr>
                </thead>
                <tbody>
                  {bankBalances?.map((bank, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-3 px-2 font-medium">{bank.bankName}</td>
                      <td className="py-3 px-2 text-right text-green-600">
                        {formatCurrency(bank.monthIncome)}
                      </td>
                      <td className="py-3 px-2 text-right text-red-600">
                        {formatCurrency(bank.monthExpense)}
                      </td>
                      <td className="py-3 px-2 text-right font-medium">
                        {formatCurrency(bank.accumulatedBalance)}
                      </td>
                    </tr>
                  ))}
                  {(!bankBalances || bankBalances.length === 0) && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-muted-foreground">
                        No hay bancos registrados
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent movements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Últimos movimientos</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingMovements ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Fecha</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Tipo</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Banco</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Categoría</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Concepto</th>
                    <th className="text-right py-3 px-2 font-medium text-muted-foreground">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {movements?.map((mov, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-3 px-2">
                        {new Date(mov.date).toLocaleDateString("es-MX")}
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            mov.type === "ingreso"
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {mov.type === "ingreso" ? "Ingreso" : "Egreso"}
                        </span>
                      </td>
                      <td className="py-3 px-2">{mov.bankName || "-"}</td>
                      <td className="py-3 px-2">{mov.categoryName || "-"}</td>
                      <td className="py-3 px-2">{mov.concept}</td>
                      <td
                        className={`py-3 px-2 text-right font-medium ${
                          mov.type === "ingreso" ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        {formatCurrency(mov.amount)}
                      </td>
                    </tr>
                  ))}
                  {(!movements || movements.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-muted-foreground">
                        No hay movimientos registrados
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  icon,
  color,
  loading,
}: {
  title: string;
  value?: number;
  icon: React.ReactNode;
  color: string;
  loading: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {title}
          </p>
          {loading ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <p className={`text-2xl font-bold tracking-tight ${color}`}>
              {formatCurrency(value ?? 0)}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
