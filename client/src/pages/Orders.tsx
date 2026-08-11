import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, FileText, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { localDateRange, localDateStr, localMonthRange } from "@/lib/utils";

const CONTACT_METHODS = ["WhatsApp", "Llamada", "Correo electrónico", "SMS", "Otro"] as const;

export default function Orders() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [diagnosticFilter, setDiagnosticFilter] = useState<string>("all");
  const [showCreate, setShowCreate] = useState(false);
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
    isWarranty: false,
    ...dateRange,
  });
  const { data: statuses } = trpc.serviceCatalogs.orderStatuses.list.useQuery();

  // Obtener ID de estatus Entregado
  const entregadoId = statuses?.find(s => s.name.toLowerCase().includes("entregado"))?.id;
  let filteredOrders = data?.orders || [];

  // Los únicos pendientes propios de una orden son diagnósticos sin autorizar.
  if (diagnosticFilter === "pending-diagnostic") {
    filteredOrders = filteredOrders.filter((o: any) => o.hasPendingDiagnostic && o.statusId !== entregadoId);
  }

  // Técnico solo ve órdenes activas (no entregadas)
  if (user?.role === "tecnico" && entregadoId) {
    filteredOrders = filteredOrders.filter((o: any) => o.statusId !== entregadoId);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Órdenes de Servicio</h1>
          <p className="text-muted-foreground mt-1">Gestiona las órdenes del taller.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} size="sm">
          <Plus className="h-4 w-4 mr-1" /> Nueva orden
        </Button>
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
        <Select value={diagnosticFilter} onValueChange={setDiagnosticFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue placeholder="Diagnósticos" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pending-diagnostic">Diagnósticos pendientes</SelectItem>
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
              {filteredOrders?.map((order) => (
                <div key={order.id} className="px-4 py-2 hover:bg-muted/30 transition-colors cursor-pointer flex items-center justify-between gap-2" onClick={() => setLocation(`/orders/${order.id}`)}>
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-semibold text-xs whitespace-nowrap">{order.folio}</span>
                    <Badge style={{ backgroundColor: order.statusColor || "#6b7280", color: "#fff" }} className="text-[9px] px-1 py-0 shrink-0">{order.statusName}</Badge>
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
                  {search || statusFilter !== "all" || diagnosticFilter !== "all" || dateFilter !== "recent" ? "No se encontraron órdenes" : "No hay órdenes registradas"}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {showCreate && <CreateOrderDialog open={showCreate} onClose={() => setShowCreate(false)} />}
    </div>
  );
}

type ItemRow = { id: string; itemType: "service" | "product" | "diagnostic" | "package"; serviceNameId: string; catalogItemId: string; concept: string; quantity: string; unitPrice: string; qualityId: string; updateCatalog: boolean };

export function CreateOrderDialog({ open, onClose, mode = "order" }: { open: boolean; onClose: () => void; mode?: "order" | "quote" }) {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const isQuote = mode === "quote";

  // Client
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [selectedClientData, setSelectedClientData] = useState<{ id: number; name: string; phone?: string | null } | null>(null);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClient, setNewClient] = useState({ name: "", phone: "", contactMethod: "", email: "", referralSource: "" });
  const { data: referralSources } = trpc.referralSources.list.useQuery();

  // Device
  const [deviceTypeId, setDeviceTypeId] = useState("");
  const [customDeviceType, setCustomDeviceType] = useState("");
  const [modelId, setModelId] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [serial, setSerial] = useState("");
  const [color, setColor] = useState("");
  const [passcode, setPasscode] = useState("");
  const [physicalCondition, setPhysicalCondition] = useState("");

  // Order
  const [faultDescription, setFaultDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [businessDays, setBusinessDays] = useState("");

  // Items (partidas) - starts with one empty row
  const [items, setItems] = useState<ItemRow[]>([
    { id: "1", itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2", updateCatalog: false }
  ]);

  // Photos
  const [photos, setPhotos] = useState<{ id: string; url: string; fileKey: string }[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const { data: clientResults } = trpc.clients.list.useQuery({ search: clientSearch || undefined }, { enabled: clientSearch.length >= 2 });
  const { data: deviceTypes } = trpc.serviceCatalogs.deviceTypes.list.useQuery();
  const { data: statuses } = trpc.serviceCatalogs.orderStatuses.list.useQuery();
  const { data: models } = trpc.serviceCatalogs.deviceModels.byType.useQuery(
    { deviceTypeId: Number(deviceTypeId) },
    { enabled: !!deviceTypeId && deviceTypeId !== "other" }
  );
  const { data: catalogServices } = trpc.serviceCatalogs.services.list.useQuery();
  const { data: serviceNames } = trpc.serviceCatalogs.serviceNames.list.useQuery();
  const { data: qualities } = trpc.serviceCatalogs.qualities.list.useQuery();
  const { data: catalogProducts } = trpc.serviceCatalogs.products.list.useQuery();
  const { data: productNames } = trpc.serviceCatalogs.productNames.list.useQuery();
  const { data: catalogDiagnostics } = trpc.serviceCatalogs.diagnostics.list.useQuery();
  const { data: catalogPackages } = trpc.serviceCatalogs.packages.list.useQuery();

  const createClientMutation = trpc.clients.create.useMutation({
    onSuccess: (data) => { setSelectedClientId(data.id); setSelectedClientData({ id: data.id, name: newClient.name, phone: newClient.phone || null }); setShowNewClient(false); utils.clients.list.invalidate(); toast.success("Cliente creado"); },
  });
  const createDeviceMutation = trpc.devices.create.useMutation();
  const createOrderMutation = trpc.orders.create.useMutation({
    onError: (error) => toast.error(error.message || "Error al crear orden"),
  });
  const createQuoteMutation = trpc.quotes.create.useMutation({
    onError: (error) => toast.error(error.message || "Error al crear cotización"),
  });
  const addItemMutation = trpc.orders.addItem.useMutation();
  const updateCatalogPriceMutation = trpc.orders.updateCatalogPrice.useMutation();
  const addPhotoMutation = trpc.orderPhotos.add.useMutation();

  const selectedClient = selectedClientData;
  const isOtherType = deviceTypeId === "other";
  const isOtherModel = modelId === "other";
  const validOrderItems = items.filter((item) => {
    if (item.itemType === "service") return !!item.serviceNameId && !!item.unitPrice;
    if (item.itemType === "product" || item.itemType === "package") return !!item.catalogItemId && !!item.unitPrice;
    return item.itemType === "diagnostic" && !!item.unitPrice;
  });
  const hasDiagnostic = validOrderItems.some((item) => item.itemType === "diagnostic");
  const hasWorkItem = validOrderItems.some((item) => item.itemType === "service" || item.itemType === "package");
  const hasProduct = validOrderItems.some((item) => item.itemType === "product");

  const handleItemChange = (id: string, field: keyof ItemRow, value: string) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, [field]: value };
      // Auto-fill price from catalog when service+quality are selected
      if (updated.itemType === "service" && (field === "serviceNameId" || field === "qualityId")) {
        const svcName = serviceNames?.find(n => n.id === Number(updated.serviceNameId));
        if (svcName) updated.concept = svcName.name;
        // Find matching catalog entry for this service+quality+device type+model
        if (updated.serviceNameId && updated.qualityId && deviceTypeId && deviceTypeId !== "other") {
          const match = catalogServices?.find(c =>
            c.serviceNameId === Number(updated.serviceNameId) &&
            c.qualityId === Number(updated.qualityId) &&
            c.deviceTypeId === Number(deviceTypeId) &&
            (modelId && modelId !== "other" ? c.deviceModelId === Number(modelId) : true)
          );
          if (match) updated.unitPrice = (match.price / 100).toString();
        }
      }
      if (updated.itemType === "product" && field === "catalogItemId" && value) {
        const found = catalogProducts?.find(c => c.id === Number(value));
        if (found) {
          const prodName = productNames?.find(n => n.id === found.productNameId); updated.concept = prodName?.name || "";
          updated.unitPrice = (found.price / 100).toString();
        }
      }
      if (field === "itemType") {
        updated.serviceNameId = "";
        updated.catalogItemId = "";
        updated.concept = "";
        updated.unitPrice = "";
        updated.qualityId = field === "itemType" && value === "service" ? "2" : "";
        // Auto-fill diagnostic price
        if (value === "diagnostic" && deviceTypeId && deviceTypeId !== "other") {
          updated.concept = "Diagnóstico";
          const diag = catalogDiagnostics?.find(d => d.deviceTypeId === Number(deviceTypeId));
          if (diag) updated.unitPrice = (diag.price / 100).toString();
        }
      }
      return updated;
    }));
  };

  const addItem = () => {
    setItems(prev => [...prev, { id: String(Date.now()), itemType: "service", serviceNameId: "", catalogItemId: "", concept: "", quantity: "1", unitPrice: "", qualityId: "2", updateCatalog: false }]);
  };

  const removeItem = (id: string) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = (reader.result as string).split(",")[1];
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: base64, filename: file.name, contentType: file.type }),
        });
        const { key, url } = await res.json();
        setPhotos(prev => [...prev, { id: String(Date.now()), url, fileKey: key }]);
        toast.success("Foto cargada");
      } catch (err) {
        toast.error("Error al subir la foto");
      } finally {
        setUploadingPhoto(false);
        e.target.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = (id: string) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
  };

  const handleSubmit = async () => {
    // Validar campos obligatorios
    if (!selectedClientId) { toast.error("Selecciona un cliente"); return; }
    if (!deviceTypeId) { toast.error("Selecciona el tipo de equipo"); return; }
    if (!isOtherType && !modelId) { toast.error("Selecciona el modelo"); return; }
    if (isOtherType && !customDeviceType) { toast.error("Ingresa el tipo de equipo"); return; }
    if (isOtherModel && !customModel) { toast.error("Ingresa el modelo"); return; }
    if (!faultDescription) { toast.error("Describe la falla reportada"); return; }
    if (validOrderItems.length === 0) { toast.error("Agrega al menos una partida válida con precio"); return; }
    if (hasDiagnostic && validOrderItems.length > 1) { toast.error("El diagnóstico debe ser la única partida al crear la orden"); return; }
    if (!hasDiagnostic && !hasWorkItem) { toast.error("Agrega al menos un Servicio o Paquete"); return; }
    if (hasProduct && !hasWorkItem) { toast.error("Los productos requieren un Servicio o Paquete"); return; }
    if (!isQuote && !hasDiagnostic && (!Number.isInteger(Number(businessDays)) || Number(businessDays) <= 0)) { toast.error("Indica los días hábiles de entrega para toda la orden"); return; }

    const finalModel = isOtherModel ? customModel : (models?.find(m => m.id === Number(modelId))?.name || "");

    try {
      const deviceResult = await createDeviceMutation.mutateAsync({
        clientId: selectedClientId,
        deviceTypeId: isOtherType ? undefined : (deviceTypeId ? Number(deviceTypeId) : undefined),
        model: isOtherType ? customDeviceType + (finalModel ? ` - ${finalModel}` : "") : finalModel,
        serial: serial || undefined,
        color: color || undefined,
        passcode: passcode || undefined,
        physicalCondition: physicalCondition || undefined,
      });

      const normalizedItems = validOrderItems.map((item) => ({
        concept: item.concept,
        quantity: Number(item.quantity) || 1,
        unitPrice: Math.round(Number(item.unitPrice) * 100),
        itemType: item.itemType,
        catalogItemId: item.catalogItemId ? Number(item.catalogItemId) : undefined,
      }));

      if (isQuote) {
        const quoteResult = await createQuoteMutation.mutateAsync({
          clientId: selectedClientId,
          deviceId: deviceResult.id,
          faultDescription,
          notes: notes || undefined,
          items: normalizedItems,
        });
        await Promise.all([
          utils.quotes.list.invalidate(),
          utils.quotes.getById.invalidate({ id: quoteResult.id }),
        ]);
        onClose();
        toast.success(`Cotización ${quoteResult.folio} creada`);
        setLocation(`/quotes/${quoteResult.id}`);
        return;
      }

      const orderResult = await createOrderMutation.mutateAsync({
        clientId: selectedClientId,
        deviceId: deviceResult.id,
        faultDescription,
        notes: notes || undefined,
        orderKind: hasDiagnostic ? "diagnostic" : (validOrderItems.every((item) => item.itemType === "package" || item.itemType === "product") ? "package" : "service"),
        businessDays: hasDiagnostic ? undefined : Number(businessDays),
      });

      // Se conservan secuenciales: un producto requiere que el servicio o paquete ya exista.
      for (const item of validOrderItems) {
        await addItemMutation.mutateAsync({
          orderId: orderResult.id,
          ...normalizedItems[validOrderItems.indexOf(item)],
        });
        if (item.updateCatalog && item.itemType === "service" && item.serviceNameId && item.qualityId && deviceTypeId && deviceTypeId !== "other" && modelId && modelId !== "other") {
          try {
            await updateCatalogPriceMutation.mutateAsync({
              serviceNameId: Number(item.serviceNameId),
              deviceTypeId: Number(deviceTypeId),
              deviceModelId: Number(modelId),
              qualityId: Number(item.qualityId),
              price: Math.round(Number(item.unitPrice) * 100),
            });
          } catch { /* La actualización del catálogo es opcional. */ }
        }
      }

      for (const photo of photos) {
        try {
          await addPhotoMutation.mutateAsync({ orderId: orderResult.id, url: photo.url, fileKey: photo.fileKey });
        } catch { /* La evidencia es opcional. */ }
      }

      // Invalidar antes de navegar evita que OrderDetail consuma una respuesta parcial en caché.
      await Promise.all([
        utils.orders.list.invalidate(),
        utils.orders.getById.invalidate({ id: orderResult.id }),
      ]);
      onClose();
      toast.success(`Orden ${orderResult.folio} creada`);
      setLocation(`/orders/${orderResult.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No fue posible completar la orden");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[90vw] max-w-[900px] max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{isQuote ? "Nueva Cotización" : "Nueva Orden de Servicio"}</DialogTitle></DialogHeader>

        <div className="space-y-5">
          {/* Client */}
          <div className="space-y-2">
            <Label className="font-semibold">Cliente</Label>
            {selectedClientId && selectedClient ? (
              <div className="flex items-center justify-between p-2 bg-muted/50 rounded-md">
                <span className="text-sm font-medium">{selectedClient.name} {selectedClient.phone ? `• ${selectedClient.phone}` : ""}</span>
                <Button variant="ghost" size="sm" onClick={() => { setSelectedClientId(null); setSelectedClientData(null); }}>Cambiar</Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Input placeholder="Buscar cliente por nombre o teléfono..." value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} />
                {clientSearch.length >= 2 && clientResults && (
                  <div className="border rounded-md max-h-32 overflow-y-auto">
                    {clientResults.map((c) => (
                      <div key={c.id} className="p-2 hover:bg-muted/50 cursor-pointer text-sm" onClick={() => { setSelectedClientId(c.id); setSelectedClientData({ id: c.id, name: c.name || "", phone: c.phone }); setClientSearch(""); }}>
                        {c.name} {c.phone ? `• ${c.phone}` : ""}
                      </div>
                    ))}
                    {clientResults.length === 0 && <div className="p-2 text-sm text-muted-foreground">No encontrado</div>}
                  </div>
                )}
                <Button variant="outline" size="sm" onClick={() => setShowNewClient(true)} className="w-full">
                  <Plus className="h-3 w-3 mr-1" /> Crear cliente nuevo
                </Button>
                {showNewClient && (
                  <div className="border rounded-md p-3 space-y-2 bg-muted/20">
                    <Input placeholder="Nombre *" value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} />
                    <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Teléfono *" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} />
                    <Input placeholder="Email" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} />
                  </div>
                    <Select value={newClient.contactMethod} onValueChange={(v) => setNewClient({ ...newClient, contactMethod: v })}>
                      <SelectTrigger className="h-8"><SelectValue placeholder="Medio de contacto *" /></SelectTrigger>
                      <SelectContent>{CONTACT_METHODS.map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={newClient.referralSource} onValueChange={(v) => setNewClient({ ...newClient, referralSource: v })}>
                      <SelectTrigger className="h-8"><SelectValue placeholder="Cómo se enteró (opcional)" /></SelectTrigger>
                      <SelectContent>{referralSources?.map((s: any) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button size="sm" onClick={() => createClientMutation.mutate({ name: newClient.name, phone: newClient.phone, contactMethod: newClient.contactMethod as typeof CONTACT_METHODS[number], email: newClient.email || undefined, referralSource: newClient.referralSource || undefined })} disabled={!newClient.name || !newClient.phone || !newClient.contactMethod}>Guardar cliente</Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Device */}
          <div className="space-y-2">
            <Label className="font-semibold">Equipo</Label>
            <div className="grid grid-cols-2 gap-2">
              <Select value={deviceTypeId} onValueChange={(v) => { setDeviceTypeId(v); setModelId(""); setCustomModel(""); }}>
                <SelectTrigger><SelectValue placeholder="Tipo de equipo" /></SelectTrigger>
                <SelectContent>
                  {deviceTypes?.map((dt) => <SelectItem key={dt.id} value={String(dt.id)}>{dt.name}</SelectItem>)}
                  <SelectItem value="other">Otro...</SelectItem>
                </SelectContent>
              </Select>
              {isOtherType ? (
                <Input placeholder="Especifica el tipo" value={customDeviceType} onChange={(e) => setCustomDeviceType(e.target.value)} />
              ) : deviceTypeId ? (
                <Select value={modelId} onValueChange={setModelId}>
                  <SelectTrigger><SelectValue placeholder="Modelo" /></SelectTrigger>
                  <SelectContent>
                    {models?.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}
                    <SelectItem value="other">Otro...</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Input placeholder="Modelo" disabled className="opacity-50" />
              )}
            </div>
            {isOtherModel && !isOtherType && (
              <Input placeholder="Especifica el modelo" value={customModel} onChange={(e) => setCustomModel(e.target.value)} />
            )}
            <div className="grid grid-cols-3 gap-2">
              <Input placeholder="No. Serie" value={serial} onChange={(e) => setSerial(e.target.value)} />
              <Input placeholder="Color" value={color} onChange={(e) => setColor(e.target.value)} />
              <Input placeholder="Contraseña" value={passcode} onChange={(e) => setPasscode(e.target.value)} />
            </div>
            <Input placeholder="Estado físico (rayones, golpes...)" value={physicalCondition} onChange={(e) => setPhysicalCondition(e.target.value)} />
          </div>

          {/* Fault */}
          <div className="space-y-2">
            <Label className="font-semibold">Falla reportada *</Label>
            <Textarea placeholder="Describe la falla que reporta el cliente..." value={faultDescription} onChange={(e) => setFaultDescription(e.target.value)} rows={2} />
          </div>

          {/* Items (Partidas) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="font-semibold">Partidas del servicio</Label>
              <Button variant="outline" size="sm" onClick={addItem}><Plus className="h-3 w-3 mr-1" /> Agregar</Button>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={item.id} className="border rounded-md p-3 bg-muted/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Partida {idx + 1}</span>
                    {items.length > 1 && (
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removeItem(item.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Select value={item.itemType} onValueChange={(v) => handleItemChange(item.id, "itemType", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="service">Servicio</SelectItem>
                        <SelectItem value="product" disabled={!hasWorkItem}>Producto</SelectItem>
                        <SelectItem value="diagnostic" disabled={validOrderItems.length > 0 && !hasDiagnostic}>Diagnóstico</SelectItem>
                        {(deviceTypes?.find(t => t.id === Number(deviceTypeId))?.name?.toLowerCase().includes("macbook") ||
                          deviceTypes?.find(t => t.id === Number(deviceTypeId))?.name?.toLowerCase().includes("imac")) && (
                          <SelectItem value="package">Paquete</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    {item.itemType === "service" ? (
                      <Select value={item.serviceNameId} onValueChange={(v) => handleItemChange(item.id, "serviceNameId", v)}>
                        <SelectTrigger><SelectValue placeholder="Seleccionar servicio" /></SelectTrigger>
                        <SelectContent>
                          {serviceNames?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : item.itemType === "product" ? (
                      <ProductCombobox
                        value={item.catalogItemId}
                        catalogProducts={catalogProducts}
                        productNames={productNames}
                        onChange={(id, name, price) => {
                          handleItemChange(item.id, "catalogItemId", id);
                          handleItemChange(item.id, "concept", name);
                          handleItemChange(item.id, "unitPrice", price);
                        }}
                      />
                    ) : item.itemType === "diagnostic" ? (
                      <div className="col-span-2 text-sm text-muted-foreground flex items-center px-2">
                        Diagnóstico - precio según tipo de equipo
                      </div>
                    ) : null}
                    {item.itemType === "package" && (
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm" className="col-span-2 w-full justify-start text-left font-normal h-9 text-xs">
                            {item.catalogItemId
                              ? (catalogPackages as any[])?.find((p: any) => p.id === Number(item.catalogItemId))?.name || "Paquete"
                              : "🔍 Buscar paquete..."}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-72 p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar paquete..." />
                            <CommandList>
                              <CommandEmpty>No se encontraron paquetes</CommandEmpty>
                              <CommandGroup>
                                {(catalogPackages as any[])?.map((pkg: any) => (
                                  <CommandItem key={pkg.id} value={pkg.name} onSelect={() => {
                                    handleItemChange(item.id, "catalogItemId", String(pkg.id));
                                    handleItemChange(item.id, "concept", pkg.name);
                                    handleItemChange(item.id, "unitPrice", (pkg.price / 100).toString());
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
                    )}
                    {item.itemType === "service" && (
                      <Select value={item.qualityId} onValueChange={(v) => handleItemChange(item.id, "qualityId", v)}>
                        <SelectTrigger><SelectValue placeholder="Calidad" /></SelectTrigger>
                        <SelectContent>
                          {qualities?.map(q => <SelectItem key={q.id} value={String(q.id)}>{q.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  {/* Cantidad, Descripción, Precio */}
                  <div className="grid grid-cols-5 gap-2 items-end">
                    <Input type="number" placeholder="Cant." value={item.quantity} onChange={(e) => handleItemChange(item.id, "quantity", e.target.value)} className="w-16" />
                    <Input placeholder="Descripción (libre)" value={item.concept} onChange={(e) => handleItemChange(item.id, "concept", e.target.value)} className="col-span-2" />
                    <Input type="number" placeholder="Precio" value={item.unitPrice} onChange={(e) => handleItemChange(item.id, "unitPrice", e.target.value)} />
                    {item.itemType === "service" && item.serviceNameId && (
                      <div className="flex items-center gap-1">
                        <Checkbox id={`upd-cat-${item.id}`} checked={item.updateCatalog} onCheckedChange={(v) => setItems(prev => prev.map(i => i.id === item.id ? { ...i, updateCatalog: !!v } : i))} />
                        <label htmlFor={`upd-cat-${item.id}`} className="text-[10px] text-muted-foreground whitespace-nowrap">Act. catálogo</label>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {!isQuote && !hasDiagnostic && (
            <div className="space-y-2 rounded-md border border-primary/20 bg-primary/5 p-3">
              <Label className="font-semibold">Días hábiles de entrega *</Label>
              <p className="text-xs text-muted-foreground">El plazo corresponde a toda la orden y no a cada partida. No se cuentan sábados ni domingos.</p>
              <Input type="number" min="1" step="1" className="max-w-40" value={businessDays} onChange={(e) => setBusinessDays(e.target.value)} placeholder="Ej. 3" />
            </div>
          )}
          {hasDiagnostic && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">{isQuote ? "La cotización de diagnóstico no requiere plazo. Si se convierte en orden, quedará pendiente de autorización para definir el trabajo resultante." : "El diagnóstico queda pendiente de autorización. Al autorizarlo podrás capturar el plazo global y los servicios o paquetes resultantes."}</div>
          )}

          {/* Evidence Photos */}
          {!isQuote && <div className="space-y-2">
            <Label className="font-semibold">📷 Evidencia fotográfica (opcional)</Label>
            <div className="flex gap-2 flex-wrap">
              {photos.map(p => (
                <div key={p.id} className="relative group">
                  <img src={p.url} alt="Evidencia" className="h-20 w-20 object-cover rounded border cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setSelectedPhoto(p.url)} />
                  <button onClick={() => removePhoto(p.id)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">×</button>
                </div>
              ))}
            </div>
            <label className="inline-flex items-center gap-1 text-sm text-primary cursor-pointer hover:underline">
              <Plus className="h-3.5 w-3.5" /> Agregar foto
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleUploadPhoto} disabled={uploadingPhoto} />
            </label>
          </div>}

          {/* Notes */}
          <div className="space-y-2">
            <Label className="font-semibold">Notas internas</Label>
            <Input placeholder="Observaciones adicionales (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!selectedClientId || !deviceTypeId || !faultDescription || createOrderMutation.isPending || createQuoteMutation.isPending}>{isQuote ? "Crear cotización" : "Crear Orden"}</Button>
        </DialogFooter>
      </DialogContent>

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
    </Dialog>
  );
}

function ProductCombobox({ value, catalogProducts, productNames, onChange }: {
  value: string;
  catalogProducts: any[] | undefined;
  productNames: any[] | undefined;
  onChange: (id: string, name: string, price: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedName = value
    ? (() => { const p = catalogProducts?.find((p: any) => p.id === Number(value)); return p ? (productNames?.find((n: any) => n.id === p.productNameId)?.name || "Producto") : ""; })()
    : "";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="w-full justify-start text-left font-normal h-9 text-xs">
          {selectedName || "🔍 Buscar producto..."}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar producto..." />
          <CommandList>
            <CommandEmpty>No se encontraron productos</CommandEmpty>
            <CommandGroup>
              {catalogProducts?.map((p: any) => {
                const name = productNames?.find((n: any) => n.id === p.productNameId)?.name || "";
                return (
                  <CommandItem key={p.id} value={name} onSelect={() => {
                    onChange(String(p.id), name, (p.price / 100).toString());
                    setOpen(false);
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
  );
}
