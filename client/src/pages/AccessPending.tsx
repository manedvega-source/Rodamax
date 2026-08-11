import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { Clock } from "lucide-react";

export default function AccessPending() {
  const { logout, user } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-6">
      <div className="max-w-sm text-center space-y-6">
        <div className="mx-auto h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center">
          <Clock className="h-8 w-8 text-amber-600" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Acceso pendiente</h1>
          <p className="text-sm text-muted-foreground">
            Tu cuenta <span className="font-medium">{user?.email}</span> está pendiente de aprobación por el administrador del sistema.
          </p>
          <p className="text-sm text-muted-foreground">
            Contacta al administrador para solicitar acceso.
          </p>
        </div>
        <Button variant="outline" onClick={logout} className="w-full">
          Cerrar sesión
        </Button>
      </div>
    </div>
  );
}

