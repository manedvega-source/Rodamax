import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, FileText, Shield } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { localDateRange, localDateStr, localMonthRange } from "@/lib/utils";

export default function Warranties() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [pendingFilter, setPendingFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<"recent" | "month" | "range">("recent");
  const [monthValue, setMonthValue] = useState(() => localDateStr().slice(0, 7));
  const [startDate, setStartDate] = useState(() => localDateStr());
  const [endDate, setEndDate] = useState(() => localDateStr());
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  const dateRange = useMemo(() => dateFilter === "month" ? localMonthRange(monthValue) : dateFilter === "range" ? localDateRange(startDate, endDate) : {}, [dateFilter, monthValue, startDate, endDate]);
  const { data, isLoading } = trpc.orders.list.useQuery({
    search: search || undefined,
    statusId: statusFilter !== "all" ? Number(statusFilter) : undefined,
    isWarranty: true,
    ...dateRange,
  });
  const { data: statuses } = trpc.serviceCatalogs.orderStatuses.list.useQuery();

  // Obtener ID de estatus Entregado
  const entregadoId = statuses?.find(s => s.name.toLowerCase().includes("entregado"))?.id;
  let filteredOrders = data?.orders || [];

  // Aplicar filtro de pendientes
  if (pendingFilter === "pending-quote") {
    filteredOrders = filteredOrders.filter((o: any) => o.isQuoted === 0 && o.isAuthorized === 0 && o.statusId !== entregadoId);
  } else if (pendingFilter === "pending-auth") {
    filteredOrders = filteredOrders.filter((o: any) => o.isQuoted === 1 && o.isAuthorized === 0 && o.statusId !== entregadoId);
  }

  // Técnico solo ve órdenes activas (no entregadas)
  if (user?.role === "tecnico" && entregadoId) {
    filteredOrders = filteredOrders.filter((o: any) => o.statusId !== entregadoId);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Shield className="h-6 w-6 text-purple-600" /> Garantías
          </h1>
          <p className="text-muted-foreground mt-1">Órdenes de servicio abiertas como garantía.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por folio o cliente..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {statuses?.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={pendingFilter} onValueChange={setPendingFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Pendientes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pending-quote">Pendientes de cotización</SelectItem>
            <SelectItem value="pending-auth">Pendientes de autorización</SelectItem>
          </SelectContent>
        </Select>
        <Select value={dateFilter} onValueChange={(value) => setDateFilter(value as "recent" | "month" | "range")}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Fecha" /></SelectTrigger>
          <SelectContent><SelectItem value="recent">Últimas</SelectItem><SelectItem value="month">Por mes</SelectItem><SelectItem value="range">Intervalo</SelectItem></SelectContent>
        </Select>
        {dateFilter === "month" && <Input type="month" value={monthValue} onChange={(event) => setMonthValue(event.target.value)} className="w-[165px]" />}
        {dateFilter === "range" && <><Input type="date" aria-label="Fecha inicial" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="w-[160px]" /><Input type="date" aria-label="Fecha final" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="w-[160px]" /></>}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : (
            <div className="divide-y">
              {filteredOrders?.map((order: any) => (
                <div
                  key={order.id}
                  className="px-4 py-2 hover:bg-muted/30 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  onClick={() => setLocation(`/orders/${order.id}`)}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <FileText className="h-4 w-4 text-purple-600 shrink-0" />
                    <span className="font-semibold text-xs whitespace-nowrap">{order.folio}</span>
                    <Badge style={{ backgroundColor: order.statusColor || "#6b7280", color: "#fff" }} className="text-[9px] px-1 py-0 shrink-0">{order.statusName}</Badge>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 shrink-0 text-purple-600 border-purple-300">Garantía</Badge>
                    <span className="text-xs text-muted-foreground truncate">{order.clientName}</span>
                    {order.deviceModel && <span className="text-xs text-muted-foreground truncate hidden sm:inline">• {order.deviceModel}</span>}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-xs font-medium">T: ${((order.totalAmount || 0) / 100).toFixed(0)}</p>
                      <p className="text-[10px] text-emerald-600">P: ${((order.totalPaid || 0) / 100).toFixed(0)}</p>
                      <p className={`text-[10px] ${(order.balance || 0) > 0 ? "text-amber-600 font-medium" : "text-emerald-600"}`}>
                        {(order.balance || 0) > 0 ? `S: $${((order.balance || 0) / 100).toFixed(0)}` : "Liquidado"}
                      </p>
                    </div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{new Date(order.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "short" })}</span>
                  </div>
                </div>
              ))}
              {(!filteredOrders || filteredOrders.length === 0) && (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  No hay garantías registradas
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
