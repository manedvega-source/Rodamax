import { trpc } from "@/lib/trpc";
import { localDateStr } from "@/lib/utils";
import { generateOrderPdf } from "@/lib/generateOrderPdf";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ArrowLeft, Plus, Trash2, DollarSign, Pencil, Check, X, Shield, Ban, MessageSquare, Send, Printer } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation, useParams } from "wouter";

type AuthorizationItemForm = {
  id: string;
  itemType: "service" | "product" | "package";
  serviceNameId: string;
  catalogItemId: string;
  concept: string;
  quantity: string;
  unitPrice: string;
  qualityId: string;
};

export default function OrderDetail() {
  const params = useParams<{ id: string }>();
  const orderId = Number(params.id);
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  const { data: order, isLoading } = trpc.orders.getById.useQuery({ id: orderId });
  const { data: tickets } = trpc.tickets.list.useQuery({ orderId });
  const { data: statuses } = trpc.serviceCatalogs.orderStatuses.list.useQuery();
  const { data: serviceNames } = trpc.serviceCatalogs.serviceNames.list.useQuery();
  const { data: qualities } = trpc.serviceCatalogs.qualities.list.useQuery();
  const { data: catalogServices } = trpc.serviceCatalogs.services.list.useQuery();
  const { data: catalogProducts } = trpc.serviceCatalogs.products.list.useQuery();
  const { data: productNames } = trpc.serviceCatalogs.productNames.list.useQuery();
  const { data: catalogDiagnostics } = trpc.serviceCatalogs.diagnostics.list.useQuery();
  const { data: banks } = trpc.catalogs.banks.list.useQuery();
  const { data: paymentTypes } = trpc.catalogs.paymentTypes.list.useQuery();
  const { data: incomeCategories } = trpc.catalogs.incomeCategories.list.useQuery();
  const { data: catalogPackages } = trpc.serviceCatalogs.packages.list.useQuery();
  const { data: linkedQuote } = trpc.quotes.bySourceOrder.useQuery({ orderId }, { enabled: Number.isFinite(orderId) });
  const utils = trpc.useUtils();

  // Item form
  const [itemForm, setItemForm] = useState({ itemType: "service" as "service" | "product" | "diagnostic" | "package", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2" });
  const [showAddItem, setShowAddItem] = useState(false);
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [packageSearchOpen, setPackageSearchOpen] = useState(false);

  // Payment form
  const [paymentForm, setPaymentForm] = useState({ amount: "", bankId: "", date: localDateStr() });
  const [showAddPayment, setShowAddPayment] = useState(false);

  const [deleteItemId, setDeleteItemId] = useState<number | null>(null);
  const [deletePaymentId, setDeletePaymentId] = useState<number | null>(null);
  const [showAuthorizeDialog, setShowAuthorizeDialog] = useState(false);
  const [diagnosticDialogMode, setDiagnosticDialogMode] = useState<"quote" | "authorize" | "authorize-linked">("authorize");
  const [authorizationBusinessDays, setAuthorizationBusinessDays] = useState("");
  const [authorizationItems, setAuthorizationItems] = useState<AuthorizationItemForm[]>([
    { id: "auth-1", itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2" },
  ]);
  const [showBusinessDaysDialog, setShowBusinessDaysDialog] = useState(false);
  const [businessDaysInput, setBusinessDaysInput] = useState("");
  const [showWarrantyConfirm, setShowWarrantyConfirm] = useState(false);
  const [showNoRepairConfirm, setShowNoRepairConfirm] = useState(false);

  // Edit states
  const [editingFault, setEditingFault] = useState(false);
  const [faultText, setFaultText] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesText, setNotesText] = useState("");
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemForm, setEditItemForm] = useState({ concept: "", quantity: "", unitPrice: "" });
  const [updateCatalogPrice, setUpdateCatalogPrice] = useState(false);
  const [ticketMessage, setTicketMessage] = useState("");

  const updateStatusMutation = trpc.orders.updateStatus.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); toast.success("Estado actualizado"); },
  });
  const updateFaultMutation = trpc.orders.updateFault.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); setEditingFault(false); toast.success("Falla actualizada"); },
  });
  const updateNotesMutation = trpc.orders.updateNotes.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); setEditingNotes(false); toast.success("Notas actualizadas"); },
  });
  const updateItemMutation = trpc.orders.updateItem.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); setEditingItemId(null); toast.success("Partida actualizada"); },
  });

  const addItemMutation = trpc.orders.addItem.useMutation({
    onSuccess: () => {
      utils.orders.getById.invalidate({ id: orderId });
      setItemForm({ itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2" });
      setShowAddItem(false);
      toast.success("Partida agregada");
    },
  });

  const deleteItemMutation = trpc.orders.deleteItem.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); setDeleteItemId(null); toast.success("Partida eliminada"); },
  });

  const addPaymentMutation = trpc.orders.addPayment.useMutation({
    onSuccess: () => {
      utils.orders.getById.invalidate({ id: orderId });
      setPaymentForm({ amount: "", bankId: "", date: localDateStr() });
      setShowAddPayment(false);
      toast.success("Pago registrado");
    },
  });

  const deletePaymentMutation = trpc.orders.deletePayment.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); setDeletePaymentId(null); toast.success("Pago eliminado"); },
  });

  const addTicketMutation = trpc.tickets.add.useMutation({
    onSuccess: () => { utils.tickets.list.invalidate({ orderId }); setTicketMessage(""); toast.success("Comentario agregado"); },
  });

  const warrantyMutation = trpc.warranty.create.useMutation({
    onSuccess: (data) => { toast.success(`Orden de garantía ${data.folio} creada`); setLocation(`/orders/${data.id}`); },
  });

  const noRepairMutation = trpc.noRepair.toggle.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); toast.success("Actualizado"); },
  });

  const authorizeDiagnosticMutation = trpc.orders.authorizeDiagnostic.useMutation({
    onSuccess: () => {
      utils.orders.getById.invalidate({ id: orderId });
      setShowAuthorizeDialog(false);
      setAuthorizationBusinessDays("");
      setAuthorizationItems([{ id: "auth-1", itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2" }]);
      toast.success("Diagnóstico autorizado y partidas agregadas");
    },
    onError: (error) => toast.error(error.message),
  });
  const createDiagnosticQuoteMutation = trpc.quotes.createFromDiagnostic.useMutation({
    onSuccess: async (quote) => {
      await Promise.all([utils.quotes.bySourceOrder.invalidate({ orderId }), utils.quotes.list.invalidate(), utils.orders.getById.invalidate({ id: orderId })]);
      setShowAuthorizeDialog(false);
      toast.success(`Cotización ${quote.folio} creada`);
      setLocation(`/quotes/${quote.id}`);
    },
    onError: (error) => toast.error(error.message),
  });
  const authorizeLinkedQuoteMutation = trpc.quotes.convert.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.orders.getById.invalidate({ id: orderId }), utils.orders.list.invalidate(), utils.quotes.bySourceOrder.invalidate({ orderId }), utils.quotes.list.invalidate()]);
      setShowAuthorizeDialog(false);
      toast.success("Diagnóstico autorizado con las partidas cotizadas");
    },
    onError: (error) => toast.error(error.message),
  });
  const updateBusinessDaysMutation = trpc.orders.updateBusinessDays.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); setShowBusinessDaysDialog(false); toast.success("Plazo y fecha estimada actualizados"); },
    onError: (error) => toast.error(error.message),
  });

  const unauthorizeMutation = trpc.authorize.unset.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); toast.success("Autorización removida"); },
  });

  const quoteMutation = trpc.quote.set.useMutation({
    onSuccess: () => { utils.orders.getById.invalidate({ id: orderId }); toast.success(order?.isQuoted ? "Cotizado removido" : "Orden cotizada"); },
  });

  const deleteOrderMutation = trpc.deleteOrder.delete.useMutation({
    onSuccess: () => { toast.success("Orden eliminada"); setLocation("/orders"); },
    onError: (err) => { toast.error(err.message); },
  });

  const patchAuthorizationItem = (id: string, patch: Partial<AuthorizationItemForm>) => {
    setAuthorizationItems((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item));
  };
  const addAuthorizationItem = () => {
    setAuthorizationItems((items) => [...items, { id: `auth-${Date.now()}`, itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2" }]);
  };
  const removeAuthorizationItem = (id: string) => {
    setAuthorizationItems((items) => items.length > 1 ? items.filter((item) => item.id !== id) : items);
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  if (!order) return <div className="text-center py-12 text-muted-foreground">Orden no encontrada</div>;

  const orderServiceCategoryId = incomeCategories?.find((c) => c.name.toLowerCase() === "órdenes de servicio" || c.name.toLowerCase() === "ordenes de servicio")?.id ?? incomeCategories?.find((c) => c.name.toLowerCase().includes("orden"))?.id ?? incomeCategories?.[0]?.id;
  const defaultPaymentTypeId = paymentTypes?.[0]?.id;
  const isDiagnosticOrder = !order.isAuthorized && (order.items?.some((item) => item.itemType === "diagnostic") ?? false);
  const hasWorkItem = order.items?.some((item) => item.itemType === "service" || item.itemType === "package") ?? false;

  return (
    <div className="space-y-6">
      {/* Header con Acciones */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/orders")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{order.folio}</h1>
            <Badge style={{ backgroundColor: order.statusColor || "#6b7280", color: "#fff" }}>
              {order.statusName}
            </Badge>
            {order.isWarranty ? <Badge className="bg-purple-100 text-purple-700">Garantía</Badge> : null}
            {order.noRepair ? <Badge className="bg-red-100 text-red-700">Sin reparación</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            <button
              className="font-medium text-primary hover:underline"
              onClick={() => setLocation(`/clients/${order.clientId}`)}
            >
              {order.clientName}
            </button>
            {order.clientPhone && ` • ${order.clientPhone}`} • {new Date(order.createdAt).toLocaleDateString("es-MX")}
          </p>
        </div>
        <Select
          value={String(order.statusId)}
          onValueChange={(v) => updateStatusMutation.mutate({ id: orderId, statusId: Number(v) })}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Cambiar estado" />
          </SelectTrigger>
          <SelectContent>
            {statuses?.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => generateOrderPdf(order)}>
          <Printer className="h-3.5 w-3.5 mr-1" /> Imprimir
        </Button>
      </div>

      {/* Acciones Card */}
      <Card>
        <CardHeader><CardTitle className="text-base">Acciones</CardTitle></CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => setShowWarrantyConfirm(true)} disabled={warrantyMutation.isPending}>
            <Shield className="h-3.5 w-3.5 mr-1" /> Abrir garantía
          </Button>
          <Button variant={order.noRepair ? "default" : "outline"} size="sm" onClick={() => setShowNoRepairConfirm(true)} disabled={noRepairMutation.isPending}>
            <Ban className="h-3.5 w-3.5 mr-1" /> {order.noRepair ? "Quitar sin reparación" : "Marcar sin reparación"}
          </Button>
          {order.isAuthorized ? (
            <Button variant="default" size="sm" onClick={() => { setBusinessDaysInput(String(order.businessDays ?? "")); setShowBusinessDaysDialog(true); }}>
              <Check className="h-3.5 w-3.5 mr-1" /> Autorizado{order.businessDays ? ` · ${order.businessDays} día${order.businessDays === 1 ? "" : "s"}` : ""}
            </Button>
          ) : isDiagnosticOrder ? (
            <>
              {linkedQuote?.status === "pending" ? (
                <>
                  <Button variant="default" size="sm" onClick={() => { setDiagnosticDialogMode("authorize-linked"); setAuthorizationBusinessDays(""); setShowAuthorizeDialog(true); }}>
                    <Check className="h-3.5 w-3.5 mr-1" /> Autorizar diagnóstico
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => { setDiagnosticDialogMode("quote"); setAuthorizationItems([{ id: "quote-1", itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2" }]); setShowAuthorizeDialog(true); }}>
                  💬 Cotizar diagnóstico
                </Button>
              )}
            </>
          ) : <Badge variant="outline">Pendiente de definir</Badge>}
          {linkedQuote && <Button variant="outline" size="sm" onClick={() => setLocation(`/quotes/${linkedQuote.id}`)}>💬 {linkedQuote.folio}</Button>}
          {!isDiagnosticOrder && (order.isQuoted ? (
            <Button variant="default" size="sm" onClick={() => quoteMutation.mutate({ orderId })} disabled={quoteMutation.isPending}>💬 Cotizado</Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => quoteMutation.mutate({ orderId })} disabled={quoteMutation.isPending}>💬 Cotizar</Button>
          ))}
          {user?.role === "admin" && (
            <Button variant="destructive" size="sm" onClick={() => { if (confirm("¿Estás seguro de eliminar esta orden? Esta acción no se puede deshacer.")) deleteOrderMutation.mutate({ id: orderId }); }} disabled={deleteOrderMutation.isPending}>
              <Trash2 className="h-3.5 w-3.5 mr-1" /> Eliminar orden
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className={order.isAuthorized ? "border-primary/20" : "border-amber-300 bg-amber-50/40"}>
        <CardContent className="py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Fecha estimada de entrega</p>
            <p className={`text-sm ${order.isAuthorized ? "text-foreground" : "text-amber-800"}`}>
              {order.isAuthorized && order.deliveryDate
                ? new Date(order.deliveryDate).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })
                : "Pendiente de autorización — fecha por definir"}
            </p>
          </div>
          {order.isAuthorized === 1 && !!order.businessDays && <Badge variant="secondary">{order.businessDays} día{order.businessDays === 1 ? " hábil" : "s hábiles"}</Badge>}
        </CardContent>
      </Card>

      {/* Dialog de Garantía */}
      <AlertDialog open={showWarrantyConfirm} onOpenChange={setShowWarrantyConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Abrir orden de garantía?</AlertDialogTitle>
            <AlertDialogDescription>Se creará una nueva orden de garantía vinculada a esta orden.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { warrantyMutation.mutate({ parentOrderId: orderId }); setShowWarrantyConfirm(false); }}>Abrir garantía</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog de Sin Reparación */}
      <AlertDialog open={showNoRepairConfirm} onOpenChange={setShowNoRepairConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{order.noRepair ? "¿Quitar sin reparación?" : "¿Marcar sin reparación?"}</AlertDialogTitle>
            <AlertDialogDescription>{order.noRepair ? "La orden volverá a estado normal." : "La orden se marcará como sin reparación."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { noRepairMutation.mutate({ orderId, value: !order.noRepair }); setShowNoRepairConfirm(false); }}>{order.noRepair ? "Quitar" : "Marcar"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog de Autorización */}
      {showAuthorizeDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowAuthorizeDialog(false)}>
          <div className="bg-white rounded-lg p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-1">{diagnosticDialogMode === "quote" ? "Cotizar diagnóstico" : "Autorizar diagnóstico"}</h2>
            <p className="text-sm text-muted-foreground mb-4">{diagnosticDialogMode === "quote" ? "Agrega los servicios, paquetes y productos propuestos. Esta cotización quedará enlazada a la orden de diagnóstico." : diagnosticDialogMode === "authorize-linked" ? "Las partidas ya están definidas en la cotización vinculada. Solo indica el plazo global de entrega." : "Define el plazo total y captura el servicio o paquete resultante. Los productos son complementos."}</p>
            <div className="space-y-4">
              {diagnosticDialogMode !== "quote" && <div>
                <Label className="text-sm font-medium">Días hábiles de entrega *</Label>
                <Input type="number" min="1" step="1" className="mt-1 max-w-44" value={authorizationBusinessDays} onChange={(e) => setAuthorizationBusinessDays(e.target.value)} placeholder="Ej. 3" />
                <p className="text-xs text-muted-foreground mt-1">El plazo corresponde a toda la orden y no cuenta sábados ni domingos.</p>
              </div>}
              {diagnosticDialogMode !== "authorize-linked" && <><Separator />
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Servicios, paquetes y productos</Label>
                <Button variant="outline" size="sm" onClick={addAuthorizationItem}><Plus className="h-3.5 w-3.5 mr-1" /> Agregar partida</Button>
              </div>
              {authorizationItems.map((item, index) => {
                const workExists = authorizationItems.some((current) => (current.itemType === "service" || current.itemType === "package") && !!current.concept && !!current.unitPrice);
                return (
                  <div key={item.id} className="rounded-md border p-3 space-y-2 bg-muted/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">Partida {index + 1}</span>
                      {authorizationItems.length > 1 && <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removeAuthorizationItem(item.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Select value={item.itemType} onValueChange={(value: "service" | "product" | "package") => patchAuthorizationItem(item.id, { itemType: value, serviceNameId: "", catalogItemId: "", concept: "", unitPrice: "", qualityId: value === "service" ? "2" : "" })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="service">Servicio</SelectItem>
                          <SelectItem value="product" disabled={!workExists}>Producto</SelectItem>
                          {(order.deviceTypeName?.toLowerCase().includes("macbook") || order.deviceTypeName?.toLowerCase().includes("imac")) && <SelectItem value="package">Paquete</SelectItem>}
                        </SelectContent>
                      </Select>
                      {item.itemType === "service" && <Select value={item.serviceNameId} onValueChange={(value) => {
                        const service = serviceNames?.find((entry) => entry.id === Number(value));
                        const match = catalogServices?.find((entry) => entry.serviceNameId === Number(value) && entry.qualityId === Number(item.qualityId || "2") && entry.deviceTypeId === order.deviceTypeId);
                        patchAuthorizationItem(item.id, { serviceNameId: value, concept: service?.name || "", unitPrice: match ? String(match.price / 100) : item.unitPrice });
                      }}><SelectTrigger><SelectValue placeholder="Servicio" /></SelectTrigger><SelectContent>{serviceNames?.map((service) => <SelectItem key={service.id} value={String(service.id)}>{service.name}</SelectItem>)}</SelectContent></Select>}
                      {item.itemType === "product" && <Select value={item.catalogItemId} onValueChange={(value) => {
                        const product = catalogProducts?.find((entry) => entry.id === Number(value));
                        const name = product ? productNames?.find((entry) => entry.id === product.productNameId)?.name || "Producto" : "";
                        patchAuthorizationItem(item.id, { catalogItemId: value, concept: name, unitPrice: product ? String(product.price / 100) : "" });
                      }}><SelectTrigger><SelectValue placeholder="Producto" /></SelectTrigger><SelectContent>{catalogProducts?.map((product) => <SelectItem key={product.id} value={String(product.id)}>{productNames?.find((name) => name.id === product.productNameId)?.name || "Producto"}</SelectItem>)}</SelectContent></Select>}
                      {item.itemType === "package" && <Select value={item.catalogItemId} onValueChange={(value) => {
                        const pkg = catalogPackages?.find((entry) => entry.id === Number(value));
                        patchAuthorizationItem(item.id, { catalogItemId: value, concept: pkg?.name || "", unitPrice: pkg ? String(pkg.price / 100) : "" });
                      }}><SelectTrigger><SelectValue placeholder="Paquete" /></SelectTrigger><SelectContent>{catalogPackages?.map((pkg) => <SelectItem key={pkg.id} value={String(pkg.id)}>{pkg.name}</SelectItem>)}</SelectContent></Select>}
                      {item.itemType === "service" && <Select value={item.qualityId} onValueChange={(value) => {
                        const match = catalogServices?.find((entry) => entry.serviceNameId === Number(item.serviceNameId) && entry.qualityId === Number(value) && entry.deviceTypeId === order.deviceTypeId);
                        patchAuthorizationItem(item.id, { qualityId: value, unitPrice: match ? String(match.price / 100) : item.unitPrice });
                      }}><SelectTrigger><SelectValue placeholder="Calidad" /></SelectTrigger><SelectContent>{qualities?.map((quality) => <SelectItem key={quality.id} value={String(quality.id)}>{quality.name}</SelectItem>)}</SelectContent></Select>}
                    </div>
                    <div className="grid grid-cols-[80px_1fr_120px] gap-2">
                      <Input type="number" min="1" value={item.quantity} onChange={(e) => patchAuthorizationItem(item.id, { quantity: e.target.value })} placeholder="Cant." />
                      <Input value={item.concept} onChange={(e) => patchAuthorizationItem(item.id, { concept: e.target.value })} placeholder="Descripción" />
                      <Input type="number" min="0" value={item.unitPrice} onChange={(e) => patchAuthorizationItem(item.id, { unitPrice: e.target.value })} placeholder="Precio" />
                    </div>
                  </div>
                );
              })}</>}
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowAuthorizeDialog(false)}>Cancelar</Button>
                <Button onClick={() => {
                  const days = Number(authorizationBusinessDays);
                  const items = authorizationItems.filter((item) => item.concept && item.unitPrice).map((item) => ({ itemType: item.itemType, catalogItemId: item.catalogItemId ? Number(item.catalogItemId) : undefined, concept: item.concept, quantity: Number(item.quantity) || 1, unitPrice: Math.round(Number(item.unitPrice) * 100) }));
                  if (diagnosticDialogMode === "quote") {
                    if (!items.some((item) => item.itemType === "service" || item.itemType === "package")) { toast.error("Agrega al menos un Servicio o Paquete"); return; }
                    createDiagnosticQuoteMutation.mutate({ orderId, items });
                    return;
                  }
                  if (!Number.isInteger(days) || days <= 0) { toast.error("Indica los días hábiles de entrega"); return; }
                  if (diagnosticDialogMode === "authorize-linked") {
                    if (!linkedQuote) { toast.error("No se encontró la cotización vinculada"); return; }
                    authorizeLinkedQuoteMutation.mutate({ quoteId: linkedQuote.id, businessDays: days });
                    return;
                  }
                  if (!items.some((item) => item.itemType === "service" || item.itemType === "package")) { toast.error("Agrega al menos un Servicio o Paquete"); return; }
                  authorizeDiagnosticMutation.mutate({ orderId, businessDays: days, items });
                }} disabled={createDiagnosticQuoteMutation.isPending || authorizeLinkedQuoteMutation.isPending || authorizeDiagnosticMutation.isPending}>{diagnosticDialogMode === "quote" ? "Guardar cotización" : diagnosticDialogMode === "authorize-linked" ? "Autorizar con cotización" : "Autorizar y guardar"}</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showBusinessDaysDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowBusinessDaysDialog(false)}>
          <div className="bg-white rounded-lg p-6 max-w-sm w-full" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-semibold">Actualizar plazo de entrega</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-4">El plazo aplica a toda la orden. La fecha estimada se recalculará automáticamente.</p>
            <Label>Días hábiles *</Label>
            <Input type="number" min="1" step="1" className="mt-1" value={businessDaysInput} onChange={(event) => setBusinessDaysInput(event.target.value)} />
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setShowBusinessDaysDialog(false)}>Cancelar</Button>
              <Button onClick={() => {
                const days = Number(businessDaysInput);
                if (!Number.isInteger(days) || days <= 0) { toast.error("Indica un número entero de días hábiles"); return; }
                updateBusinessDaysMutation.mutate({ id: orderId, businessDays: days });
              }} disabled={updateBusinessDaysMutation.isPending}>Guardar plazo</Button>
            </div>
          </div>
        </div>
      )}

      {/* Info Cards - Reducidas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-semibold">Equipo</CardTitle></CardHeader>
          <CardContent className="text-xs space-y-0.5">
            {order.deviceModel && <p><span className="text-muted-foreground">Modelo:</span> {order.deviceModel}</p>}
            {order.deviceColor && <p><span className="text-muted-foreground">Color:</span> {order.deviceColor}</p>}
            {order.deviceSerial && <p><span className="text-muted-foreground">Serie:</span> {order.deviceSerial}</p>}
            {order.devicePasscode && <p><span className="text-muted-foreground">Contraseña:</span> <strong>{order.devicePasscode}</strong></p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 flex-row items-center justify-between">
            <CardTitle className="text-xs font-semibold">Falla reportada</CardTitle>
            {!editingFault && <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => { setEditingFault(true); setFaultText(order.faultDescription); }}><Pencil className="h-2.5 w-2.5" /></Button>}
          </CardHeader>
          <CardContent className="text-xs">
            {editingFault ? (
              <div className="space-y-1">
                <Textarea value={faultText} onChange={(e) => setFaultText(e.target.value)} rows={2} className="text-xs" />
                <div className="flex gap-1">
                  <Button size="sm" className="h-6 text-xs" onClick={() => updateFaultMutation.mutate({ id: orderId, faultDescription: faultText })}>Guardar</Button>
                  <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setEditingFault(false)}>Cancelar</Button>
                </div>
              </div>
            ) : (
              <p>{order.faultDescription}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-primary">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Total</p>
            <p className="text-xl font-bold">${((order.totalAmount ?? 0) / 100).toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Pagado</p>
            <p className="text-xl font-bold text-green-600">${((order.totalPaid ?? 0) / 100).toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase">Saldo</p>
            <p className="text-xl font-bold text-red-600">${((order.balance ?? 0) / 100).toFixed(2)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Payments */}
      <Card>
        <CardHeader className="flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-semibold">Pagos</CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowAddPayment(true)}>
            <Plus className="h-3 w-3 mr-1" /> Agregar pago
          </Button>
        </CardHeader>
        <CardContent>
          {order.payments && order.payments.length > 0 ? (
            <div className="space-y-2">
              {order.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm p-2 bg-muted/30 rounded">
                  <div>
                    <p className="font-medium">${(p.amount / 100).toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">{banks?.find(b => b.id === p.bankId)?.name || "Banco"} • {new Date(p.date).toLocaleDateString()}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setDeletePaymentId(p.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">No hay pagos registrados.</p>
          )}

          {showAddPayment && (
            <div className="mt-3 border rounded-md p-3 bg-muted/20 space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <Label className="text-xs font-medium">Monto a pagar</Label>
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => {
                    const pending = (order.balance ?? 0) / 100;
                    setPaymentForm({ ...paymentForm, amount: pending.toFixed(2) });
                  }}>
                    💡 Sugerir: ${((order.balance ?? 0) / 100).toFixed(2)}
                  </Button>
                </div>
                <Input type="number" placeholder="Monto" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} step="0.01" />
                {paymentForm.amount && Number(paymentForm.amount) > (order.balance ?? 0) / 100 && (
                  <p className="text-xs text-red-600 font-medium">⚠️ El monto excede el saldo pendiente de ${((order.balance ?? 0) / 100).toFixed(2)}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Select value={paymentForm.bankId} onValueChange={(v) => setPaymentForm({ ...paymentForm, bankId: v })}>
                  <SelectTrigger><SelectValue placeholder="Banco" /></SelectTrigger>
                  <SelectContent>
                    {banks?.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input type="date" value={paymentForm.date} onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => {
                  if (!paymentForm.amount || !paymentForm.bankId || !orderServiceCategoryId || !defaultPaymentTypeId) return;
                  const amount = Number(paymentForm.amount);
                  const pending = (order.balance ?? 0) / 100;
                  if (amount > pending) { toast.error(`El monto no puede exceder $${pending.toFixed(2)}`); return; }
                  addPaymentMutation.mutate({
                    orderId,
                    amount: Math.round(amount * 100),
                    bankId: Number(paymentForm.bankId),
                    date: paymentForm.date,
                    folio: order.folio,
                    incomeCategoryId: orderServiceCategoryId,
                    paymentTypeId: defaultPaymentTypeId,
                  });
                }} disabled={!paymentForm.amount || !paymentForm.bankId || Number(paymentForm.amount) > (order.balance ?? 0) / 100}>
                  Guardar pago
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowAddPayment(false)}>Cancelar</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Items */}
      <Card>
        <CardHeader className="flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-semibold">Partidas del servicio</CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowAddItem(true)} disabled={!order.isAuthorized || isDiagnosticOrder}>
            <Plus className="h-3 w-3 mr-1" /> Agregar
          </Button>
        </CardHeader>
        <CardContent>
          {order.items && order.items.length > 0 ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 font-medium text-muted-foreground">Concepto</th>
                  <th className="text-center py-2 font-medium text-muted-foreground">Cant.</th>
                  <th className="text-right py-2 font-medium text-muted-foreground">P. Unit.</th>
                  <th className="text-right py-2 font-medium text-muted-foreground">Subtotal</th>
                  <th className="w-8"></th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    {editingItemId === item.id ? (
                      <>
                        <td className="py-1"><Input value={editItemForm.concept} onChange={e => setEditItemForm({...editItemForm, concept: e.target.value})} className="h-7 text-xs" /></td>
                        <td className="py-1"><Input type="number" value={editItemForm.quantity} onChange={e => setEditItemForm({...editItemForm, quantity: e.target.value})} className="h-7 text-xs w-14 mx-auto" /></td>
                        <td className="py-1"><Input type="number" value={editItemForm.unitPrice} onChange={e => setEditItemForm({...editItemForm, unitPrice: e.target.value})} className="h-7 text-xs w-20 ml-auto" /></td>
                        <td className="py-1 text-right">
                          <div className="flex items-center gap-1 justify-end">
                            <Checkbox id={`update-cat-${item.id}`} checked={updateCatalogPrice} onCheckedChange={(v) => setUpdateCatalogPrice(!!v)} />
                            <label htmlFor={`update-cat-${item.id}`} className="text-[10px] text-muted-foreground">Act. catálogo</label>
                          </div>
                        </td>
                        <td className="py-1">
                          <div className="flex gap-0.5">
                            <Button variant="ghost" size="icon" className="h-6 w-6 text-green-600" onClick={() => {
                              const newPrice = Math.round(Number(editItemForm.unitPrice) * 100);
                              updateItemMutation.mutate({ id: item.id, concept: editItemForm.concept, quantity: Number(editItemForm.quantity), unitPrice: newPrice });
                              setUpdateCatalogPrice(false);
                            }}><Check className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditingItemId(null)}><X className="h-3 w-3" /></Button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-2">{item.concept}</td>
                        <td className="py-2 text-center">{item.quantity}</td>
                        <td className="py-2 text-right">${(item.unitPrice / 100).toFixed(2)}</td>
                        <td className="py-2 text-right font-medium">${((item.quantity * item.unitPrice) / 100).toFixed(2)}</td>
                        <td className="py-2">
                          <div className="flex gap-0.5">
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setEditingItemId(item.id); setEditItemForm({ concept: item.concept, quantity: String(item.quantity), unitPrice: (item.unitPrice / 100).toFixed(2) }); setUpdateCatalogPrice(false); }}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setDeleteItemId(item.id)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">No hay partidas. Agrega los servicios a realizar.</p>
          )}

          {showAddItem && (
            <div className="mt-3 border rounded-md p-3 bg-muted/20 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <Select value={itemForm.itemType} onValueChange={(v: "service" | "product" | "package") => {
                  const updated = { ...itemForm, itemType: v as any, serviceNameId: "", catalogItemId: "", concept: "", unitPrice: "" };
                  setItemForm(updated);
                }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="service">Servicio</SelectItem>
                    <SelectItem value="product" disabled={!hasWorkItem}>Producto</SelectItem>
                    {(order?.deviceTypeName?.toLowerCase().includes("macbook") || order?.deviceTypeName?.toLowerCase().includes("imac")) && (
                      <SelectItem value="package">Paquete</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {itemForm.itemType === "service" ? (
                  <Select value={itemForm.serviceNameId} onValueChange={(v) => {
                    const svc = serviceNames?.find(s => s.id === Number(v));
                    const match = catalogServices?.find(c => c.serviceNameId === Number(v) && c.qualityId === Number(itemForm.qualityId) && c.deviceTypeId === order?.deviceTypeId);
                    setItemForm({ ...itemForm, serviceNameId: v, concept: svc?.name || "", unitPrice: match ? (match.price / 100).toString() : itemForm.unitPrice });
                  }}>
                    <SelectTrigger><SelectValue placeholder="Servicio" /></SelectTrigger>
                    <SelectContent>
                      {serviceNames?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : itemForm.itemType === "product" ? (
                  <Popover open={productSearchOpen} onOpenChange={setProductSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="w-full justify-start text-left font-normal h-9 text-xs">
                        {itemForm.catalogItemId
                          ? (() => { const p = catalogProducts?.find(p => p.id === Number(itemForm.catalogItemId)); return p ? (productNames?.find(n => n.id === p.productNameId)?.name || "Producto") : "Producto"; })()
                          : "🔍 Buscar producto..."}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Buscar producto..." />
                        <CommandList>
                          <CommandEmpty>No se encontraron productos</CommandEmpty>
                          <CommandGroup>
                            {catalogProducts?.map(p => {
                              const name = productNames?.find(n => n.id === p.productNameId)?.name || "";
                              return (
                                <CommandItem key={p.id} value={name} onSelect={() => {
                                  setItemForm({ ...itemForm, catalogItemId: String(p.id), concept: name, unitPrice: (p.price / 100).toString() });
                                  setProductSearchOpen(false);
                                }}>
                                  <span className="flex-1">{name}</span>
                                  <span className="text-xs text-muted-foreground ml-2">${(p.price / 100).toFixed(2)}</span>
                                </CommandItem>
                              );
                            })}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                ) : itemForm.itemType === "package" ? (
                  <Popover open={packageSearchOpen} onOpenChange={setPackageSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="w-full justify-start text-left font-normal h-9 text-xs">
                        {itemForm.catalogItemId
                          ? catalogPackages?.find(p => p.id === Number(itemForm.catalogItemId))?.name || "Paquete"
                          : "🔍 Buscar paquete..."}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-72 p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Buscar paquete..." />
                        <CommandList>
                          <CommandEmpty>No se encontraron paquetes</CommandEmpty>
                          <CommandGroup>
                            {catalogPackages?.map((pkg: any) => (
                              <CommandItem key={pkg.id} value={pkg.name} onSelect={() => {
                                setItemForm({ ...itemForm, catalogItemId: String(pkg.id), concept: pkg.name, unitPrice: (pkg.price / 100).toString() });
                                setPackageSearchOpen(false);
                              }}>
                                <span className="flex-1">{pkg.name}</span>
                                <span className="text-xs text-muted-foreground ml-2">${(pkg.price / 100).toFixed(2)}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                ) : null}
                {itemForm.itemType === "service" && (
                  <Select value={itemForm.qualityId} onValueChange={(v) => {
                    const match = catalogServices?.find(c => c.serviceNameId === Number(itemForm.serviceNameId) && c.qualityId === Number(v) && c.deviceTypeId === order?.deviceTypeId);
                    setItemForm({ ...itemForm, qualityId: v, unitPrice: match ? (match.price / 100).toString() : itemForm.unitPrice });
                  }}>
                    <SelectTrigger><SelectValue placeholder="Calidad" /></SelectTrigger>
                    <SelectContent>
                      {qualities?.map(q => <SelectItem key={q.id} value={String(q.id)}>{q.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                <Input type="number" placeholder="Cant." value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })} className="w-16" />
                <Input placeholder="Descripción" value={itemForm.concept} onChange={(e) => setItemForm({ ...itemForm, concept: e.target.value })} className="col-span-2" />
                <Input type="number" placeholder="Precio" value={itemForm.unitPrice} onChange={(e) => setItemForm({ ...itemForm, unitPrice: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => {
                  if (!itemForm.concept || !itemForm.unitPrice) { toast.error("Completa concepto y precio"); return; }
                  addItemMutation.mutate({
                    orderId,
                    concept: itemForm.concept,
                    quantity: Number(itemForm.quantity) || 1,
                    unitPrice: Math.round(Number(itemForm.unitPrice) * 100),
                    itemType: itemForm.itemType,
                    catalogItemId: itemForm.catalogItemId ? Number(itemForm.catalogItemId) : undefined,
                  });
                }}>Agregar partida</Button>
                <Button variant="ghost" size="sm" onClick={() => setShowAddItem(false)}>Cancelar</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmations */}
      <AlertDialog open={deleteItemId !== null} onOpenChange={() => setDeleteItemId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Eliminar partida</AlertDialogTitle>
            <AlertDialogDescription>¿Estás seguro de eliminar esta partida?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteItemId && deleteItemMutation.mutate({ id: deleteItemId })} className="bg-destructive text-destructive-foreground">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deletePaymentId !== null} onOpenChange={() => setDeletePaymentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Eliminar pago</AlertDialogTitle>
            <AlertDialogDescription>¿Estás seguro de eliminar este pago?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletePaymentId && deletePaymentMutation.mutate({ id: deletePaymentId })} className="bg-destructive text-destructive-foreground">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Evidencia fotográfica */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <span>📷</span> Evidencia fotográfica
          </CardTitle>
        </CardHeader>
        <CardContent>
          <PhotosSection orderId={orderId} />
        </CardContent>
      </Card>

      {/* Bitácora / Tickets */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4" /> Bitácora</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Textarea value={ticketMessage} onChange={(e) => setTicketMessage(e.target.value)} placeholder="Agregar comentario..." rows={2} />
            <Button onClick={() => { if (!ticketMessage.trim()) return; addTicketMutation.mutate({ orderId, message: ticketMessage }); }} disabled={addTicketMutation.isPending} className="h-fit">
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {tickets?.map((t) => (
              <div key={t.id} className="p-3 bg-muted/50 rounded text-sm">
                <p className="font-medium">{t.createdByName}</p>
                <p className="text-muted-foreground text-xs">{new Date(t.createdAt).toLocaleString()}</p>
                <p className="mt-1">{t.message}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function PhotosSection({ orderId }: { orderId: number }) {
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const { data: photos, isLoading } = trpc.orderPhotos.list.useQuery({ orderId });
  const utils = trpc.useUtils();
  const addPhotoMutation = trpc.orderPhotos.add.useMutation({
    onSuccess: () => { utils.orderPhotos.list.invalidate({ orderId }); toast.success("Foto agregada"); },
  });
  const deletePhotoMutation = trpc.orderPhotos.delete.useMutation({
    onSuccess: () => { utils.orderPhotos.list.invalidate({ orderId }); toast.success("Foto eliminada"); },
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(",")[1];
      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: base64, filename: file.name, contentType: file.type }),
        });
        const { key, url } = await res.json();
        addPhotoMutation.mutate({ orderId, url, fileKey: key });
      } catch (err) {
        toast.error("Error al subir la foto");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <>
      <div className="space-y-3">
        <div className="flex gap-2 flex-wrap">
          {isLoading && <Skeleton className="h-20 w-20" />}
          {photos?.map(p => (
            <div key={p.id} className="relative group">
              <img src={p.url} alt={p.caption || "Evidencia"} className="h-20 w-20 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setSelectedPhoto(p.url)} />
              <button onClick={() => deletePhotoMutation.mutate({ id: p.id })} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">×</button>
            </div>
          ))}
        </div>
        <label className="inline-flex items-center gap-1 text-sm text-primary cursor-pointer hover:underline">
          <Plus className="h-3.5 w-3.5" /> Agregar foto
          <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
        </label>
      </div>
      {selectedPhoto && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedPhoto(null)}>
          <div className="bg-white rounded-lg max-w-2xl max-h-[80vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-lg font-semibold">Foto</h2>
              <button onClick={() => setSelectedPhoto(null)} className="text-gray-500 hover:text-gray-700 text-2xl leading-none">×</button>
            </div>
            <img src={selectedPhoto} alt="Foto ampliada" className="w-full h-auto" />
          </div>
        </div>
      )}
    </>
  );
}
