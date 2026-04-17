import { useState, type ComponentType } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, Users, PackageSearch, Boxes, ClipboardList, AlertTriangle,
  Filter, X, RefreshCw, CheckCircle2, ChevronDown, Zap, TrendingDown, PackagePlus, BellRing,
} from "lucide-react";
import { useGetFilterOptions } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useFilters, type Granularity, type ComparisonMode } from "@/hooks/use-filters";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

function Sidebar() {
  const [location] = useLocation();

  const fillRateItems = [
    { href: "/", label: "Resumen Ejecutivo", icon: LayoutDashboard },
    { href: "/proveedores", label: "Análisis por Proveedor", icon: Users },
    { href: "/marca-conserva", label: "Marca y Conservación", icon: PackageSearch },
    { href: "/sku", label: "Detalle SKU", icon: Boxes },
  ];

  const gestionOcsItems = [
    { href: "/oc", label: "Seguimiento OCs", icon: ClipboardList },
    { href: "/oc-pendientes", label: "OCs Pendientes", icon: AlertTriangle },
  ];

  const quiebresItems = [
    { href: "/quiebres",        label: "Quiebres",          icon: TrendingDown },
    { href: "/plan-de-accion",  label: "Plan de acción",    icon: Zap },
    { href: "/alerta-servicio", label: "Alerta de Servicio", icon: BellRing },
  ];

  const sobrestockItems = [
    { href: "/sobrestock",      label: "Sobrestock",       icon: PackagePlus },
    { href: "/sobrestock-plan", label: "Plan de acción",   icon: Zap },
  ];

  const renderNavItem = (item: { href: string; label: string; icon: ComponentType<{ className?: string }> }) => {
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
  };

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border h-screen flex flex-col fixed left-0 top-0">
      <div className="px-6 py-7 border-b border-sidebar-border/60">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-primary rounded-md flex items-center justify-center shadow-sm">
            <span className="text-primary-foreground text-sm font-bold tracking-tight">G</span>
          </div>
          <h1 className="text-base font-bold text-sidebar-foreground tracking-tight">Green&amp;Co</h1>
        </div>
        <p className="text-[10px] text-muted-foreground mt-2 font-semibold tracking-widest uppercase">Demand Planning Dashboard</p>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-0.5 overflow-y-auto">
        <p className="px-3 pt-1 pb-2 text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">
          Fill Rate
        </p>
        {fillRateItems.map(renderNavItem)}

        <p className="px-3 pt-4 pb-2 text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">
          Gestión de OCs
        </p>
        {gestionOcsItems.map(renderNavItem)}

        <p className="px-3 pt-4 pb-2 text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">
          Quiebres
        </p>
        {quiebresItems.map(renderNavItem)}

        <p className="px-3 pt-4 pb-2 text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">
          Sobrestock
        </p>
        {sobrestockItems.map(renderNavItem)}
      </nav>

    </div>
  );
}

// ---------------------------------------------------------------------------
// Sync button
// ---------------------------------------------------------------------------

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
          className={`h-8 text-xs px-3 shrink-0 transition-all ${
            state === "done" ? "border-green-300 bg-green-50 text-green-700 hover:bg-green-50" :
            state === "error" ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-50" : ""
          }`}
        >
          {state === "loading" ? <RefreshCw className="w-3 h-3 mr-1.5 animate-spin" /> :
           state === "done" ? <CheckCircle2 className="w-3 h-3 mr-1.5" /> :
           <RefreshCw className="w-3 h-3 mr-1.5" />}
          {state === "loading" ? "Sincronizando..." :
           state === "done" ? `Actualizado ${lastSynced ?? ""}` :
           state === "error" ? "Error al sincronizar" : "Sincronizar"}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs max-w-56">
        Importa los datos más recientes desde Google Sheets.
      </TooltipContent>
    </Tooltip>
  );
}

// ---------------------------------------------------------------------------
// Global filter bar (two rows)
// ---------------------------------------------------------------------------

function GlobalFilters() {
  const { data: options } = useGetFilterOptions();
  const { filters, setFilter, setPeriod, resetFilters } = useFilters();

  const semanas = (options?.semanas ?? []).filter(Boolean).sort();
  const firstSemana = semanas[0] ?? "";
  const lastSemana = semanas[semanas.length - 1] ?? "";

  // Preset definitions
  const presets = [
    {
      label: "L4S",
      title: "Últimas 4 semanas",
      from: semanas.length >= 4 ? semanas[semanas.length - 4] : firstSemana,
      to: lastSemana,
    },
    {
      label: "L3M",
      title: "Últimas 3 meses (~13 semanas)",
      from: semanas.length >= 13 ? semanas[semanas.length - 13] : firstSemana,
      to: lastSemana,
    },
    {
      label: "YTD",
      title: "Acumulado anual",
      from: firstSemana,
      to: lastSemana,
    },
    {
      label: "Todo",
      title: "Período completo disponible",
      from: "",
      to: "",
    },
  ];

  const isPresetActive = (from: string, to: string) =>
    filters.semanaFrom === from && filters.semanaTo === to;

  const dimensionFiltersActive =
    (filters.proveedor || filters.marca || filters.conservacion || filters.comparisonMode !== "none");

  return (
    <div className="bg-card border-b border-border sticky top-0 z-10">
      {/* Row 1: Period controls */}
      <div className="px-5 py-2.5 flex items-center gap-3 border-b border-border/50">
        <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground shrink-0">
          <Filter className="w-3.5 h-3.5" />
          Período
        </div>

        {/* Presets */}
        <div className="flex items-center gap-1">
          {presets.map((p) => (
            <Tooltip key={p.label}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setPeriod(p.from, p.to)}
                  className={`h-7 px-2.5 rounded text-xs font-semibold transition-all ${
                    isPresetActive(p.from, p.to)
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {p.label}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">{p.title}</TooltipContent>
            </Tooltip>
          ))}
        </div>

        <div className="w-px h-5 bg-border" />

        {/* From */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-muted-foreground font-medium shrink-0">De</span>
          <Select
            value={filters.semanaFrom || "__all__"}
            onValueChange={(v) => setFilter("semanaFrom", v === "__all__" ? "" : v)}
          >
            <SelectTrigger className="h-7 text-xs bg-background w-32">
              <SelectValue placeholder="Inicio" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Inicio</SelectItem>
              {semanas.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-muted-foreground font-medium shrink-0">a</span>
          <Select
            value={filters.semanaTo || "__all__"}
            onValueChange={(v) => setFilter("semanaTo", v === "__all__" ? "" : v)}
          >
            <SelectTrigger className="h-7 text-xs bg-background w-32">
              <SelectValue placeholder="Fin" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Fin</SelectItem>
              {semanas.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="w-px h-5 bg-border" />

        {/* Granularity */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium shrink-0">Ver por</span>
          <Select
            value={filters.granularity}
            onValueChange={(v) => setFilter("granularity", v as Granularity)}
          >
            <SelectTrigger className="h-7 text-xs bg-background w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Semana</SelectItem>
              <SelectItem value="month">Mes</SelectItem>
              <SelectItem value="year">Año</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto">
          <SyncButton />
        </div>
      </div>

      {/* Row 2: Dimension filters */}
      <div className="px-5 py-2 flex items-center gap-3">
        <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground shrink-0">
          <Filter className="w-3 h-3" />
          Filtros
        </div>

        <SearchableSelect
          value={filters.proveedor || "__all__"}
          onValueChange={(v) => setFilter("proveedor", v === "__all__" ? "" : v)}
          options={options?.proveedores ?? []}
          placeholder="Todos los proveedores"
          allLabel="Todos los proveedores"
          searchPlaceholder="Buscar proveedor..."
          triggerClassName="h-7 text-xs bg-background w-52"
        />

        <SearchableSelect
          value={filters.marca || "__all__"}
          onValueChange={(v) => setFilter("marca", v === "__all__" ? "" : v)}
          options={options?.marcas ?? []}
          placeholder="Todas las marcas"
          allLabel="Todas las marcas"
          searchPlaceholder="Buscar marca..."
          triggerClassName="h-7 text-xs bg-background w-44"
        />

        <Select
          value={filters.conservacion || "__all__"}
          onValueChange={(v) => setFilter("conservacion", v === "__all__" ? "" : v)}
        >
          <SelectTrigger className="h-7 text-xs bg-background w-40">
            <SelectValue placeholder="Todas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todas las conservaciones</SelectItem>
            {(options?.conservaciones ?? []).filter(Boolean).map((opt) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="w-px h-5 bg-border" />

        {/* Comparison mode */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium shrink-0">Comparar</span>
          <Select
            value={filters.comparisonMode}
            onValueChange={(v) => setFilter("comparisonMode", v as ComparisonMode)}
          >
            <SelectTrigger className="h-7 text-xs bg-background w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sin comparación</SelectItem>
              <SelectItem value="previous_period">Período anterior</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {dimensionFiltersActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilter("proveedor", "");
              setFilter("marca", "");
              setFilter("conservacion", "");
              setFilter("comparisonMode", "none");
            }}
            className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground ml-1"
          >
            <X className="w-3 h-3 mr-1" />
            Limpiar filtros
          </Button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Minimal top bar for pages without global filters (just sync button)
// ---------------------------------------------------------------------------

function SyncOnlyBar() {
  return (
    <div className="bg-card border-b border-border sticky top-0 z-10 px-5 py-2.5 flex items-center justify-end">
      <SyncButton />
    </div>
  );
}

// ---------------------------------------------------------------------------
// AppLayout
// ---------------------------------------------------------------------------

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const hideGlobalFilters = location === "/oc" || location === "/oc-pendientes" || location === "/plan-de-accion" || location === "/quiebres" || location === "/sobrestock" || location === "/sobrestock-plan" || location === "/alerta-servicio";

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        {hideGlobalFilters ? <SyncOnlyBar /> : <GlobalFilters />}
        <main className="flex-1 p-8 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
