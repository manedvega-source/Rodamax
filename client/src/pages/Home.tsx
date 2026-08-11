import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { startLogin } from "@/const";

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="w-full border-b border-border/50 bg-white/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <img
            src="/manus-storage/logo-brist_9088d3f0.png"
            alt="Brist"
            className="h-8"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => startLogin()}
            className="text-sm"
          >
            Iniciar sesión
          </Button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-lg text-center space-y-8">
          <img
            src="/manus-storage/logo-brist_9088d3f0.png"
            alt="Brist"
            className="h-12 mx-auto"
          />
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Control de flujo financiero
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Gestiona ingresos, egresos y reportes de tu negocio de forma simple y organizada.
            </p>
          </div>
          <Button
            size="lg"
            onClick={() => startLogin()}
            className="px-8"
          >
            Acceder al sistema
          </Button>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 text-center">
        <p className="text-xs text-muted-foreground">
          Brist &mdash; Sistema de control interno
        </p>
      </footer>
    </div>
  );
}
