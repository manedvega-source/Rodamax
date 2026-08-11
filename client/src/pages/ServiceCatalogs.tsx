import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Smartphone, Wrench, Package, Star, Tag, Download, Upload, Zap, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function ServiceCatalogs() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Catálogos de Servicio</h1>
        <p className="text-muted-foreground mt-1">Gestiona tipos de equipo, modelos, servicios, calidades y productos.</p>
      </div>

      <Tabs defaultValue="services" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="services"><Wrench className="h-3.5 w-3.5 mr-1" /> Servicios</TabsTrigger>
          <TabsTrigger value="serviceNames"><Tag className="h-3.5 w-3.5 mr-1" /> Nombres</TabsTrigger>
          <TabsTrigger value="qualities"><Star className="h-3.5 w-3.5 mr-1" /> Calidades</TabsTrigger>
          <TabsTrigger value="types"><Smartphone className="h-3.5 w-3.5 mr-1" /> Tipos</TabsTrigger>
          <TabsTrigger value="models"><Smartphone className="h-3.5 w-3.5 mr-1" /> Modelos</TabsTrigger>
          <TabsTrigger value="products"><Package className="h-3.5 w-3.5 mr-1" /> Productos</TabsTrigger>
          <TabsTrigger value="diagnostics"><Wrench className="h-3.5 w-3.5 mr-1" /> Diagnósticos</TabsTrigger>
          <TabsTrigger value="statuses"><Wrench className="h-3.5 w-3.5 mr-1" /> Estados</TabsTrigger>
          <TabsTrigger value="packages"><Package className="h-3.5 w-3.5 mr-1" /> Paquetes</TabsTrigger>
        </TabsList>

        <TabsContent value="services"><ServicesTab /></TabsContent>
        <TabsContent value="serviceNames"><ServiceNamesTab /></TabsContent>
        <TabsContent value="qualities"><QualitiesTab /></TabsContent>
        <TabsContent value="types"><DeviceTypesTab /></TabsContent>
        <TabsContent value="models"><ModelsTab /></TabsContent>
        <TabsContent value="products"><ProductsTab /></TabsContent>
        <TabsContent value="diagnostics"><DiagnosticsTab /></TabsContent>
        <TabsContent value="statuses"><StatusesTab /></TabsContent>
        <TabsContent value="packages"><PackagesTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// Parsea una línea CSV manejando campos entre comillas
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  const clean = line.replace(/\r$/, "");
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === "\"" && !inQuotes) { inQuotes = true; }
    else if (ch === "\"" && inQuotes) { inQuotes = false; }
    else if (ch === "," && !inQuotes) { result.push(current.trim()); current = ""; }
    else { current += ch; }
  }
  result.push(current.trim());
  return result;
}

function ServicesTab() {
  const { user } = useAuth();
  const { data: services, isLoading } = trpc.serviceCatalogs.services.list.useQuery({});
  const { data: types } = trpc.serviceCatalogs.deviceTypes.list.useQuery();
  const { data: qualities } = trpc.serviceCatalogs.qualities.list.useQuery();
  const { data: svcNames } = trpc.serviceCatalogs.serviceNames.list.useQuery();
  const { data: allModels } = trpc.serviceCatalogs.deviceModels.list.useQuery();
  const [filterType, setFilterType] = useState<string>("all");
  const [filterModel, setFilterModel] = useState<string>("all");
  const [newServiceNameId, setNewServiceNameId] = useState("");
  const [newTypeId, setNewTypeId] = useState("");
  const [newModelId, setNewModelId] = useState("");
  const [newQualityId, setNewQualityId] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [importMode, setImportMode] = useState<"update" | "import" | null>(null);
  const utils = trpc.useUtils();

  const { data: models } = trpc.serviceCatalogs.deviceModels.byType.useQuery(
    { deviceTypeId: Number(newTypeId) },
    { enabled: !!newTypeId }
  );
  const { data: filterModels } = trpc.serviceCatalogs.deviceModels.byType.useQuery(
    { deviceTypeId: Number(filterType) },
    { enabled: !!filterType && filterType !== "all" }
  );

  const createMutation = trpc.serviceCatalogs.services.create.useMutation({
    onSuccess: () => {
      utils.serviceCatalogs.services.list.invalidate();
      setNewServiceNameId(""); setNewTypeId(""); setNewModelId(""); setNewQualityId(""); setNewPrice(""); setNewDesc("");
      toast.success("Servicio agregado");
    },
    onError: () => toast.error("Error al crear servicio"),
  });
  const deleteMutation = trpc.serviceCatalogs.services.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.services.list.invalidate(); toast.success("Servicio eliminado"); },
  });
  const updateMutation = trpc.serviceCatalogs.services.update.useMutation({
    onSuccess: () => { utils.serviceCatalogs.services.list.invalidate(); setEditingId(null); toast.success("Servicio actualizado"); },
  });
  const bulkUpdateMutation = trpc.serviceCatalogs.services.bulkUpdate.useMutation({
    onSuccess: (data) => { utils.serviceCatalogs.services.list.invalidate(); toast.success(`${data.updated} servicios actualizados`); setImportMode(null); },
  });
  const bulkImportMutation = trpc.serviceCatalogs.services.bulkImport.useMutation({
    onSuccess: (data) => { utils.serviceCatalogs.services.list.invalidate(); toast.success(`${data.created} servicios importados`); setImportMode(null); },
  });
  const generateMutation = trpc.serviceCatalogs.services.generateAll.useMutation({
    onSuccess: (data) => { utils.serviceCatalogs.services.list.invalidate(); toast.success(`${data.created} combinaciones generadas`); },
  });
  const clearMutation = trpc.serviceCatalogs.services.clear.useMutation({
    onSuccess: () => { utils.serviceCatalogs.services.list.invalidate(); toast.success("Catálogo vaciado"); },
  });

  const filteredServices = services?.filter(s => {
    if (filterType !== "all" && s.deviceTypeId !== Number(filterType)) return false;
    if (filterModel !== "all" && s.deviceModelId !== Number(filterModel)) return false;
    return true;
  });

  const handleExportCSV = () => {
    if (!services || !svcNames || !types || !allModels || !qualities) return;
    const rows = services.map(s => ({
      id: s.id,
      servicio: svcNames.find(n => n.id === s.serviceNameId)?.name || "",
      tipo_equipo: types.find(t => t.id === s.deviceTypeId)?.name || "",
      modelo: allModels.find(m => m.id === s.deviceModelId)?.name || "",
      calidad: qualities.find(q => q.id === s.qualityId)?.name || "",
      descripcion: s.description || "",
      precio: (s.price / 100).toFixed(2),
    }));
    const header = "id,servicio,tipo_equipo,modelo,calidad,descripcion,precio";
    const csv = [header, ...rows.map(r => `${r.id},"${r.servicio}","${r.tipo_equipo}","${r.modelo}","${r.calidad}","${r.descripcion}",${r.precio}`)].join("\n");
    const bom = "\uFEFF"; // BOM UTF-8
    const blob = new Blob([bom + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "catalogo_servicios.csv"; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exportado");
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      // Eliminar BOM UTF-8 si existe y normalizar saltos de línea Windows (\r\n) a Unix (\n)
      const cleaned = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      const lines = cleaned.split("\n").filter(l => l.trim());
      if (lines.length < 2) { toast.error("CSV vacío"); return; }
      // Parse CSV - skip header
      const updates: Array<{ id: number; price: number; description?: string }> = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].match(/("([^"]*)"|[^,]*)/g)?.map(c => c.replace(/^"|"$/g, "").trim()) || [];
        if (cols.length >= 7) {
          const id = parseInt(cols[0]);
          const precio = Math.round(parseFloat(cols[6]) * 100);
          const descripcion = cols[5] || undefined;
          if (!isNaN(id) && !isNaN(precio)) {
            updates.push({ id, price: precio, description: descripcion });
          }
        }
      }
      if (importMode === "update") {
        bulkUpdateMutation.mutate({ updates });
      } else {
        // Import new - resolve names to IDs
        if (!svcNames || !types || !allModels || !qualities) { toast.error("Catálogos no cargados"); return; }
        const newEntries: Array<{ serviceNameId: number; deviceTypeId: number; deviceModelId: number; qualityId: number; description?: string; price: number }> = [];
        for (let i = 1; i < lines.length; i++) {
          const cols2 = parseCSVLine(lines[i]);
          if (cols2.length >= 7) {
            const svcName = svcNames.find(n => n.name.trim() === cols2[1].trim());
            const type = types.find(t => t.name.trim() === cols2[2].trim());
            const model = allModels.find(m => m.name.trim() === cols2[3].trim());
            const quality = qualities.find(q => q.name.trim() === cols2[4].trim());
            const p = Math.round(parseFloat(cols2[6]) * 100);
            if (svcName && type && model && quality && !isNaN(p)) {
              newEntries.push({ serviceNameId: svcName.id, deviceTypeId: type.id, deviceModelId: model.id, qualityId: quality.id, description: cols2[5] || undefined, price: p });
            }
          }
        }
        if (newEntries.length > 0) bulkImportMutation.mutate({ entries: newEntries });
        else toast.error("No se encontraron entradas válidas");
      }
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Catálogo de Servicios</CardTitle>
        <div className="flex gap-2">
          {user?.role === "admin" && (
            <>
              <Button variant="outline" size="sm" onClick={() => { if (confirm("¿Generar todas las combinaciones posibles? Esto creará entradas para cada servicio × calidad × tipo × modelo con precio $0.")) generateMutation.mutate(); }} disabled={generateMutation.isPending}>
                <Zap className="h-3.5 w-3.5 mr-1" /> Generar combinaciones
              </Button>
              <Button variant="destructive" size="sm" onClick={() => { if (confirm("¿Estás seguro de vaciar TODO el catálogo de servicios? Esta acción no se puede deshacer.")) clearMutation.mutate(); }} disabled={clearMutation.isPending}>
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Vaciar catálogo
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <Download className="h-3.5 w-3.5 mr-1" /> Exportar
          </Button>
          <label>
            <Button variant="outline" size="sm" asChild onClick={() => setImportMode("update")}>
              <span><Upload className="h-3.5 w-3.5 mr-1" /> Importar (actualizar)</span>
            </Button>
            <input type="file" accept=".csv" className="hidden" onChange={handleImportCSV} />
          </label>
          <label>
            <Button variant="outline" size="sm" asChild onClick={() => setImportMode("import")}>
              <span><Upload className="h-3.5 w-3.5 mr-1" /> Importar (nuevos)</span>
            </Button>
            <input type="file" accept=".csv" className="hidden" onChange={handleImportCSV} />
          </label>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filtros */}
        <div className="flex gap-2">
          <Select value={filterType} onValueChange={(v) => { setFilterType(v); setFilterModel("all"); }}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Tipo equipo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los tipos</SelectItem>
              {types?.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {filterType !== "all" && (
            <Select value={filterModel} onValueChange={setFilterModel}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Modelo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los modelos</SelectItem>
                {filterModels?.map(m => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Crear servicio */}
        <div className="border rounded-md p-3 space-y-2 bg-muted/10">
          <p className="text-xs font-semibold text-muted-foreground">Agregar servicio al catálogo</p>
          <div className="grid grid-cols-3 gap-2">
            <Select value={newServiceNameId} onValueChange={setNewServiceNameId}>
              <SelectTrigger><SelectValue placeholder="Servicio" /></SelectTrigger>
              <SelectContent>
                {svcNames?.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newTypeId} onValueChange={(v) => { setNewTypeId(v); setNewModelId(""); }}>
              <SelectTrigger><SelectValue placeholder="Tipo equipo" /></SelectTrigger>
              <SelectContent>
                {types?.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newModelId} onValueChange={setNewModelId}>
              <SelectTrigger><SelectValue placeholder="Modelo" /></SelectTrigger>
              <SelectContent>
                {models?.map(m => <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Select value={newQualityId} onValueChange={setNewQualityId}>
              <SelectTrigger><SelectValue placeholder="Calidad" /></SelectTrigger>
              <SelectContent>
                {qualities?.map(q => <SelectItem key={q.id} value={String(q.id)}>{q.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Descripción (opcional)" value={newDesc} onChange={e => setNewDesc(e.target.value)} />
            <div className="flex gap-2">
              <Input type="number" placeholder="Precio" value={newPrice} onChange={e => setNewPrice(e.target.value)} />
              <Button size="sm" onClick={() => {
                if (!newServiceNameId || !newTypeId || !newModelId || !newQualityId || !newPrice) return;
                createMutation.mutate({
                  serviceNameId: Number(newServiceNameId),
                  deviceTypeId: Number(newTypeId),
                  deviceModelId: Number(newModelId),
                  qualityId: Number(newQualityId),
                  description: newDesc || undefined,
                  price: Math.round(Number(newPrice) * 100),
                });
              }} disabled={!newServiceNameId || !newTypeId || !newModelId || !newQualityId || !newPrice}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Lista */}
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y max-h-96 overflow-y-auto">
            {filteredServices?.map(s => (
              <div key={s.id} className="flex items-center justify-between py-2">
                {editingId === s.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <Input value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Descripción" className="w-40" />
                    <Input type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} placeholder="Precio" className="w-24" />
                    <Button size="sm" onClick={() => updateMutation.mutate({ id: s.id, description: editDesc || undefined, price: Math.round(Number(editPrice) * 100) })}>Guardar</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancelar</Button>
                  </div>
                ) : (
                  <>
                    <div className="text-sm">
                      <span className="font-medium">{svcNames?.find(n => n.id === s.serviceNameId)?.name}</span>
                      <span className="text-muted-foreground ml-2">
                        {types?.find(t => t.id === s.deviceTypeId)?.name} •{" "}
                        {allModels?.find(m => m.id === s.deviceModelId)?.name} •{" "}
                        {qualities?.find(q => q.id === s.qualityId)?.name} •{" "}
                        ${(s.price / 100).toFixed(2)}
                      </span>
                      {s.description && <span className="text-xs text-muted-foreground ml-2">({s.description})</span>}
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingId(s.id); setEditPrice((s.price / 100).toFixed(2)); setEditDesc(s.description || ""); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: s.id })}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
            {(!filteredServices || filteredServices.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">No hay servicios registrados</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ServiceNamesTab() {
  const { data: names, isLoading } = trpc.serviceCatalogs.serviceNames.list.useQuery();
  const [name, setName] = useState("");
  const utils = trpc.useUtils();

  const createMutation = trpc.serviceCatalogs.serviceNames.create.useMutation({
    onSuccess: () => { utils.serviceCatalogs.serviceNames.list.invalidate(); setName(""); toast.success("Nombre agregado"); },
  });
  const deleteMutation = trpc.serviceCatalogs.serviceNames.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.serviceNames.list.invalidate(); toast.success("Nombre eliminado"); },
  });

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Nombres de Servicio</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="Nombre del servicio" value={name} onChange={e => setName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => { if (!name) return; createMutation.mutate({ name }); }} disabled={!name}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y">
            {names?.map(n => (
              <div key={n.id} className="flex items-center justify-between py-2">
                <span className="text-sm font-medium">{n.name}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: n.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {(!names || names.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay nombres</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function QualitiesTab() {
  const { data: qualities, isLoading } = trpc.serviceCatalogs.qualities.list.useQuery();
  const [name, setName] = useState("");
  const utils = trpc.useUtils();

  const createMutation = trpc.serviceCatalogs.qualities.create.useMutation({
    onSuccess: () => { utils.serviceCatalogs.qualities.list.invalidate(); setName(""); toast.success("Calidad agregada"); },
  });
  const deleteMutation = trpc.serviceCatalogs.qualities.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.qualities.list.invalidate(); toast.success("Calidad eliminada"); },
  });

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Calidades</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="Nombre de la calidad" value={name} onChange={e => setName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => { if (!name) return; createMutation.mutate({ name }); }} disabled={!name}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y">
            {qualities?.map(q => (
              <div key={q.id} className="flex items-center justify-between py-2">
                <span className="text-sm font-medium">{q.name}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: q.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {(!qualities || qualities.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay calidades</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DeviceTypesTab() {
  const { data: types, isLoading } = trpc.serviceCatalogs.deviceTypes.list.useQuery();
  const [name, setName] = useState("");
  const utils = trpc.useUtils();

  const createMutation = trpc.serviceCatalogs.deviceTypes.create.useMutation({
    onSuccess: () => { utils.serviceCatalogs.deviceTypes.list.invalidate(); setName(""); toast.success("Tipo agregado"); },
  });
  const deleteMutation = trpc.serviceCatalogs.deviceTypes.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.deviceTypes.list.invalidate(); toast.success("Tipo eliminado"); },
  });

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Tipos de Equipo</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="Nombre del tipo" value={name} onChange={e => setName(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => { if (!name) return; createMutation.mutate({ name }); }} disabled={!name}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y">
            {types?.map(t => (
              <div key={t.id} className="flex items-center justify-between py-2">
                <span className="text-sm font-medium">{t.name}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: t.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {(!types || types.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay tipos</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ModelsTab() {
  const { data: types, isLoading: loadingTypes } = trpc.serviceCatalogs.deviceTypes.list.useQuery();
  const { data: models, isLoading: loadingModels } = trpc.serviceCatalogs.deviceModels.list.useQuery();
  const [selectedType, setSelectedType] = useState<string>("all");
  const [newModel, setNewModel] = useState("");
  const [newModelType, setNewModelType] = useState("");
  const utils = trpc.useUtils();

  const createMutation = trpc.serviceCatalogs.deviceModels.create.useMutation({
    onSuccess: () => { utils.serviceCatalogs.deviceModels.list.invalidate(); setNewModel(""); toast.success("Modelo agregado"); },
  });
  const deleteMutation = trpc.serviceCatalogs.deviceModels.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.deviceModels.list.invalidate(); toast.success("Modelo eliminado"); },
  });

  const filteredModels = selectedType === "all" ? models : models?.filter(m => m.deviceTypeId === Number(selectedType));

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Modelos de Equipo</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Filtrar por tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los tipos</SelectItem>
            {types?.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Select value={newModelType} onValueChange={setNewModelType}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Tipo" /></SelectTrigger>
            <SelectContent>
              {types?.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input placeholder="Nombre del modelo" value={newModel} onChange={e => setNewModel(e.target.value)} className="flex-1" />
          <Button size="sm" onClick={() => {
            if (!newModel || !newModelType) return;
            createMutation.mutate({ deviceTypeId: Number(newModelType), name: newModel });
          }} disabled={!newModel || !newModelType}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {loadingModels || loadingTypes ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y max-h-96 overflow-y-auto">
            {filteredModels?.map(m => (
              <div key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="text-sm font-medium">{m.name}</span>
                  <span className="text-xs text-muted-foreground ml-2">({types?.find(t => t.id === m.deviceTypeId)?.name})</span>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: m.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {(!filteredModels || filteredModels.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay modelos</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ProductsTab() {
  const { data: products, isLoading } = trpc.serviceCatalogs.products.list.useQuery();
  const { data: prodNames } = trpc.serviceCatalogs.productNames.list.useQuery();
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const utils = trpc.useUtils();

  const createNameMutation = trpc.serviceCatalogs.productNames.create.useMutation();
  const createMutation = trpc.serviceCatalogs.products.create.useMutation({
    onSuccess: () => { utils.serviceCatalogs.products.list.invalidate(); utils.serviceCatalogs.productNames.list.invalidate(); setName(""); setDesc(""); setPrice(""); toast.success("Producto agregado"); },
  });
  const deleteMutation = trpc.serviceCatalogs.products.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.products.list.invalidate(); toast.success("Producto eliminado"); },
  });

  const handleCreate = async () => {
    if (!name) return;
    // Check if name exists, if not create it
    let nameId = prodNames?.find(n => n.name.toLowerCase() === name.toLowerCase())?.id;
    if (!nameId) {
      const result = await createNameMutation.mutateAsync({ name });
      nameId = result.id;
    }
    createMutation.mutate({ productNameId: nameId, price: price ? Math.round(Number(price) * 100) : 0, description: desc || undefined });
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Productos</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 items-end">
        <div className="grid grid-cols-4 gap-2 w-full">
          <Input placeholder="Nombre del producto *" value={name} onChange={e => setName(e.target.value)} className="flex-1" list="product-names-list" />
          <datalist id="product-names-list">
            {prodNames?.map(n => <option key={n.id} value={n.name} />)}
          </datalist>
          <Input placeholder="Descripción" value={desc} onChange={e => setDesc(e.target.value)} className="flex-1" />
          <Input type="number" placeholder="Precio (opc.)" value={price} onChange={e => setPrice(e.target.value)} className="w-28" />
          <Button size="sm" onClick={handleCreate} disabled={!name} className="col-span-1">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y max-h-96 overflow-y-auto">
            {products?.map(p => (
              <div key={p.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="text-sm font-medium">{prodNames?.find(n => n.id === p.productNameId)?.name || "Producto"}</span>
                  {p.description && <span className="text-xs text-muted-foreground ml-2">({p.description})</span>}
                  <span className="text-xs text-muted-foreground ml-2">${(p.price / 100).toFixed(2)}</span>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteMutation.mutate({ id: p.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {(!products || products.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay productos</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DiagnosticsTab() {
  const { data: diagnostics, isLoading } = trpc.serviceCatalogs.diagnostics.list.useQuery();
  const { data: types } = trpc.serviceCatalogs.deviceTypes.list.useQuery();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const utils = trpc.useUtils();

  const updateMutation = trpc.serviceCatalogs.diagnostics.update.useMutation({
    onSuccess: () => { utils.serviceCatalogs.diagnostics.list.invalidate(); setEditingId(null); toast.success("Precio actualizado"); },
  });

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Diagnósticos por tipo de equipo</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="divide-y">
            {diagnostics?.map(d => (
              <div key={d.id} className="flex items-center justify-between py-2">
                {editingId === d.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <span className="text-sm font-medium">{types?.find(t => t.id === d.deviceTypeId)?.name}</span>
                    <Input type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} className="w-24" />
                    <Button size="sm" onClick={() => updateMutation.mutate({ id: d.id, price: Math.round(Number(editPrice) * 100) })}>Guardar</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancelar</Button>
                  </div>
                ) : (
                  <>
                    <span className="text-sm font-medium">{types?.find(t => t.id === d.deviceTypeId)?.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">${(d.price / 100).toFixed(2)}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingId(d.id); setEditPrice((d.price / 100).toFixed(2)); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
            {(!diagnostics || diagnostics.length === 0) && <p className="text-sm text-muted-foreground text-center py-4">No hay diagnósticos. Genera combinaciones.</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}


function StatusesTab() {
  const { data: statuses, isLoading } = trpc.serviceCatalogs.orderStatuses.list.useQuery();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#3b82f6");
  const utils = trpc.useUtils();

  const createMutation = trpc.serviceCatalogs.orderStatuses.create.useMutation({
    onSuccess: () => { utils.serviceCatalogs.orderStatuses.list.invalidate(); setName(""); setColor("#3b82f6"); toast.success("Estado creado"); },
  });
  const deleteMutation = trpc.serviceCatalogs.orderStatuses.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.orderStatuses.list.invalidate(); toast.success("Estado eliminado"); },
    onError: (err) => { toast.error(err.message); },
  });
  const updateOrderMutation = trpc.serviceCatalogs.orderStatuses.updateOrder.useMutation({
    onSuccess: () => { utils.serviceCatalogs.orderStatuses.list.invalidate(); toast.success("Orden actualizado"); },
  });

  const moveUp = (idx: number) => {
    if (!statuses || idx <= 0) return;
    const items = statuses.map((s, i) => ({ id: s.id, sortOrder: i === idx ? idx - 1 : i === idx - 1 ? idx : i }));
    updateOrderMutation.mutate({ items });
  };

  const moveDown = (idx: number) => {
    if (!statuses || idx >= statuses.length - 1) return;
    const items = statuses.map((s, i) => ({ id: s.id, sortOrder: i === idx ? idx + 1 : i === idx + 1 ? idx : i }));
    updateOrderMutation.mutate({ items });
  };

  const nextOrder = statuses ? Math.max(...statuses.map(s => s.sortOrder)) + 1 : 1;

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Estados de Orden</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input placeholder="Nombre del estado" value={name} onChange={e => setName(e.target.value)} />
          <Input type="color" value={color} onChange={e => setColor(e.target.value)} className="w-16" />
          <Button onClick={() => { if (name) createMutation.mutate({ name, color, sortOrder: nextOrder }); }} disabled={!name}>Agregar</Button>
        </div>
        {isLoading ? <Skeleton className="h-20 w-full" /> : (
          <div className="space-y-1">
            {statuses?.map((s, idx) => (
              <div key={s.id} className="flex items-center justify-between py-1.5 px-2 border rounded text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-5">{idx + 1}</span>
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color || "#6b7280" }} />
                  <span>{s.name}</span>
                  {s.isDefault ? <Badge className="bg-teal-100 text-teal-700 text-[9px] ml-1">Default</Badge> : null}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveUp(idx)} disabled={idx === 0}>
                    <span className="text-xs">▲</span>
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveDown(idx)} disabled={idx === (statuses?.length || 0) - 1}>
                    <span className="text-xs">▼</span>
                  </Button>
                  {!s.isDefault && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => deleteMutation.mutate({ id: s.id })}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PackagesTab() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data: packages, isLoading } = trpc.serviceCatalogs.packages.list.useQuery();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPrice, setEditPrice] = useState("");

  const createMutation = trpc.serviceCatalogs.packages.create.useMutation({
    onSuccess: () => {
      utils.serviceCatalogs.packages.list.invalidate();
      setName(""); setDescription(""); setPrice("");
      toast.success("Paquete creado");
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.serviceCatalogs.packages.update.useMutation({
    onSuccess: () => {
      utils.serviceCatalogs.packages.list.invalidate();
      setEditId(null);
      toast.success("Paquete actualizado");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.serviceCatalogs.packages.delete.useMutation({
    onSuccess: () => { utils.serviceCatalogs.packages.list.invalidate(); toast.success("Paquete eliminado"); },
    onError: (e) => toast.error(e.message),
  });

  const handleCreate = () => {
    if (!name.trim()) return toast.error("El nombre es requerido");
    createMutation.mutate({ name: name.trim(), description: description.trim() || undefined, price: Math.round(parseFloat(price || "0") * 100) });
  };

  const handleUpdate = (id: number) => {
    updateMutation.mutate({ id, name: editName.trim() || undefined, description: editDescription.trim() || undefined, price: editPrice ? Math.round(parseFloat(editPrice) * 100) : undefined });
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base flex items-center gap-2"><Package className="h-4 w-4" /> Paquetes (Macbook / iMac)</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <Input placeholder="Nombre del paquete *" value={name} onChange={e => setName(e.target.value)} />
          <Input placeholder="Descripción (opcional)" value={description} onChange={e => setDescription(e.target.value)} />
          <Input placeholder="Precio" type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} />
          <Button onClick={handleCreate} disabled={createMutation.isPending} size="sm">
            <Plus className="h-4 w-4 mr-1" /> Crear
          </Button>
        </div>
        {isLoading ? (
          <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : (
          <div className="space-y-1">
            {packages?.map((pkg: any) => (
              <div key={pkg.id} className="flex items-center justify-between py-1.5 px-2 border rounded text-sm">
                {editId === pkg.id ? (
                  <div className="flex gap-2 flex-1 mr-2">
                    <Input className="h-7 text-xs" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Nombre" />
                    <Input className="h-7 text-xs" value={editDescription} onChange={e => setEditDescription(e.target.value)} placeholder="Descripción" />
                    <Input className="h-7 text-xs w-24" type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} placeholder="Precio" />
                    <Button size="sm" className="h-7 text-xs" onClick={() => handleUpdate(pkg.id)} disabled={updateMutation.isPending}>Guardar</Button>
                    <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditId(null)}>Cancelar</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 flex-1">
                    <span className="font-medium">{pkg.name}</span>
                    {pkg.description && <span className="text-muted-foreground text-xs">{pkg.description}</span>}
                    <Badge variant="outline" className="text-xs">${(pkg.price / 100).toFixed(2)}</Badge>
                  </div>
                )}
                {editId !== pkg.id && (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setEditId(pkg.id); setEditName(pkg.name); setEditDescription(pkg.description || ""); setEditPrice((pkg.price / 100).toFixed(2)); }}>
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => deleteMutation.mutate({ id: pkg.id })}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
            {(!packages || packages.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">No hay paquetes registrados</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
