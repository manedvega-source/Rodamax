import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, XCircle, Trash2, Shield } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Users() {
  const { data: users, isLoading } = trpc.users.list.useQuery();
  const utils = trpc.useUtils();
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const updateRoleMutation = trpc.users.updateRole.useMutation({
    onSuccess: () => {
      utils.users.list.invalidate();
      toast.success("Rol actualizado");
    },
    onError: () => toast.error("Error al actualizar rol"),
  });

  const updateStatusMutation = trpc.users.updateStatus.useMutation({
    onSuccess: () => {
      utils.users.list.invalidate();
      toast.success("Estado actualizado");
    },
    onError: () => toast.error("Error al actualizar"),
  });

  const deleteMutation = trpc.users.delete.useMutation({
    onSuccess: () => {
      utils.users.list.invalidate();
      setDeleteId(null);
      toast.success("Usuario eliminado");
    },
    onError: () => toast.error("Error al eliminar"),
  });

  const statusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Aprobado</Badge>;
      case "pending":
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Pendiente</Badge>;
      case "blocked":
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Bloqueado</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const roleBadge = (role: string) => {
    if (role === "admin") {
      return <Badge className="bg-primary/10 text-primary hover:bg-primary/10">Admin</Badge>;
    }
    return <Badge variant="outline">Usuario</Badge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Usuarios</h1>
        <p className="text-muted-foreground mt-1">
          Gestiona quién tiene acceso al sistema. Solo los usuarios aprobados pueden operar.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Usuarios registrados
            {users && (
              <span className="text-sm font-normal text-muted-foreground ml-2">
                ({users.length})
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Nombre</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Email</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Rol</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Estado</th>
                    <th className="text-left py-3 px-2 font-medium text-muted-foreground">Último acceso</th>
                    <th className="text-center py-3 px-2 font-medium text-muted-foreground">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {users?.map((user) => (
                    <tr key={user.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-2 font-medium">{user.name || "Sin nombre"}</td>
                      <td className="py-3 px-2 text-muted-foreground">{user.email || "-"}</td>
                      <td className="py-3 px-2">{roleBadge(user.role)}</td>
                      <td className="py-3 px-2">{statusBadge(user.status)}</td>
                      <td className="py-3 px-2 text-muted-foreground">
                        {new Date(user.lastSignedIn).toLocaleDateString("es-MX")}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center justify-center gap-1">
                          {user.status !== "approved" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-green-600 hover:text-green-700"
                              onClick={() => updateStatusMutation.mutate({ id: user.id, status: "approved" })}
                              title="Aprobar"
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                          )}
                          {user.status !== "blocked" && user.role !== "admin" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-amber-600 hover:text-amber-700"
                              onClick={() => updateStatusMutation.mutate({ id: user.id, status: "blocked" })}
                              title="Bloquear"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                          {user.email !== "manedvega@gmail.com" && (
                            <select
                              value={user.role}
                              onChange={e => updateRoleMutation.mutate({ id: user.id, role: e.target.value as "user" | "admin" | "mostrador" | "tecnico" })}
                              className="h-7 text-xs border rounded px-1"
                            >
                              <option value="user">Usuario</option>
                              <option value="mostrador">Mostrador</option>
                              <option value="tecnico">Técnico</option>
                              <option value="admin">Admin</option>
                            </select>
                          )}
                          {user.role !== "admin" && user.email !== "manedvega@gmail.com" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => setDeleteId(user.id)}
                              title="Eliminar"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {(!users || users.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-muted-foreground">
                        No hay usuarios registrados
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar usuario</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará permanentemente al usuario del sistema. No podrá acceder nuevamente a menos que se registre de nuevo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
