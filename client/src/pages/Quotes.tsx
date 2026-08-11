import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import { CreateOrderDialog } from "@/pages/Orders";
import { FileText, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { localDateRange, localDateStr, localMonthRange } from "@/lib/utils";

export default function Quotes() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("pending");
  const [dateFilter, setDateFilter] = useState<"recent" | "month" | "range">("recent");
  const [monthValue, setMonthValue] = useState(() => localDateStr().slice(0, 7));
  const [startDate, setStartDate] = useState(() => localDateStr());
  const [endDate, setEndDate] = useState(() => localDateStr());
  const [showCreate, setShowCreate] = useState(false);
  const [, setLocation] = useLocation();
  const dateRange = useMemo(() => dateFilter === "month" ? localMonthRange(monthValue) : dateFilter === "range" ? localDateRange(startDate, endDate) : {}, [dateFilter, monthValue, startDate, endDate]);
  const queryInput = useMemo(() => ({ search: search || undefined, status: status === "all" ? undefined : status as "pending" | "converted" | "cancelled", ...dateRange }), [search, status, dateRange]);
  const { data: quotes, isLoading } = trpc.quotes.list.useQuery(queryInput);

  const statusLabel: Record<string, string> = { pending: "No autorizada", converted: "Autorizada", cancelled: "Cancelada" };
  const statusClass: Record<string, string> = { pending: "bg-amber-500", converted: "bg-emerald-600", cancelled: "bg-slate-500" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cotizaciones</h1>
          <p className="text-muted-foreground mt-1">Prepara propuestas y conviértelas en órdenes autorizadas.</p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" /> Nueva cotización</Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por folio o cliente..." value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">No autorizadas</SelectItem>
            <SelectItem value="converted">Autorizadas</SelectItem>
            <SelectItem value="cancelled">Canceladas</SelectItem>
            <SelectItem value="all">Todas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={dateFilter} onValueChange={(value) => setDateFilter(value as "recent" | "month" | "range")}>
          <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Fecha" /></SelectTrigger>
          <SelectContent><SelectItem value="recent">Últimas</SelectItem><SelectItem value="month">Por mes</SelectItem><SelectItem value="range">Intervalo</SelectItem></SelectContent>
        </Select>
        {dateFilter === "month" && <Input type="month" value={monthValue} onChange={(event) => setMonthValue(event.target.value)} className="w-full sm:w-40" />}
        {dateFilter === "range" && <><Input type="date" aria-label="Fecha inicial" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="w-full sm:w-40" /><Input type="date" aria-label="Fecha final" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="w-full sm:w-40" /></>}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="p-4 space-y-3">{[1, 2, 3].map((index) => <Skeleton key={index} className="h-16 w-full" />)}</div> :
            <div className="divide-y">
              {quotes?.map((quote) => (
                <button key={quote.id} onClick={() => setLocation(`/quotes/${quote.id}`)} className="w-full text-left px-4 py-3 hover:bg-muted/30 transition-colors flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-semibold text-sm whitespace-nowrap">{quote.folio}</span>
                    <Badge className={`${statusClass[quote.status] || "bg-slate-500"} text-white text-[10px]`}>{statusLabel[quote.status] || quote.status}</Badge>
                    <span className="text-sm text-muted-foreground truncate">{quote.clientName || "Cliente"}</span>
                    {quote.deviceModel && <span className="hidden sm:inline text-xs text-muted-foreground truncate">• {quote.deviceModel}</span>}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold">${(quote.totalAmount / 100).toFixed(2)}</p>
                    <p className="text-[11px] text-muted-foreground">{new Date(quote.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "short" })}</p>
                  </div>
                </button>
              ))}
              {(!quotes || quotes.length === 0) && <div className="p-10 text-center text-sm text-muted-foreground">No hay cotizaciones para mostrar.</div>}
            </div>}
        </CardContent>
      </Card>

      {showCreate && <CreateOrderDialog open={showCreate} onClose={() => setShowCreate(false)} mode="quote" />}
    </div>
  );
}
