import { trpc } from "@/lib/trpc";
import { generateSalePdf } from "@/lib/generateSalePdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, ShoppingCart, DollarSign, Search, UserPlus, Printer, AlertCircle, Pencil } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";

type SaleItem = { id: string; stockProductId: string; concept: string; quantity: string; unitPrice: string; search: string };
const CONTACT_METHODS = ["WhatsApp", "Llamada", "Correo electrónico", "SMS", "Otro"] as const;

export default function Sales() {
  const { data: sales, isLoading } = trpc.sales.list.useQuery();
  const { data: stockProducts } = trpc.stock.products.list.useQuery();
  const { data: banks } = trpc.catalogs.banks.list.useQuery();
  const [showNew, setShowNew] = useState(false);
  const [showPayment, setShowPayment] = useState<number | null>(null);
  const [paymentForm, setPaymentForm] = useState({ amount: "", bankId: "", date: localDateStr() });
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [editSale, setEditSale] = useState<any | null>(null);
  const [editItems, setEditItems] = useState<SaleItem[]>([]);
  const [editClientId, setEditClientId] = useState<number | null>(null);
  const [editClientData, setEditClientData] = useState<{ id: number; name: string; phone: string | null } | null>(null);
  const [editClientSearch, setEditClientSearch] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  // Client search
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [selectedClientData, setSelectedClientData] = useState<{ id: number; name: string; phone: string | null } | null>(null);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClient, setNewClient] = useState({ name: "", phone: "", contactMethod: "", email: "", referralSource: "" });
  const { data: referralSources } = trpc.referralSources.list.useQuery();

  const { data: clientResults } = trpc.clients.list.useQuery({ search: clientSearch }, { enabled: clientSearch.length >= 2 });

  const createClientMutation = trpc.clients.create.useMutation({
    onSuccess: (data) => {
      setSelectedClientId(data.id);
      setSelectedClientData({ id: data.id, name: newClient.name, phone: newClient.phone || null });
      setShowNewClient(false);
      setNewClient({ name: "", phone: "", contactMethod: "", email: "", referralSource: "" });
      toast.success("Cliente creado");
    },
  });

  // New sale state
  const [items, setItems] = useState<SaleItem[]>([{ id: "1", stockProductId: "", concept: "", quantity: "1", unitPrice: "", search: "" }]);

  const createMutation = trpc.sales.create.useMutation({
    onSuccess: (data) => {
      utils.sales.list.invalidate();
      setShowNew(false);
      setItems([{ id: "1", stockProductId: "", concept: "", quantity: "1", unitPrice: "", search: "" }]);
      setSelectedClientId(null);
      setSelectedClientData(null);
      setClientSearch("");
      toast.success(`Venta ${data.folio} creada`);
      setShowPayment(data.id);
      setPaymentForm({ amount: (data.total / 100).toFixed(2), bankId: "", date: localDateStr() });
    },
  });

  const addPaymentMutation = trpc.sales.addPayment.useMutation({
    onSuccess: () => { utils.sales.list.invalidate(); setShowPayment(null); toast.success("Pago registrado"); },
  });

  const updateMutation = trpc.sales.update.useMutation({
    onSuccess: () => { utils.sales.list.invalidate(); setEditSale(null); toast.success("Venta actualizada"); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMutation = trpc.sales.delete.useMutation({
    onSuccess: () => { utils.sales.list.invalidate(); setDeleteConfirm(null); toast.success("Venta eliminada"); },
    onError: (e) => toast.error(e.message),
  });
  const { data: editClientResults } = trpc.clients.list.useQuery({ search: editClientSearch }, { enabled: editClientSearch.length >= 2 });

  const openEdit = (s: any) => {
    setEditSale(s);
    setEditClientId(s.clientId || null);
    setEditClientData(s.clientName ? { id: s.clientId, name: s.clientName, phone: s.clientPhone } : null);
    setEditClientSearch("");
    setEditItems((s.items || []).map((i: any, idx: number) => ({
      id: String(idx),
      stockProductId: i.stockProductId ? String(i.stockProductId) : "",
      concept: i.concept,
      quantity: String(i.quantity),
      unitPrice: (i.unitPrice / 100).toFixed(2),
      search: i.concept,
    })));
  };
  const handleUpdate = () => {
    const validItems = editItems.filter(i => i.concept && i.unitPrice);
    if (validItems.length === 0) { toast.error("Agrega al menos un producto"); return; }
    updateMutation.mutate({ id: editSale.id, clientId: editClientId ?? undefined, items: validItems.map(i => ({ stockProductId: i.stockProductId ? Number(i.stockProductId) : undefined, concept: i.concept, quantity: Number(i.quantity) || 1, unitPrice: Math.round(Number(i.unitPrice) * 100) })) });
  };

  const handleItemChange = (id: string, field: keyof SaleItem, value: string) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, [field]: value };
      if (field === "stockProductId" && value) {
        const prod = stockProducts?.find(p => p.id === Number(value));
        if (prod) { updated.concept = prod.description; updated.unitPrice = (prod.publicPrice / 100).toFixed(2); updated.search = prod.description; }
      }
      return updated;
    }));
  };

  const addItem = () => setItems(prev => [...prev, { id: String(Date.now()), stockProductId: "", concept: "", quantity: "1", unitPrice: "", search: "" }]);
  const removeItem = (id: string) => { if (items.length > 1) setItems(prev => prev.filter(i => i.id !== id)); };

  const total = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0);

  const handleCreate = () => {
    const validItems = items.filter(i => i.concept && i.unitPrice);
    if (validItems.length === 0) { toast.error("Agrega al menos un producto"); return; }
    createMutation.mutate({
      clientId: selectedClientId || undefined,
      items: validItems.map(i => ({
        stockProductId: i.stockProductId ? Number(i.stockProductId) : undefined,
        concept: i.concept,
        quantity: Number(i.quantity) || 1,
        unitPrice: Math.round(Number(i.unitPrice) * 100),
      })),
    });
  };

  const handlePrintSale = (s: any) => {
    generateSalePdf({
      folio: s.folio,
      createdAt: s.createdAt,
      clientName: s.clientName || null,
      clientPhone: s.clientPhone || null,
      total: s.total,
      items: s.items || [],
      payments: s.payments || [],
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Ventas de Mostrador</h1>
        <Button onClick={() => setShowNew(true)}><ShoppingCart className="h-4 w-4 mr-2" /> Nueva Venta</Button>
      </div>

      {/* Sales list */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : (
            <div className="divide-y">
              {sales?.map(s => (
                <div key={s.id} className="flex items-center justify-between px-4 py-2 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-medium">{s.folio}</span>
                    <span className="text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-medium">${(s.total / 100).toFixed(2)}</span>
                    {s.pending <= 0 ? (
                      <Badge className="bg-emerald-100 text-emerald-700 text-[10px]">Pagado</Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-700 text-[10px]">Pendiente: ${(s.pending / 100).toFixed(2)}</Badge>
                    )}
                    {s.pending > 0 && (
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => { setShowPayment(s.id); setPaymentForm({ amount: (s.pending / 100).toFixed(2), bankId: "", date: localDateStr() }); }}>
                        <DollarSign className="h-3 w-3 mr-1" /> Pagar
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handlePrintSale(s)}>
                      <Printer className="h-3 w-3" />
                    </Button>
                    {isAdmin && (
                      <>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-blue-600" onClick={() => openEdit(s)}><Pencil className="h-3 w-3" /></Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => setDeleteConfirm(s.id)}><Trash2 className="h-3 w-3" /></Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {(!sales || sales.length === 0) && <p className="text-sm text-muted-foreground text-center py-8">No hay ventas registradas</p>}
            </div>
          )}
        </CardContent>
      </Card>

      {/* New Sale Dialog */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="max-w-[900px] w-[90vw] max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Nueva Venta de Mostrador</DialogTitle></DialogHeader>
          <div className="space-y-4">
            {/* Client section */}
            <div className="space-y-2">
              <label className="text-sm font-semibold">Cliente</label>
              {selectedClientData ? (
                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/20">
                  <span className="text-sm font-medium">{selectedClientData.name}</span>
                  {selectedClientData.phone && <span className="text-xs text-muted-foreground">{selectedClientData.phone}</span>}
                  <Button variant="ghost" size="sm" className="ml-auto h-6 text-xs" onClick={() => { setSelectedClientId(null); setSelectedClientData(null); setClientSearch(""); }}>Cambiar</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Buscar cliente por nombre o teléfono..." value={clientSearch} onChange={e => setClientSearch(e.target.value)} className="pl-8" />
                  </div>
                  {clientSearch.length >= 2 && clientResults && clientResults.length > 0 && (
                    <div className="border rounded-md max-h-32 overflow-y-auto">
                      {clientResults.map(c => (
                        <button key={c.id} className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted/50 border-b last:border-0" onClick={() => { setSelectedClientId(c.id); setSelectedClientData({ id: c.id, name: c.name, phone: c.phone }); setClientSearch(""); }}>
                          {c.name} {c.phone && <span className="text-muted-foreground ml-2">{c.phone}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => setShowNewClient(!showNewClient)}>
                    <UserPlus className="h-3 w-3 mr-1" /> Crear cliente nuevo
                  </Button>
                  {showNewClient && (
                    <div className="space-y-2 p-2 border rounded-md bg-muted/10">
                      <div className="grid grid-cols-2 gap-2">
                        <Input placeholder="Nombre *" value={newClient.name} onChange={e => setNewClient({ ...newClient, name: e.target.value })} />
                        <Input placeholder="Teléfono *" value={newClient.phone} onChange={e => setNewClient({ ...newClient, phone: e.target.value })} />
                      </div>
                      <Select value={newClient.contactMethod} onValueChange={(v) => setNewClient({ ...newClient, contactMethod: v })}>
                        <SelectTrigger className="h-8"><SelectValue placeholder="Medio de contacto *" /></SelectTrigger>
                        <SelectContent>{CONTACT_METHODS.map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent>
                      </Select>
                      <Select value={newClient.referralSource} onValueChange={(v) => setNewClient({ ...newClient, referralSource: v })}>
                        <SelectTrigger className="h-8"><SelectValue placeholder="Cómo se enteró (opcional)" /></SelectTrigger>
                        <SelectContent>{referralSources?.map((s: any) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button size="sm" className="w-full" onClick={() => { if (!newClient.name || !newClient.phone || !newClient.contactMethod) return; createClientMutation.mutate({ name: newClient.name, phone: newClient.phone, contactMethod: newClient.contactMethod as typeof CONTACT_METHODS[number], email: newClient.email || undefined, referralSource: newClient.referralSource || undefined }); }} disabled={!newClient.name || !newClient.phone || !newClient.contactMethod}>Crear cliente</Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Items section */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Partidas</span>
              <Button variant="outline" size="sm" onClick={addItem}><Plus className="h-3 w-3 mr-1" /> Agregar</Button>
            </div>
            {items.map((item, idx) => (
              <ProductItemRow
                key={item.id}
                item={item}
                idx={idx}
                stockProducts={stockProducts || []}
                onRemove={() => removeItem(item.id)}
                canRemove={items.length > 1}
                onChange={(field, value) => handleItemChange(item.id, field, value)}
              />
            ))}
            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-lg font-bold">Total: ${total.toFixed(2)}</span>
              <Button onClick={handleCreate} disabled={createMutation.isPending}>Crear Venta</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={showPayment !== null} onOpenChange={() => setShowPayment(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar Pago</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-medium">Monto a pagar</Label>
                {showPayment && sales?.find(s => s.id === showPayment) && (
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => {
                    const sale = sales.find(s => s.id === showPayment);
                    if (sale) setPaymentForm({ ...paymentForm, amount: (sale.pending / 100).toFixed(2) });
                  }}>
                    💡 Sugerir: ${showPayment && sales?.find(s => s.id === showPayment) ? ((sales.find(s => s.id === showPayment)?.pending ?? 0) / 100).toFixed(2) : "0.00"}
                  </Button>
                )}
              </div>
              <Input type="number" placeholder="Monto" value={paymentForm.amount} onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })} step="0.01" />
              {paymentForm.amount && showPayment && sales?.find(s => s.id === showPayment) && Number(paymentForm.amount) > (sales.find(s => s.id === showPayment)?.pending ?? 0) / 100 && (
                <p className="text-xs text-red-600 font-medium">⚠️ El monto excede el saldo pendiente de ${((sales.find(s => s.id === showPayment)?.pending ?? 0) / 100).toFixed(2)}</p>
              )}
            </div>
            <Select value={paymentForm.bankId} onValueChange={v => setPaymentForm({ ...paymentForm, bankId: v })}>
              <SelectTrigger><SelectValue placeholder="Banco / Método" /></SelectTrigger>
              <SelectContent>{banks?.map(b => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
            <Input type="date" value={paymentForm.date} onChange={e => setPaymentForm({ ...paymentForm, date: e.target.value })} />
            <Button className="w-full" onClick={() => {
              if (!paymentForm.amount || !paymentForm.bankId || !showPayment) { toast.error("Completa todos los campos"); return; }
              const amount = Number(paymentForm.amount);
              const sale = sales?.find(s => s.id === showPayment);
              const pending = (sale?.pending ?? 0) / 100;
              if (amount > pending) { toast.error(`El monto no puede exceder $${pending.toFixed(2)}`); return; }
              addPaymentMutation.mutate({ saleId: showPayment, amount: Math.round(amount * 100), bankId: Number(paymentForm.bankId), date: paymentForm.date });
            }} disabled={!paymentForm.amount || !paymentForm.bankId || (showPayment && sales?.find(s => s.id === showPayment) ? Number(paymentForm.amount) > (sales.find(s => s.id === showPayment)?.pending ?? 0) / 100 : false)}>
              Registrar Pago
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Sale Dialog */}
      <Dialog open={editSale !== null} onOpenChange={() => setEditSale(null)}>
        <DialogContent className="max-w-[900px] w-[90vw] max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Editar Venta {editSale?.folio}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold">Cliente</label>
              {editClientData ? (
                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/20">
                  <span className="text-sm font-medium">{editClientData.name}</span>
                  {editClientData.phone && <span className="text-xs text-muted-foreground">{editClientData.phone}</span>}
                  <Button variant="ghost" size="sm" className="ml-auto h-6 text-xs" onClick={() => { setEditClientId(null); setEditClientData(null); setEditClientSearch(""); }}>Cambiar</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Buscar cliente..." value={editClientSearch} onChange={e => setEditClientSearch(e.target.value)} className="pl-8" />
                  </div>
                  {editClientSearch.length >= 2 && editClientResults && editClientResults.length > 0 && (
                    <div className="border rounded-md max-h-32 overflow-y-auto">
                      {editClientResults.map(c => (
                        <button key={c.id} className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted/50 border-b last:border-0" onClick={() => { setEditClientId(c.id); setEditClientData({ id: c.id, name: c.name, phone: c.phone }); setEditClientSearch(""); }}>
                          {c.name} {c.phone && <span className="text-muted-foreground ml-2">{c.phone}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Partidas</span>
              <Button variant="outline" size="sm" onClick={() => setEditItems(prev => [...prev, { id: String(Date.now()), stockProductId: "", concept: "", quantity: "1", unitPrice: "", search: "" }])}><Plus className="h-3 w-3 mr-1" /> Agregar</Button>
            </div>
            {editItems.map((item, idx) => (
              <ProductItemRow key={item.id} item={item} idx={idx} stockProducts={stockProducts || []} onRemove={() => setEditItems(prev => prev.filter(i => i.id !== item.id))} canRemove={editItems.length > 1}
                onChange={(field, value) => setEditItems(prev => prev.map(i => {
                  if (i.id !== item.id) return i;
                  const updated = { ...i, [field]: value };
                  if (field === "stockProductId" && value) {
                    const prod = stockProducts?.find(p => p.id === Number(value));
                    if (prod) { updated.concept = prod.description; updated.unitPrice = (prod.publicPrice / 100).toFixed(2); updated.search = prod.description; }
                  }
                  return updated;
                }))}
              />
            ))}
            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-lg font-bold">Total: ${editItems.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0).toFixed(2)}</span>
              <Button onClick={handleUpdate} disabled={updateMutation.isPending}>Guardar Cambios</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar venta?</AlertDialogTitle>
            <AlertDialogDescription>Esta acción no se puede deshacer. Se restaurará el stock de los productos.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteConfirm && deleteMutation.mutate({ id: deleteConfirm })}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Product item row with search/filter
function ProductItemRow({ item, idx, stockProducts, onRemove, canRemove, onChange }: {
  item: SaleItem; idx: number;
  stockProducts: { id: number; description: string; publicPrice: number; quantity: number }[];
  onRemove: () => void; canRemove: boolean;
  onChange: (field: keyof SaleItem, value: string) => void;
}) {
  const [showDropdown, setShowDropdown] = useState(false);

  const filteredProducts = useMemo(() => {
    if (!item.search) return stockProducts.slice(0, 10);
    const s = item.search.toLowerCase();
    return stockProducts.filter(p => p.description.toLowerCase().includes(s)).slice(0, 10);
  }, [item.search, stockProducts]);

  return (
    <div className="border rounded-md p-3 space-y-2 bg-muted/10">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Partida {idx + 1}</span>
        {canRemove && <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={onRemove}><Trash2 className="h-3 w-3" /></Button>}
      </div>
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar producto..."
          value={item.search}
          onChange={e => { onChange("search", e.target.value); setShowDropdown(true); }}
          onFocus={() => setShowDropdown(true)}
          className="pl-8"
        />
        {showDropdown && item.search && filteredProducts.length > 0 && (
          <div className="absolute z-50 w-full mt-1 border rounded-md bg-background shadow-lg max-h-40 overflow-y-auto">
            {filteredProducts.map(p => (
              <button key={p.id} className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted/50 border-b last:border-0" onClick={() => {
                onChange("stockProductId", String(p.id));
                setShowDropdown(false);
              }}>
                <span className="font-medium">{p.description}</span>
                <span className="text-muted-foreground ml-2">${(p.publicPrice / 100).toFixed(2)}</span>
                <span className="text-xs text-muted-foreground ml-2">(Stock: {p.quantity})</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Input type="number" placeholder="Cantidad" value={item.quantity} onChange={e => onChange("quantity", e.target.value)} />
        <Input placeholder="Concepto" value={item.concept} onChange={e => onChange("concept", e.target.value)} />
        <Input type="number" placeholder="Precio" value={item.unitPrice} onChange={e => onChange("unitPrice", e.target.value)} />
      </div>
    </div>
  );
}
import { localDateStr } from "@/lib/utils";
