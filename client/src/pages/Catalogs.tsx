import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Trash2, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Catalogs() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Catálogos</h1>
        <p className="text-muted-foreground mt-1">
          Gestiona los catálogos del sistema de flujo financiero
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CatalogSection
          title="Bancos / Cuentas"
          useList={trpc.catalogs.banks.list.useQuery}
          useCreate={trpc.catalogs.banks.create.useMutation}
          useDelete={trpc.catalogs.banks.delete.useMutation}
          invalidateKey="catalogs.banks.list"
          placeholder="Nombre del banco"
        />
        <CatalogSection
          title="Categorías de Ingreso"
          useList={trpc.catalogs.incomeCategories.list.useQuery}
          useCreate={trpc.catalogs.incomeCategories.create.useMutation}
          useDelete={trpc.catalogs.incomeCategories.delete.useMutation}
          invalidateKey="catalogs.incomeCategories.list"
          placeholder="Nombre de categoría"
        />
        <CatalogSection
          title="Categorías de Egreso"
          useList={trpc.catalogs.expenseCategories.list.useQuery}
          useCreate={trpc.catalogs.expenseCategories.create.useMutation}
          useDelete={trpc.catalogs.expenseCategories.delete.useMutation}
          invalidateKey="catalogs.expenseCategories.list"
          placeholder="Nombre de categoría"
        />
        <CatalogSection
          title="Tipos de Cobro"
          useList={trpc.catalogs.paymentTypes.list.useQuery}
          useCreate={trpc.catalogs.paymentTypes.create.useMutation}
          useDelete={trpc.catalogs.paymentTypes.delete.useMutation}
          invalidateKey="catalogs.paymentTypes.list"
          placeholder="Nombre del tipo"
        />
      </div>
    </div>
  );
}

function CatalogSection({
  title,
  useList,
  useCreate,
  useDelete,
  invalidateKey,
  placeholder,
}: {
  title: string;
  useList: any;
  useCreate: any;
  useDelete: any;
  invalidateKey: string;
  placeholder: string;
}) {
  const [name, setName] = useState("");
  const { data: items, isLoading } = useList();
  const utils = trpc.useUtils();

  const invalidate = () => {
    // Invalidate the specific catalog list
    const parts = invalidateKey.split(".");
    let ref: any = utils;
    for (const part of parts) {
      ref = ref[part];
    }
    ref.invalidate();
  };

  const createMutation = useCreate({
    onSuccess: () => {
      invalidate();
      setName("");
      toast.success(`${title}: elemento agregado`);
    },
    onError: () => toast.error("Error al agregar"),
  });

  const deleteMutation = useDelete({
    onSuccess: () => {
      invalidate();
      toast.success(`${title}: elemento eliminado`);
    },
    onError: () => toast.error("Error al eliminar"),
  });

  const handleAdd = () => {
    if (!name.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    createMutation.mutate({ name: name.trim() });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            placeholder={placeholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            className="flex-1"
          />
          <Button
            onClick={handleAdd}
            disabled={createMutation.isPending}
            size="sm"
            className="gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : items?.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No hay elementos
          </p>
        ) : (
          <div className="space-y-1">
            {items?.map((item: any) => (
              <div
                key={item.id}
                className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors"
              >
                <span className="text-sm">{item.name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  onClick={() => deleteMutation.mutate({ id: item.id })}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
