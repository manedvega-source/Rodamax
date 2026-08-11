import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import {
  LogOut,
  PanelLeft,
  Settings,
  User,
  DollarSign,
  TrendingUp,
  TrendingDown,
  BookOpen,
  FileText,
  Shield,
} from "lucide-react";
import { Users, ClipboardList, UserCircle } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";

const mainMenuItems = [
  { icon: ClipboardList, label: "Órdenes", path: "/orders" },
  { icon: FileText, label: "Cotizaciones", path: "/quotes" },
  { icon: Shield, label: "Garantías", path: "/warranties" },
  { icon: UserCircle, label: "Clientes", path: "/clients" },
  { icon: ShoppingCart, label: "Ventas", path: "/sales" },
];

const cashflowMenuItems = [
  { icon: DollarSign, label: "Dashboard", path: "/cashflow" },
  { icon: TrendingUp, label: "Ingresos", path: "/cashflow/incomes" },
  { icon: TrendingDown, label: "Egresos", path: "/cashflow/expenses" },
];

const adminMenuItems = [
  { icon: BookOpen, label: "Catálogos", path: "/cashflow/catalogs" },
  { icon: Boxes, label: "Cat. Servicio", path: "/service-catalogs" },
  { icon: Package, label: "Stock", path: "/stock-catalog" },
  { icon: FileText, label: "Reportes", path: "/cashflow/reports" },
  { icon: Users, label: "Usuarios", path: "/users" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 200;
const MAX_WIDTH = 360;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-8 p-8 max-w-sm w-full">
          <div className="flex flex-col items-center gap-4">
            <img
              src="/manus-storage/logo-brist_9088d3f0.png"
              alt="Brist"
              className="h-10"
            />
            <p className="text-sm text-muted-foreground text-center max-w-sm mt-2">
              Inicia sesión para acceder al sistema de control financiero.
            </p>
          </div>
          <Button
            onClick={() => startLogin()}
            size="lg"
            className="w-full"
          >
            Iniciar sesión
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const allItems = [...mainMenuItems, ...cashflowMenuItems, ...adminMenuItems];
  const activeMenuItem = allItems.find((item) => item.path === location);
  const isMobile = useIsMobile();
  const isAdmin = user?.role === "admin";
  const isMostrador = user?.role === "mostrador";
  const isTecnico = user?.role === "tecnico";

  // Técnico: solo órdenes
  const visibleMainItems = isTecnico ? mainMenuItems.filter(i => i.path === "/orders" || i.path === "/warranties") : mainMenuItems;
  // Técnico no ve flujo financiero
  const showCashflow = !isTecnico;
  // Mostrador ve Cat. Servicio y Stock pero no Catálogos financieros, Reportes ni Usuarios
  const showAdmin = isAdmin || isMostrador;
  const visibleAdminItems = isAdmin ? adminMenuItems : isMostrador ? adminMenuItems.filter(i => ["/service-catalogs", "/stock-catalog"].includes(i.path)) : [];

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft =
        sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r-0"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-16 justify-center">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <img
                  src="/manus-storage/logo-brist_9088d3f0.png"
                  alt="Brist"
                  className="h-7"
                />
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0">
            {/* Main navigation - Órdenes y Clientes */}
            <SidebarMenu className="px-2 pt-2">
            {visibleMainItems.map((item) => {
                const isActive = location === item.path || location.startsWith(item.path + "/");
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className="h-10 transition-all font-normal"
                    >
                      <item.icon className={`h-4 w-4 ${isActive ? "text-primary" : ""}`} />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>

            {/* Flujo Financiero */}
            {showCashflow && <><div className="px-4 py-2">
              <Separator />
              {!isCollapsed && (
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mt-3 mb-1 px-2">
                  Flujo Financiero
                </p>
              )}
            </div>
            <SidebarMenu className="px-2">
              {cashflowMenuItems.map((item) => {
              const isActive = location === item.path;
              return (
                <SidebarMenuItem key={item.path}>
                  <SidebarMenuButton
                    isActive={isActive}
                    onClick={() => setLocation(item.path)}
                    tooltip={item.label}
                    className="h-10 transition-all font-normal"
                  >
                    <item.icon
                      className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
                    />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
            </SidebarMenu></>}

            {/* Admin-only items */}
            {showAdmin && visibleAdminItems.length > 0 && (
              <>
                <div className="px-4 py-2">
                  <Separator />
                  {!isCollapsed && (
                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mt-3 mb-1 px-2">
                      Administración
                    </p>
                  )}
                </div>
                <SidebarMenu className="px-2">
                  {visibleAdminItems.map((item) => {
                    const isActive = location === item.path;
                    return (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton
                          isActive={isActive}
                          onClick={() => setLocation(item.path)}
                          tooltip={item.label}
                          className="h-10 transition-all font-normal"
                        >
                          <item.icon
                            className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
                          />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </>
            )}

            {/* Settings at bottom */}
            <div className="px-4 py-2 mt-auto">
              <Separator />
            </div>
            <SidebarMenu className="px-2 pb-2">
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={location === "/settings"}
                  onClick={() => setLocation("/settings")}
                  tooltip="Configuración"
                  className="h-10 transition-all font-normal"
                >
                  <Settings
                    className={`h-4 w-4 ${location === "/settings" ? "text-primary" : ""}`}
                  />
                  <span>Configuración</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-9 w-9 border shrink-0">
                    <AvatarFallback className="text-xs font-medium bg-primary/10 text-primary">
                      {user?.name?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium truncate leading-none">
                      {user?.name || "Usuario"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-1.5">
                      {user?.email || ""}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem
                  onClick={() => setLocation("/settings")}
                  className="cursor-pointer"
                >
                  <User className="mr-2 h-4 w-4" />
                  <span>Mi perfil</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Cerrar sesión</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset>
        {isMobile && (
          <div className="flex border-b h-14 items-center justify-between bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
              <img
                src="/manus-storage/logo-brist_9088d3f0.png"
                alt="Brist"
                className="h-6"
              />
            </div>
          </div>
        )}
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
    </>
  );
}
import { Boxes } from "lucide-react";
import { ShoppingCart, Package } from "lucide-react";
