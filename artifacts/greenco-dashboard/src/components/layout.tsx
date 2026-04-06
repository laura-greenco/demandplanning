import { useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, PackageSearch, Boxes, Filter, X, RefreshCw, CheckCircle2 } from "lucide-react";
import { useGetFilterOptions } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useFilters } from "@/hooks/use-filters";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

function Sidebar() {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Resumen Ejecutivo", icon: LayoutDashboard },
    { href: "/proveedores", label: "Análisis por Proveedor", icon: Users },
    { href: "/marca-conserva", label: "Marca y Conservación", icon: PackageSearch },
    { href: "/sku", label: "Detalle SKU", icon: Boxes },
  ];

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border h-screen flex flex-col fixed left-0 top-0">
      <div className="px-6 py-7 border-b border-sidebar-border/60">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-primary rounded-md flex items-center justify-center shadow-sm">
            <span className="text-primary-foreground text-sm font-bold tracking-tight">G</span>
          </div>
          <h1 className="text-base font-bold text-sidebar-foreground tracking-tight">Green&amp;Co</h1>
        </div>
        <p className="text-[10px] text-muted-foreground mt-2 font-semibold tracking-widest uppercase">Fill Rate Dashboard</p>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-all text-sm font-medium ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-sidebar-border/60">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center text-xs font-bold text-primary">
            MP
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-sidebar-foreground truncate">Matías Paz</span>
            <span className="text-xs text-muted-foreground">Green&amp;Co HQ</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SyncButton() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [lastSynced, setLastSynced] = useState<string | null>(null);

  const handleSync = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/dashboard/sync", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLastSynced(new Date(data.syncedAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }));
      await queryClient.invalidateQueries();
      setState("done");
      setTimeout(() => setState("idle"), 4000);
    } catch {
      setState("error");
      setTimeout(() => setState("idle"), 4000);
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSync}
          disabled={state === "loading"}
          className={`ml-auto h-8 text-xs px-3 shrink-0 transition-all ${
            state === "done"
              ? "border-green-300 bg-green-50 text-green-700 hover:bg-green-50"
              : state === "error"
              ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-50"
              : ""
          }`}
        >
          {state === "loading" ? (
            <RefreshCw className="w-3 h-3 mr-1.5 animate-spin" />
          ) : state === "done" ? (
            <CheckCircle2 className="w-3 h-3 mr-1.5" />
          ) : (
            <RefreshCw className="w-3 h-3 mr-1.5" />
          )}
          {state === "loading"
            ? "Sincronizando..."
            : state === "done"
            ? `Actualizado ${lastSynced ?? ""}`
            : state === "error"
            ? "Error al sincronizar"
            : "Sincronizar datos"}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs max-w-56">
        Importa los datos más recientes desde Google Sheets y actualiza el dashboard.
      </TooltipContent>
    </Tooltip>
  );
}

function GlobalFilters() {
  const { data: options } = useGetFilterOptions();
  const { filters, setFilter, resetFilters } = useFilters();

  const activeFiltersCount = Object.values(filters).filter(Boolean).length;

  return (
    <div className="bg-card border-b border-border sticky top-0 z-10 px-6 py-3 flex items-center gap-4">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mr-1 shrink-0">
        <Filter className="w-3.5 h-3.5" />
        Filtros
      </div>

      <div className="w-52">
        <Select value={filters.proveedor || "all"} onValueChange={(val) => setFilter("proveedor", val === "all" ? "" : val)}>
          <SelectTrigger className="h-8 text-xs bg-background">
            <SelectValue placeholder="Proveedor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proveedores</SelectItem>
            {options?.proveedores?.filter(Boolean).map((opt) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-36">
        <Select value={filters.semana || "all"} onValueChange={(val) => setFilter("semana", val === "all" ? "" : val)}>
          <SelectTrigger className="h-8 text-xs bg-background">
            <SelectValue placeholder="Semana" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las semanas</SelectItem>
            {options?.semanas?.filter(Boolean).map((opt) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-44">
        <Select value={filters.marca || "all"} onValueChange={(val) => setFilter("marca", val === "all" ? "" : val)}>
          <SelectTrigger className="h-8 text-xs bg-background">
            <SelectValue placeholder="Marca" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las marcas</SelectItem>
            {options?.marcas?.filter(Boolean).map((opt) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-40">
        <Select value={filters.conservacion || "all"} onValueChange={(val) => setFilter("conservacion", val === "all" ? "" : val)}>
          <SelectTrigger className="h-8 text-xs bg-background">
            <SelectValue placeholder="Conservación" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las conservaciones</SelectItem>
            {options?.conservaciones?.filter(Boolean).map((opt) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {activeFiltersCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={resetFilters}
          className="h-8 text-xs px-2.5 text-muted-foreground hover:text-foreground ml-1"
        >
          <X className="w-3 h-3 mr-1" />
          Limpiar
          <Badge variant="secondary" className="ml-1.5 rounded-sm px-1 py-0 text-[10px] h-4">
            {activeFiltersCount}
          </Badge>
        </Button>
      )}

      <SyncButton />
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <GlobalFilters />
        <main className="flex-1 p-8 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
