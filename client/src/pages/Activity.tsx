import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity as ActivityIcon, Database, Trash2, Pencil, Plus, LogIn } from "lucide-react";

const actionIcons: Record<string, React.ReactNode> = {
  create_record: <Plus className="h-3.5 w-3.5" />,
  update_record: <Pencil className="h-3.5 w-3.5" />,
  delete_record: <Trash2 className="h-3.5 w-3.5" />,
  login: <LogIn className="h-3.5 w-3.5" />,
};

const actionColors: Record<string, string> = {
  create_record: "bg-green-100 text-green-600",
  update_record: "bg-blue-100 text-blue-600",
  delete_record: "bg-red-100 text-red-600",
  login: "bg-purple-100 text-purple-600",
};

export default function ActivityPage() {
  const { data, isLoading } = trpc.activity.list.useQuery({});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Actividad del Sistema
        </h1>
        <p className="text-muted-foreground mt-1">
          Historial de acciones realizadas en ibrist
        </p>
      </div>

      {/* Activity list */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : data?.entries.length === 0 ? (
            <div className="p-12 text-center">
              <ActivityIcon className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No hay actividad registrada aún</p>
              <p className="text-xs text-muted-foreground mt-1">
                Las acciones del sistema aparecerán aquí
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {data?.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-4 p-4 hover:bg-muted/30 transition-colors"
                >
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                      actionColors[entry.action] || "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {actionIcons[entry.action] || (
                      <Database className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      {entry.details || entry.action}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{entry.userName || "Sistema"}</span>
                      <span>&middot;</span>
                      <span>
                        {new Date(entry.createdAt).toLocaleString("es-ES", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {data && data.total > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {data.total} evento{data.total !== 1 ? "s" : ""} registrado{data.total !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}
