import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Pencil, Download, Upload, Package } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function StockCatalog() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Catálogo de Stock</h1>
      <Tabs defaultValue="search">
        <TabsList>
          <TabsTrigger value="search">🔍 Buscar</TabsTrigger>
          <TabsTrigger value="products"><Package className="h-3.5 w-3.5 mr-1" /> Productos</TabsTrigger>
          <TabsTrigger value="categories">Categorías</TabsTrigger>
          <TabsTrigger value="suppliers">Proveedores</TabsTrigger>
        </TabsList>
        <TabsContent value="search"><SearchTab /></TabsContent>
        <TabsContent value="products"><StockProductsTab /></TabsContent>
        <TabsContent value="categories"><CategoriesTab /></TabsContent>
        <TabsContent value="suppliers"><SuppliersTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function StockProductsTab() {
  const { data: products, isLoading } = trpc.stock.products.list.useQuery();
  const { data: categories } = trpc.stock.categories.list.useQuery();
  const { data: suppliers } = trpc.stock.suppliers.list.useQuery();
  const [form, setForm] = useState({ description: "", categoryId: "", supplierId: "", quantity: "0", cost: "", publicPrice: "" });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ description: "", categoryId: "", supplierId: "", quantity: "", cost: "", publicPrice: "", partNumber: "", model: "" });
  const [searchTerm, setSearchTerm] = useState("");
  const utils = trpc.useUtils();
  const [addStockId, setAddStockId] = useState<number | null>(null);
  const [addStockQty, setAddStockQty] = useState("");

  const createMutation = trpc.stock.products.create.useMutation({
    onSuccess: () => { utils.stock.products.list.invalidate(); setForm({ description: "", categoryId: "", supplierId: "", quantity: "0", cost: "", publicPrice: "" }); toast.success("Producto agregado"); },
  });
  const updateMutation = trpc.stock.products.update.useMutation({
    onSuccess: () => { utils.stock.products.list.invalidate(); setEditingId(null); toast.success("Producto actualizado"); },
  });
  const addQuantityMutation = trpc.stock.products.addQuantity.useMutation({
    onSuccess: () => { utils.stock.products.list.invalidate(); setAddStockId(null); setAddStockQty(""); toast.success("Existencias actualizadas"); },
  });
  const deleteMutation = trpc.stock.products.delete.useMutation({
    onSuccess: () => { utils.stock.products.list.invalidate(); toast.success("Producto eliminado"); },
  });
  const bulkImportMutation = trpc.stock.products.bulkImport.useMutation({
    onSuccess: (data) => { utils.stock.products.list.invalidate(); toast.success(`${data.created} productos importados`); },
  });
  const bulkUpdateMutation = trpc.stock.products.bulkUpdate.useMutation({
    onSuccess: (data) => { utils.stock.products.list.invalidate(); toast.success(`${data.updated} productos actualizados`); },
  });

  const handleExport = () => {
    if (!products) return;
    const headers = "ID,Cantidad,Numero de Parte,Modelo,Descripcion,Categoria,Proveedor,Costo,Precio Publico";
    const rows = products.map(p => {
      const catName = categories?.find(c => c.id === p.categoryId)?.name || "";
      const supName = suppliers?.find(s => s.id === p.supplierId)?.name || "";
      return `${p.id},${p.quantity},"${p.partNumber || ""}","${p.model || ""}","${p.description}","${catName}","${supName}",${(p.cost / 100).toFixed(2)},${(p.publicPrice / 100).toFixed(2)}`;
    });
    const csv = [headers, ...rows].join("\n");
    const bom = "\uFEFF";
    const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "stock_products.csv"; a.click();
  };

  const handleImport = (mode: "new" | "update") => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".csv";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.readAsText(file, "UTF-8");
      await new Promise(resolve => { reader.onload = resolve; });
      const rawText = reader.result as string;
      const cleanText = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      const lines = cleanText.split("\n").slice(1).filter(l => l.trim());
      const parseLine = (line: string) => {
        const parts: string[] = [];
        let current = "";
        let inQuotes = false;
        for (const ch of line) {
          if (ch === '"') { inQuotes = !inQuotes; continue; }
          if (ch === ',' && !inQuotes) { parts.push(current.trim()); current = ""; continue; }
          current += ch;
        }
        parts.push(current.trim());
        return parts;
      };
      const resolveCat = (name: string) => categories?.find(c => c.name.toLowerCase() === name.toLowerCase())?.id;
      const resolveSup = (name: string) => suppliers?.find(s => s.name.toLowerCase() === name.toLowerCase())?.id;
      if (mode === "update") {
        const items = lines.map(line => {
          const cols = parseLine(line);
          const catId = cols[5] ? (isNaN(Number(cols[5])) ? resolveCat(cols[5]) : Number(cols[5])) : undefined;
          const supId = cols[6] ? (isNaN(Number(cols[6])) ? resolveSup(cols[6]) : Number(cols[6])) : undefined;
          return { id: Number(cols[0]), description: cols[4] || "", categoryId: catId, supplierId: supId, quantity: Number(cols[1] || 0), cost: Math.round(Number(cols[7] || 0) * 100), publicPrice: Math.round(Number(cols[8] || 0) * 100), partNumber: cols[2] || undefined, model: cols[3] || undefined };
        }).filter(i => i.id);
        bulkUpdateMutation.mutate({ items });
      } else {
        const items = lines.map(line => {
          const cols = parseLine(line);
          const catId = cols[5] ? (isNaN(Number(cols[5])) ? resolveCat(cols[5]) : Number(cols[5])) : undefined;
          const supId = cols[6] ? (isNaN(Number(cols[6])) ? resolveSup(cols[6]) : Number(cols[6])) : undefined;
          return { description: cols[4] || cols[0] || "", categoryId: catId, supplierId: supId, quantity: Number(cols[1] || 0), cost: Math.round(Number(cols[7] || 0) * 100), publicPrice: Math.round(Number(cols[8] || 0) * 100), partNumber: cols[2] || undefined, model: cols[3] || undefined };
        }).filter(i => i.description);
        bulkImportMutation.mutate({ items });
      }
    };
    input.click();
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Productos en Stock</CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}><Download className="h-3.5 w-3.5 mr-1" /> Exportar</Button>
          <Button variant="outline" size="sm" onClick={() => handleImport("update")}><Upload className="h-3.5 w-3.5 mr-1" /> Importar (actualizar)</Button>
          <Button variant="outline" size="sm" onClick={() => handleImport("new")}><Upload className="h-3.5 w-3.5 mr-1" /> Importar (nuevos)</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add form */}
        <div className="space-y-3 p-4 bg-muted/30 rounded-lg border border-border">
          <div className="text-sm font-semibold text-muted-foreground">Agregar Producto</div>
          {/* Row 1: Cantidad, Número de parte, Modelo */}
          <div className="grid grid-cols-12 gap-2 items-end">
            <Input type="number" placeholder="Cant." value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} className="col-span-2" min="0" />
            <Input placeholder="No. de parte" value={(form as any).partNumber || ""} onChange={e => setForm({ ...form, ...{ partNumber: e.target.value } } as any)} className="col-span-5" />
            <Input placeholder="Modelo" value={(form as any).model || ""} onChange={e => setForm({ ...form, ...{ model: e.target.value } } as any)} className="col-span-5" />
          </div>
          {/* Row 2: Descripción */}
          <div>
            <Input placeholder="Descripción *" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>
          {/* Row 3: Categoría, Proveedor */}
          <div className="grid grid-cols-2 gap-2">
            <Select value={form.categoryId} onValueChange={v => setForm({ ...form, categoryId: v })}>
              <SelectTrigger><SelectValue placeholder="Categoría" /></SelectTrigger>
              <SelectContent>{categories?.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={form.supplierId} onValueChange={v => setForm({ ...form, supplierId: v })}>
              <SelectTrigger><SelectValue placeholder="Proveedor" /></SelectTrigger>
              <SelectContent>{suppliers?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {/* Row 4: Costo, Precio Público */}
          <div className="grid grid-cols-2 gap-2 items-end">
            <Input type="number" placeholder="Costo" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} step="0.01" />
            <div className="flex gap-1">
              <Input type="number" placeholder="Precio Público" value={form.publicPrice} onChange={e => setForm({ ...form, publicPrice: e.target.value })} step="0.01" />
              <Button size="sm" onClick={() => {
                if (!form.description) return;
                createMutation.mutate({ description: form.description, categoryId: form.categoryId ? Number(form.categoryId) : undefined, supplierId: form.supplierId ? Number(form.supplierId) : undefined, quantity: Number(form.quantity) || 0, cost: Math.round(Number(form.cost || 0) * 100), publicPrice: Math.round(Number(form.publicPrice || 0) * 100), partNumber: (form as any).partNumber || undefined, model: (form as any).model || undefined });
              }} disabled={!form.description}><Plus className="h-4 w-4" /></Button>
            </div>
          </div>
        </div>

        {/* Old form structure - to be removed */}
        <div className="hidden">
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="No. de parte" value={(form as any).partNumber || ""} onChange={e => setForm({ ...form, ...{ partNumber: e.target.value } } as any)} />
            <Input placeholder="Modelo" value={(form as any).model || ""} onChange={e => setForm({ ...form, ...{ model: e.target.value } } as any)} />
          </div>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y max-h-[500px] overflow-y-auto">
            {products?.filter(p => p.description.toLowerCase().includes(searchTerm.toLowerCase())).map(p => (
              <div key={p.id} className="flex items-center justify-between py-2 text-sm">
                {editingId === p.id ? (
                  <div className="grid grid-cols-7 gap-2 flex-1 items-center">
                    <Input value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} className="col-span-2 h-8 text-xs" />
                    <Input type="number" value={editForm.quantity} onChange={e => setEditForm({ ...editForm, quantity: e.target.value })} className="h-8 text-xs" />
                    <Input type="number" value={editForm.cost} onChange={e => setEditForm({ ...editForm, cost: e.target.value })} className="h-8 text-xs" />
                    <Input type="number" value={editForm.publicPrice} onChange={e => setEditForm({ ...editForm, publicPrice: e.target.value })} className="h-8 text-xs" />
                    <Button size="sm" className="h-7" onClick={() => updateMutation.mutate({ id: p.id, description: editForm.description, quantity: Number(editForm.quantity), cost: Math.round(Number(editForm.cost) * 100), publicPrice: Math.round(Number(editForm.publicPrice) * 100), partNumber: editForm.partNumber || null, model: editForm.model || null })}>Guardar</Button>
                    <Button size="sm" variant="ghost" className="h-7" onClick={() => setEditingId(null)}>X</Button>
                  </div>
                ) : (
                  <>
                    <div className="flex-1">
                      <span className="font-medium">{p.description}</span>
                      {p.categoryId && <Badge variant="secondary" className="ml-2 text-[10px]">{categories?.find(c => c.id === p.categoryId)?.name}</Badge>}
                      {p.supplierId && <span className="text-xs text-muted-foreground ml-2">{suppliers?.find(s => s.id === p.supplierId)?.name}</span>}
                      {p.partNumber && <span className="text-xs text-muted-foreground ml-2">P/N: {p.partNumber}</span>}
                      {p.model && <span className="text-xs text-muted-foreground ml-2">Mod: {p.model}</span>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>Stock: <strong className="text-foreground">{p.quantity}</strong></span>
                      <span>Costo: ${(p.cost / 100).toFixed(2)}</span>
                      <span>Precio: <strong className="text-foreground">${(p.publicPrice / 100).toFixed(2)}</strong></span>
                      <Button variant="outline" size="sm" className="h-6 text-xs px-2" onClick={() => { setAddStockId(p.id); setAddStockQty(""); }}>
                        + Existencias
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setEditingId(p.id); setEditForm({ description: p.description, categoryId: String(p.categoryId || ""), supplierId: String(p.supplierId || ""), quantity: String(p.quantity), cost: (p.cost / 100).toFixed(2), publicPrice: (p.publicPrice / 100).toFixed(2), partNumber: p.partNumber || "", model: p.model || "" }); }}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => deleteMutation.mutate({ id: p.id })}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
            {(!products || products.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay productos en stock</p>}
          </div>
        )}
        {/* Add stock quantity dialog */}
        <Dialog open={addStockId !== null} onOpenChange={() => setAddStockId(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle>Agregar Existencias</DialogTitle></DialogHeader>
            {addStockId && products?.find(p => p.id === addStockId) && (
              <p className="text-sm text-muted-foreground">Producto: <strong>{products.find(p => p.id === addStockId)?.description}</strong><br />Stock actual: <strong>{products.find(p => p.id === addStockId)?.quantity}</strong></p>
            )}
            <div className="space-y-3 mt-2">
              <Input type="number" placeholder="Cantidad a agregar *" value={addStockQty} onChange={e => setAddStockQty(e.target.value)} min="1" />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setAddStockId(null)}>Cancelar</Button>
                <Button onClick={() => { if (!addStockQty || Number(addStockQty) < 1 || !addStockId) return; addQuantityMutation.mutate({ id: addStockId, quantity: Number(addStockQty) }); }} disabled={!addStockQty || Number(addStockQty) < 1 || addQuantityMutation.isPending}>Agregar</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function CategoriesTab() {
  const { data: categories, isLoading } = trpc.stock.categories.list.useQuery();
  const [name, setName] = useState("");
  const utils = trpc.useUtils();
  const createMutation = trpc.stock.categories.create.useMutation({ onSuccess: () => { utils.stock.categories.list.invalidate(); setName(""); toast.success("Categoría agregada"); } });
  const deleteMutation = trpc.stock.categories.delete.useMutation({ onSuccess: () => { utils.stock.categories.list.invalidate(); toast.success("Categoría eliminada"); } });

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Categorías de Stock</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="Nueva categoría" value={name} onChange={e => setName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => { if (name) createMutation.mutate({ name }); }} disabled={!name}><Plus className="h-4 w-4" /></Button>
        </div>
        {isLoading ? <Skeleton className="h-20 w-full" /> : (
          <div className="divide-y">
            {categories?.map(c => (
              <div key={c.id} className="flex items-center justify-between py-2">
                <span className="text-sm">{c.name}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: c.id })}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SuppliersTab() {
  const { data: suppliers, isLoading } = trpc.stock.suppliers.list.useQuery();
  const [name, setName] = useState("");
  const utils = trpc.useUtils();
  const createMutation = trpc.stock.suppliers.create.useMutation({ onSuccess: () => { utils.stock.suppliers.list.invalidate(); setName(""); toast.success("Proveedor agregado"); } });
  const deleteMutation = trpc.stock.suppliers.delete.useMutation({ onSuccess: () => { utils.stock.suppliers.list.invalidate(); toast.success("Proveedor eliminado"); } });

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Proveedores</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="Nuevo proveedor" value={name} onChange={e => setName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => { if (name) createMutation.mutate({ name }); }} disabled={!name}><Plus className="h-4 w-4" /></Button>
        </div>
        {isLoading ? <Skeleton className="h-20 w-full" /> : (
          <div className="divide-y">
            {suppliers?.map(s => (
              <div key={s.id} className="flex items-center justify-between py-2">
                <span className="text-sm">{s.name}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: s.id })}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SearchTab() {
  const { data: products, isLoading } = trpc.stock.products.list.useQuery();
  const { data: categories } = trpc.stock.categories.list.useQuery();
  const { data: suppliers } = trpc.stock.suppliers.list.useQuery();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredProducts = products?.filter(p => p.description.toLowerCase().includes(searchTerm.toLowerCase())) || [];

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Búsqueda de Productos</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <Input placeholder="🔍 Buscar producto por descripción..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full" />
        
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y max-h-[600px] overflow-y-auto">
            {filteredProducts.length > 0 ? (
              filteredProducts.map(p => (
                <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <div className="flex-1">
                    <span className="font-medium">{p.description}</span>
                    {p.categoryId && <Badge variant="secondary" className="ml-2 text-[10px]">{categories?.find(c => c.id === p.categoryId)?.name}</Badge>}
                    {p.supplierId && <span className="text-xs text-muted-foreground ml-2">{suppliers?.find(s => s.id === p.supplierId)?.name}</span>}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>Stock: <strong className="text-foreground">{p.quantity}</strong></span>
                    <span>Costo: ${(p.cost / 100).toFixed(2)}</span>
                    <span>Precio: <strong className="text-foreground">${(p.publicPrice / 100).toFixed(2)}</strong></span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">{searchTerm ? "No se encontraron productos" : "Escribe para buscar productos"}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
