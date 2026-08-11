import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Phone, Mail, User, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

const CONTACT_METHODS = ["WhatsApp", "Llamada", "Correo electrónico", "SMS", "Otro"] as const;

export default function Clients() {
  const [search, setSearch] = useState("");
  const [, navigate] = useLocation();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", phone2: "", contactMethod: "", email: "", address: "", notes: "", referralSource: "" });
  const [editClient, setEditClient] = useState<any>(null);
  const [editForm, setEditForm] = useState({ name: "", phone: "", phone2: "", contactMethod: "", email: "", address: "", notes: "", referralSource: "" });
  const [showReferralCatalog, setShowReferralCatalog] = useState(false);
  const [newReferral, setNewReferral] = useState("");

  const { data: clients, isLoading } = trpc.clients.list.useQuery({ search: search || undefined });
  const { data: referralSources } = trpc.referralSources.list.useQuery();
  const utils = trpc.useUtils();
  const createReferralMutation = trpc.referralSources.create.useMutation({
    onSuccess: () => { utils.referralSources.list.invalidate(); setNewReferral(""); toast.success("Opción agregada"); },
  });
  const deleteReferralMutation = trpc.referralSources.delete.useMutation({
    onSuccess: () => { utils.referralSources.list.invalidate(); toast.success("Opción eliminada"); },
  });

  const createMutation = trpc.clients.create.useMutation({
    onSuccess: () => {
      utils.clients.list.invalidate();
      setShowCreate(false);
      setForm({ name: "", phone: "", phone2: "", contactMethod: "", email: "", address: "", notes: "", referralSource: "" });
      toast.success("Cliente creado");
    },
    onError: (error) => toast.error(error.message || "Error al crear cliente"),
  });
  const updateMutation = trpc.clients.update.useMutation({
    onSuccess: () => {
      utils.clients.list.invalidate();
      setEditClient(null);
      toast.success("Cliente actualizado");
    },
    onError: (error) => toast.error(error.message || "Error al actualizar"),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clientes</h1>
          <p className="text-muted-foreground mt-1">Gestiona los clientes del taller.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowReferralCatalog(true)}>
            Catálogo: Cómo se enteró
          </Button>
          <Button onClick={() => setShowCreate(true)} size="sm">
            <Plus className="h-4 w-4 mr-1" /> Nuevo cliente
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nombre, teléfono o email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* List */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : (
            <div className="divide-y">
              {clients?.map((client) => (
                <div key={client.id} className="p-4 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => navigate(`/clients/${client.id}`)}>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-primary hover:underline">{client.name}</p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                          {client.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="h-3 w-3" /> {client.phone}
                            </span>
                          )}
                          {client.email && (
                            <span className="flex items-center gap-1">
                              <Mail className="h-3 w-3" /> {client.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {new Date(client.createdAt).toLocaleDateString("es-MX")}
                    </span>
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={(e) => { e.stopPropagation(); setEditClient(client); setEditForm({ name: client.name || "", phone: client.phone || "", phone2: client.phone2 || "", contactMethod: client.contactMethod || "Otro", email: client.email || "", address: client.address || "", notes: client.notes || "", referralSource: client.referralSource || "" }); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              {(!clients || clients.length === 0) && (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  {search ? "No se encontraron clientes" : "No hay clientes registrados"}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>

      {/* Edit Dialog */}
      <Dialog open={!!editClient} onOpenChange={() => setEditClient(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar cliente</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nombre *</Label><Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Teléfono *</Label><Input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></div>
              <div><Label>Teléfono 2</Label><Input value={editForm.phone2} onChange={(e) => setEditForm({ ...editForm, phone2: e.target.value })} /></div>
            </div>
            <div><Label>Medio de contacto *</Label><Select value={editForm.contactMethod} onValueChange={(v) => setEditForm({ ...editForm, contactMethod: v })}><SelectTrigger><SelectValue placeholder="Selecciona una opción" /></SelectTrigger><SelectContent>{CONTACT_METHODS.map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Email</Label><Input value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></div>
            <div><Label>Dirección</Label><Input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} /></div>
            <div><Label>Notas</Label><Input value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></div>
            <div><Label>Cómo se enteró</Label><Select value={editForm.referralSource} onValueChange={(v) => setEditForm({ ...editForm, referralSource: v })}><SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger><SelectContent>{referralSources?.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditClient(null)}>Cancelar</Button>
            <Button onClick={() => updateMutation.mutate({ id: editClient.id, name: editForm.name || undefined, phone: editForm.phone || undefined, phone2: editForm.phone2 || undefined, contactMethod: editForm.contactMethod as typeof CONTACT_METHODS[number], email: editForm.email || undefined, address: editForm.address || undefined, notes: editForm.notes || undefined, referralSource: editForm.referralSource || undefined })} disabled={!editForm.name || !editForm.phone || !editForm.contactMethod}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo cliente</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nombre *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre completo" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Teléfono *</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Teléfono principal" />
              </div>
              <div>
                <Label>Teléfono 2</Label>
                <Input value={form.phone2} onChange={(e) => setForm({ ...form, phone2: e.target.value })} placeholder="Secundario" />
              </div>
            </div>
            <div>
              <Label>Medio de contacto *</Label>
              <Select value={form.contactMethod} onValueChange={(v) => setForm({ ...form, contactMethod: v })}>
                <SelectTrigger><SelectValue placeholder="Selecciona una opción" /></SelectTrigger>
                <SelectContent>{CONTACT_METHODS.map((method) => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Email</Label>
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@ejemplo.com" />
            </div>
            <div>
              <Label>Dirección</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Dirección (opcional)" />
            </div>
            <div>
              <Label>Notas</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notas del cliente" />
            </div>
            <div>
              <Label>Cómo se enteró</Label>
              <Select value={form.referralSource} onValueChange={(v) => setForm({ ...form, referralSource: v })}>
                <SelectTrigger><SelectValue placeholder="Selecciona una opción" /></SelectTrigger>
                <SelectContent>
                  {referralSources?.map((s: any) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button
              onClick={() => createMutation.mutate({
                name: form.name,
                phone: form.phone,
                phone2: form.phone2 || undefined,
                contactMethod: form.contactMethod as typeof CONTACT_METHODS[number],
                email: form.email || undefined,
                address: form.address || undefined,
                notes: form.notes || undefined,
                referralSource: form.referralSource || undefined,
              })}
              disabled={!form.name || !form.phone || !form.contactMethod || createMutation.isPending}
            >
              Crear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Referral Sources Catalog Dialog */}
      <Dialog open={showReferralCatalog} onOpenChange={setShowReferralCatalog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Catálogo: Cómo se enteró</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input placeholder="Nueva opción..." value={newReferral} onChange={(e) => setNewReferral(e.target.value)} className="h-8 text-sm" />
              <Button size="sm" className="h-8" onClick={() => { if (newReferral.trim()) createReferralMutation.mutate({ name: newReferral.trim() }); }} disabled={!newReferral.trim()}>Agregar</Button>
            </div>
            <div className="divide-y max-h-48 overflow-y-auto">
              {referralSources?.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between py-1.5 px-1">
                  <span className="text-sm">{s.name}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => deleteReferralMutation.mutate({ id: s.id })}><Trash2 className="h-3 w-3" /></Button>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
