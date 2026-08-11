import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { generateQuotePdf } from "@/lib/generateQuotePdf";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, CheckCircle2, ClipboardList, ExternalLink, FileText, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation, useRoute } from "wouter";

export default function QuoteDetail() {
  const [, params] = useRoute("/quotes/:id");
  const quoteId = Number(params?.id);
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [showConvert, setShowConvert] = useState(false);
  const [businessDays, setBusinessDays] = useState("");
  const { data: quote, isLoading } = trpc.quotes.getById.useQuery({ id: quoteId }, { enabled: Number.isFinite(quoteId) });
  const convertMutation = trpc.quotes.convert.useMutation({
    onSuccess: async (order) => {
      await Promise.all([utils.quotes.getById.invalidate({ id: quoteId }), utils.quotes.list.invalidate(), utils.orders.list.invalidate()]);
      toast.success(`Cotización convertida en ${order.folio}`);
      setLocation(`/orders/${order.id}`);
    },
    onError: (error) => toast.error(error.message),
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-9 w-52" /><Skeleton className="h-56 w-full" /></div>;
  if (!quote) return <div className="p-8 text-center text-muted-foreground">Cotización no encontrada.</div>;
  const isDiagnostic = quote.items.some((item) => item.itemType === "diagnostic");
  const canConvert = quote.status === "pending";

  const convert = () => {
    if (!isDiagnostic && (!Number.isInteger(Number(businessDays)) || Number(businessDays) <= 0)) {
      toast.error("Indica los días hábiles de entrega de la orden");
      return;
    }
    convertMutation.mutate({ quoteId, businessDays: isDiagnostic ? undefined : Number(businessDays) });
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => setLocation("/quotes")}><ArrowLeft className="h-4 w-4 mr-1" /> Cotizaciones</Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => generateQuotePdf(quote)}><Printer className="h-4 w-4 mr-1" /> Imprimir</Button>
          {canConvert ? <Button onClick={() => setShowConvert(true)}><CheckCircle2 className="h-4 w-4 mr-1" /> {quote.sourceOrderId ? "Autorizar orden vinculada" : "Autorizar y crear orden"}</Button> : quote.convertedOrderId ? <Button variant="outline" onClick={() => setLocation(`/orders/${quote.convertedOrderId}`)}><ExternalLink className="h-4 w-4 mr-1" /> Ver orden {quote.convertedOrderId}</Button> : null}
        </div>
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-5 flex flex-wrap justify-between gap-4">
          <div>
            <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /><h1 className="text-2xl font-bold">{quote.folio}</h1><Badge className={quote.status === "converted" ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}>{quote.status === "converted" ? "Autorizada" : "No autorizada"}</Badge></div>
            <p className="text-sm text-muted-foreground mt-2">Creada el {new Date(quote.createdAt).toLocaleDateString("es-MX", { dateStyle: "long" })}</p>
            {quote.sourceOrderId && <button className="mt-2 text-sm font-medium text-primary hover:underline" onClick={() => setLocation(`/orders/${quote.sourceOrderId}`)}>Ligada al diagnóstico OS #{quote.sourceOrderId}</button>}
          </div>
          <div className="text-right"><p className="text-xs text-muted-foreground uppercase">Total cotizado</p><p className="text-2xl font-bold">${(quote.totalAmount / 100).toFixed(2)}</p></div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Cliente y equipo</CardTitle></CardHeader><CardContent className="text-sm space-y-1"><button onClick={() => setLocation(`/clients/${quote.clientId}`)} className="font-semibold text-primary hover:underline">{quote.clientName}</button><p>{quote.clientPhone || "Sin teléfono"}</p><p className="text-muted-foreground">{quote.deviceTypeName || "Equipo"} {quote.deviceModel ? `• ${quote.deviceModel}` : ""}</p></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Falla reportada</CardTitle></CardHeader><CardContent className="text-sm"><p>{quote.faultDescription}</p>{quote.notes && <p className="text-muted-foreground mt-3">Notas: {quote.notes}</p>}</CardContent></Card>
      </div>

      <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><ClipboardList className="h-4 w-4" /> Partidas cotizadas</CardTitle></CardHeader><CardContent className="p-0"><table className="w-full text-sm"><thead className="border-y bg-muted/30 text-muted-foreground"><tr><th className="text-left p-3">Concepto</th><th className="text-center p-3">Cant.</th><th className="text-right p-3">P. unit.</th><th className="text-right p-3">Subtotal</th></tr></thead><tbody>{quote.items.map((item) => <tr key={item.id} className="border-b last:border-0"><td className="p-3"><span className="capitalize text-xs text-muted-foreground mr-2">{item.itemType}</span>{item.concept}</td><td className="p-3 text-center">{item.quantity}</td><td className="p-3 text-right">${(item.unitPrice / 100).toFixed(2)}</td><td className="p-3 text-right font-medium">${(item.unitPrice * item.quantity / 100).toFixed(2)}</td></tr>)}</tbody></table></CardContent></Card>

      {showConvert && <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowConvert(false)}><div className="bg-white rounded-lg w-full max-w-md p-6" onClick={(event) => event.stopPropagation()}><h2 className="text-lg font-semibold">Autorizar cotización</h2>{isDiagnostic ? <p className="text-sm text-muted-foreground mt-2">Se creará una orden de diagnóstico pendiente. El plazo y los servicios se definirán al autorizar el diagnóstico desde la orden.</p> : <div className="mt-4 space-y-2"><Label>Días hábiles de entrega *</Label><Input type="number" min="1" value={businessDays} onChange={(event) => setBusinessDays(event.target.value)} placeholder="Ej. 3" /><p className="text-xs text-muted-foreground">{quote.sourceOrderId ? "Este plazo autorizará la orden de diagnóstico vinculada." : "Este será el plazo global de la Orden de Servicio."}</p></div>}<div className="flex justify-end gap-2 mt-5"><Button variant="outline" onClick={() => setShowConvert(false)}>Cancelar</Button><Button onClick={convert} disabled={convertMutation.isPending}>{quote.sourceOrderId ? "Autorizar orden" : "Crear Orden de Servicio"}</Button></div></div></div>}
    </div>
  );
}
