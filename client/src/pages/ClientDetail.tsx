import { trpc } from "@/lib/trpc";
import { useRoute, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Phone, Mail, MapPin, FileText, User, Calendar, ExternalLink } from "lucide-react";

function formatCurrency(cents: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(cents / 100);
}

export default function ClientDetail() {
  const [, params] = useRoute("/clients/:id");
  const [, navigate] = useLocation();
  const clientId = Number(params?.id);

  const { data: client, isLoading: loadingClient } = trpc.clients.getById.useQuery(
    { id: clientId },
    { enabled: !!clientId }
  );
  const { data: orders, isLoading: loadingOrders } = trpc.clients.orderHistory.useQuery(
    { clientId },
    { enabled: !!clientId }
  );

  if (!clientId) return <div className="p-8 text-muted-foreground">Cliente no encontrado.</div>;

  // Resumen financiero
  const totalFacturado = (orders ?? []).reduce((s: number, o: any) => s + Number(o.totalAmount || 0), 0);
  const totalCobrado = (orders ?? []).reduce((s: number, o: any) => s + Number(o.totalPaid || 0), 0);
  const totalAdeudo = totalFacturado - totalCobrado;
  const ordenesActivas = (orders ?? []).filter((o: any) => !String(o.statusName).toLowerCase().includes("entregado")).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/clients")} className="h-8 w-8">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          {loadingClient ? (
            <Skeleton className="h-7 w-48" />
          ) : (
            <h1 className="text-2xl font-bold tracking-tight">{client?.name ?? "Cliente"}</h1>
          )}
          <p className="text-muted-foreground text-sm mt-0.5">Detalle del cliente</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna izquierda: info del cliente */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" /> Información
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingClient ? (
                <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-5 w-full" />)}</div>
              ) : client ? (
                <>
                  {client.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span>{client.phone}</span>
                    </div>
                  )}
                  {client.phone2 && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span>{client.phone2} <span className="text-muted-foreground text-xs">(alt.)</span></span>
                    </div>
                  )}
                  {client.email && (
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate">{client.email}</span>
                    </div>
                  )}
                  {client.address && (
                    <div className="flex items-start gap-2 text-sm">
                      <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                      <span>{client.address}</span>
                    </div>
                  )}
                  {client.referralSource && (
                    <div className="flex items-center gap-2 text-sm">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="text-muted-foreground">Cómo se enteró:</span>
                      <span>{client.referralSource}</span>
                    </div>
                  )}
                  {client.notes && (
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground mb-1">Notas</p>
                      <p className="text-sm">{client.notes}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t">
                    <Calendar className="h-3 w-3" />
                    <span>Cliente desde {new Date(client.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })}</span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No se encontró el cliente.</p>
              )}
            </CardContent>
          </Card>

          {/* Resumen financiero */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Resumen financiero</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingOrders ? (
                <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
              ) : (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total facturado</span>
                    <span className="text-sm font-semibold">{formatCurrency(totalFacturado)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total cobrado</span>
                    <span className="text-sm font-semibold text-green-600">{formatCurrency(totalCobrado)}</span>
                  </div>
                  <div className="flex justify-between items-center border-t pt-2">
                    <span className="text-sm font-medium">Saldo pendiente</span>
                    <span className={`text-sm font-bold ${totalAdeudo > 0 ? "text-red-600" : "text-green-600"}`}>
                      {totalAdeudo > 0 ? formatCurrency(totalAdeudo) : "Al corriente"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center border-t pt-2">
                    <span className="text-sm text-muted-foreground">Órdenes activas</span>
                    <Badge variant={ordenesActivas > 0 ? "default" : "secondary"}>{ordenesActivas}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total órdenes</span>
                    <Badge variant="outline">{(orders ?? []).length}</Badge>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Columna derecha: historial de órdenes */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                Historial de órdenes
                {!loadingOrders && orders && (
                  <span className="text-sm font-normal text-muted-foreground ml-1">({orders.length})</span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingOrders ? (
                <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
              ) : !orders || orders.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-muted-foreground text-sm">Este cliente no tiene órdenes de servicio.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {orders.map((order: any) => {
                    const total = Number(order.totalAmount || 0);
                    const paid = Number(order.totalPaid || 0);
                    const balance = total - paid;
                    const isPaid = balance <= 0 && total > 0;
                    const isWarranty = Number(order.isWarranty) === 1;

                    return (
                      <div
                        key={order.id}
                        className="py-3 px-2 -mx-2 hover:bg-muted/20 rounded-lg transition-colors cursor-pointer"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-mono font-semibold text-primary">
                                {order.folio}
                              </span>
                              {isWarranty && (
                                <Badge variant="outline" className="text-xs border-amber-400 text-amber-600">GA</Badge>
                              )}
                              {order.statusName && (
                                <Badge
                                  variant="secondary"
                                  className="text-xs"
                                  style={order.statusColor ? { backgroundColor: `${order.statusColor}20`, color: order.statusColor, borderColor: `${order.statusColor}40` } : {}}
                                >
                                  {order.statusName}
                                </Badge>
                              )}
                              {Number(order.noRepair) === 1 && (
                                <Badge variant="destructive" className="text-xs">Sin reparación</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                              {order.deviceTypeName && <span>{order.deviceTypeName}</span>}
                              {order.deviceModel && <><span>&middot;</span><span>{order.deviceModel}</span></>}
                              <span>&middot;</span>
                              <span>{new Date(order.createdAt).toLocaleDateString("es-MX")}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-0.5">
                            <p className="text-sm font-semibold">{formatCurrency(total)}</p>
                            {total > 0 && (
                              <p className={`text-xs font-medium ${isPaid ? "text-green-600" : "text-red-500"}`}>
                                {isPaid ? "Pagado" : `Saldo: ${formatCurrency(balance)}`}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-end mt-1">
                          <ExternalLink className="h-3 w-3 text-muted-foreground/50" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
