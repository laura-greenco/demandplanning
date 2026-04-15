import { useState, useMemo } from "react";
import { useGetOcPendientesTable } from "@workspace/api-client-react";
import type { OcPendientesTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart, Bell, Clock, BarChart3,
  Package, AlertTriangle, Info,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";
import { diasHabiles, parseDate } from "@/lib/dias-habiles";
import {
  EMITIR_OC_ARTICULOS,
  ACTUALIZAR_LT_PROVEEDORES,
  AJUSTAR_SS_ARTICULOS,
  type EmitirOcArticulo,
  type LtBadge,
} from "@/lib/plan-de-accion-data";

// ---------------------------------------------------------------------------
// Types & constants
// ---------------------------------------------------------------------------

type Tab = "emitir" | "reclamar" | "lead-time" | "stock-seguridad";

const CATEGORY_COLORS: Record<string, string> = {
  A: "bg-red-100 text-red-700 border-red-200",
  B: "bg-amber-100 text-amber-700 border-amber-200",
  C: "bg-blue-100 text-blue-700 border-blue-200",
  D: "bg-slate-100 text-slate-600 border-slate-200",
};

const TAB_META: Record<Tab, { label: string; icon: React.ElementType; color: string; activeClass: string }> = {
  emitir: {
    label: "Emitir OC",
    icon: ShoppingCart,
    color: "text-blue-700",
    activeClass: "bg-blue-600 text-white border-blue-600 shadow-md",
  },
  reclamar: {
    label: "Reclamar entrega",
    icon: Bell,
    color: "text-red-700",
    activeClass: "bg-red-600 text-white border-red-600 shadow-md",
  },
  "lead-time": {
    label: "Actualizar lead time",
    icon: Clock,
    color: "text-amber-700",
    activeClass: "bg-amber-500 text-white border-amber-500 shadow-md",
  },
  "stock-seguridad": {
    label: "Ajustar stock de seguridad",
    icon: BarChart3,
    color: "text-emerald-700",
    activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-md",
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function catBadge(cat: string) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${CATEGORY_COLORS[cat] ?? "bg-muted text-muted-foreground"}`}>
      {cat}
    </span>
  );
}

function ltBadgeEl(badge: LtBadge) {
  const cls =
    badge === "ACTUALIZAR" ? "bg-red-100 text-red-700 border-red-200" :
    badge === "MONITOREAR" ? "bg-amber-100 text-amber-700 border-amber-200" :
    "bg-green-100 text-green-700 border-green-200";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${cls}`}>
      {badge}
    </span>
  );
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

function KpiCard({ title, value, sub }: { title: string; value: string | number; sub?: string }) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">{title}</p>
        <p className="text-2xl font-bold tracking-tight leading-none">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1.5 leading-snug">{sub}</p>}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Section: Emitir OC
// ---------------------------------------------------------------------------

function EmitirOcSection({
  catFilter,
  proveedorFilter,
}: {
  catFilter: string;
  proveedorFilter: string;
}) {
  const filtered = EMITIR_OC_ARTICULOS.filter((a) => {
    if (catFilter && a.categoria !== catFilter) return false;
    if (proveedorFilter && a.proveedor !== proveedorFilter) return false;
    return true;
  });

  const grouped: Record<string, EmitirOcArticulo[]> = {};
  for (const a of filtered) {
    if (!grouped[a.proveedorKey]) grouped[a.proveedorKey] = [];
    grouped[a.proveedorKey].push(a);
  }

  if (Object.keys(grouped).length === 0) return <EmptyState />;

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([prov, arts]) => (
        <Card key={prov} className="shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-blue-600" />
              <span className="font-semibold text-sm">{prov}</span>
            </div>
            <span className="text-xs text-muted-foreground">{arts.length} {arts.length === 1 ? "artículo" : "artículos"} · 1 OC</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[700px]">
              <thead className="bg-muted/30 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Código</th>
                  <th className="text-left px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Descripción</th>
                  <th className="text-center px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Cat.</th>
                  <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Días quiebre</th>
                  <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Vta/sem</th>
                  <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">LT (días háb.)</th>
                  <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">SS</th>
                  <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Cantidad a pedir</th>
                </tr>
              </thead>
              <tbody>
                {arts.map((a) => (
                  <tr key={a.codModelo} className="border-t border-border hover:bg-muted/10 transition-colors">
                    <td className="px-4 py-3 font-mono font-medium">{a.codModelo}</td>
                    <td className="px-3 py-3 max-w-[180px] truncate" title={a.descripcion}>{a.descripcion}</td>
                    <td className="px-3 py-3 text-center">{catBadge(a.categoria)}</td>
                    <td className={`px-3 py-3 text-right font-bold ${a.diasEnQuiebre >= 7 ? "text-red-600" : a.diasEnQuiebre >= 3 ? "text-amber-600" : "text-foreground"}`}>
                      {a.diasEnQuiebre}d
                    </td>
                    <td className="px-3 py-3 text-right">{formatNumber(a.vtaSemanal)}</td>
                    <td className="px-3 py-3 text-right">{a.leadTimeHabiles}</td>
                    <td className="px-3 py-3 text-right">{formatNumber(a.stockSeguridad)}</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700">
                      {formatNumber(a.cantidadSugerida)}
                      <div className="text-[10px] font-normal text-muted-foreground">
                        ({formatNumber(a.vtaSemanal)} × {a.leadTimeHabiles}/5 + {formatNumber(a.stockSeguridad)})
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-border bg-muted/20">
                <tr>
                  <td colSpan={7} className="px-4 py-2.5 text-xs font-bold text-muted-foreground uppercase tracking-wide">
                    Total OC
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-sm text-blue-700">
                    {formatNumber(arts.reduce((s, a) => s + a.cantidadSugerida, 0))} u
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="px-5 py-2.5 bg-blue-50/50 border-t border-blue-100 text-[11px] text-blue-700 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            Fórmula: <span className="font-mono">cantidad = (vta_semanal × lead_time_hábiles / 5) + stock_seguridad</span>
          </div>
        </Card>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section: Reclamar entrega
// ---------------------------------------------------------------------------

interface ReclamarRow extends OcPendientesTableRow {
  diasDelay: number;
}

function ReclamarSection({
  proveedorFilter,
  tableData,
  isLoading,
  today,
}: {
  proveedorFilter: string;
  tableData: OcPendientesTableRow[] | undefined;
  isLoading: boolean;
  today: Date;
}) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
      </div>
    );
  }

  const rows: ReclamarRow[] = (tableData ?? [])
    .map((row) => ({
      ...row,
      diasDelay: diasHabiles(parseDate(row.fechaEntrega ?? ""), today),
    }))
    .filter((row) => {
      if (proveedorFilter && row.proveedor !== proveedorFilter) return false;
      return true;
    })
    .sort((a, b) => b.diasDelay - a.diasDelay);

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-muted/10 py-20 text-center">
        <Bell className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm font-semibold text-foreground mb-1">Sin OCs vencidas</p>
        <p className="text-xs text-muted-foreground max-w-xs mx-auto">
          No hay órdenes de compra pendientes con fecha de entrega vencida en este momento.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <Card key={i} className="shadow-sm overflow-hidden">
          <CardContent className="p-0">
            <div className="flex items-start gap-4 p-5">
              <div className="w-32 shrink-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">OC</p>
                <p className="font-mono font-bold text-sm">{row.oc || "—"}</p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{row.proveedor || "—"}</p>
                {row.marca && <p className="text-xs text-muted-foreground mt-0.5">{row.marca}</p>}
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">Demora</p>
                <p className={`text-2xl font-bold ${row.diasDelay > 20 ? "text-red-600" : row.diasDelay > 10 ? "text-amber-600" : "text-foreground"}`}>
                  {row.diasDelay}
                  <span className="text-sm font-normal text-muted-foreground ml-1">días háb.</span>
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">Pendiente</p>
                <p className="text-lg font-bold text-red-700">{formatNumber(Math.round(row.pendienteUnidades))} u</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">F. entrega</p>
                <p className="text-sm font-medium">{row.fechaEntrega || "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
      <div className="flex items-start gap-2 rounded-lg bg-muted/30 border border-border px-4 py-3 text-xs text-muted-foreground">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>El reclamo aplica a la OC completa, no a artículos individuales. La demora se calcula en días hábiles (lun–vie, excluyendo feriados AR 2026) desde la fecha de entrega comprometida hasta hoy.</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section: Actualizar lead time
// ---------------------------------------------------------------------------

function ActualizarLtSection({
  catFilter,
  proveedorFilter,
}: {
  catFilter: string;
  proveedorFilter: string;
}) {
  const filtered = ACTUALIZAR_LT_PROVEEDORES.filter((p) => {
    if (catFilter && p.categoria !== catFilter) return false;
    if (proveedorFilter && p.proveedor !== proveedorFilter) return false;
    return true;
  });

  if (filtered.length === 0) return <EmptyState />;

  return (
    <div className="space-y-4">
      {filtered.map((p) => (
        <Card key={p.proveedor} className="shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="font-semibold text-sm">{p.proveedor}</span>
              {catBadge(p.categoria)}
              {ltBadgeEl(p.badge)}
            </div>
            <div className="text-right text-xs text-muted-foreground">
              LT actual: <span className="font-bold text-foreground">{p.ltActualHabiles} días háb.</span>
              {p.ltSugerido !== null && (
                <span className="ml-3 text-red-700 font-bold">→ Sugerido: {p.ltSugerido} días háb.</span>
              )}
            </div>
          </div>
          <CardContent className="p-5">
            <div className="flex items-center gap-6 mb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">% entregas tardías</p>
                <p className={`text-3xl font-bold ${p.pctTardio >= 0.6 ? "text-red-600" : p.pctTardio >= 0.3 ? "text-amber-600" : "text-green-600"}`}>
                  {(p.pctTardio * 100).toFixed(0)}%
                </p>
                <p className="text-xs text-muted-foreground">en últimas 8 recepciones</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">LT real promedio</p>
                <p className="text-3xl font-bold">{p.avgRealLtHabiles.toFixed(1)}</p>
                <p className="text-xs text-muted-foreground">días hábiles</p>
              </div>
              {p.ltSugerido !== null && (
                <div className="ml-auto bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-red-600 mb-0.5">Acción requerida</p>
                  <p className="text-xs text-red-700">
                    Actualizar LT de <span className="font-bold">{p.ltActualHabiles}</span> a{" "}
                    <span className="font-bold">{p.ltSugerido} días hábiles</span>
                    <br />
                    <span className="font-mono text-[10px]">ceil({p.avgRealLtHabiles.toFixed(1)}) = {p.ltSugerido}</span>
                  </p>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[600px]">
                <thead className="bg-muted/30 border-b border-border">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Fecha OC</th>
                    <th className="text-left px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Fecha recepción</th>
                    <th className="text-right px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wider">LT comprometido</th>
                    <th className="text-right px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wider">LT real (días háb.)</th>
                    <th className="text-center px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {p.recepciones.map((r, i) => (
                    <tr key={i} className={`border-t border-border ${r.tardio ? "bg-red-50/30" : ""} hover:bg-muted/10 transition-colors`}>
                      <td className="px-3 py-2">{r.fechaOc}</td>
                      <td className="px-3 py-2">{r.fechaEntrega}</td>
                      <td className="px-3 py-2 text-right">{r.ltComprometidoHabiles} días háb.</td>
                      <td className={`px-3 py-2 text-right font-bold ${r.tardio ? "text-red-600" : "text-green-700"}`}>
                        {r.ltRealHabiles} días háb.
                      </td>
                      <td className="px-3 py-2 text-center">
                        {r.tardio ? (
                          <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                            <AlertTriangle className="w-3 h-3" />Tardío
                          </span>
                        ) : (
                          <span className="text-green-700 font-semibold">A tiempo</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-start gap-2 text-[11px] text-muted-foreground">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>LT real = días hábiles entre fecha OC y fecha recepción, calculado con diasHabiles(). ACTUALIZAR: ≥60% tardías. MONITOREAR: 30–59%. PUNTUAL: &lt;30%. LT sugerido = ceil(promedio_real) solo para ACTUALIZAR.</span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section: Ajustar stock de seguridad
// ---------------------------------------------------------------------------

function AjustarSsSection({
  catFilter,
  proveedorFilter,
}: {
  catFilter: string;
  proveedorFilter: string;
}) {
  const filtered = AJUSTAR_SS_ARTICULOS.filter((a) => {
    if (catFilter && a.categoria !== catFilter) return false;
    if (proveedorFilter && a.proveedor !== proveedorFilter) return false;
    return true;
  });

  if (filtered.length === 0) return <EmptyState />;

  return (
    <div className="space-y-4">
      <Card className="shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[750px]">
            <thead className="bg-muted/30 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Código</th>
                <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Descripción</th>
                <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Proveedor</th>
                <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Cat.</th>
                <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">SS actual</th>
                <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Max vta/sem (ult 4s)</th>
                <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">LT real (días háb.)</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider">SS sugerido</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const increase = a.ssSugerido > a.ssActual;
                const pctChange = ((a.ssSugerido - a.ssActual) / Math.max(a.ssActual, 1)) * 100;
                return (
                  <tr key={a.codModelo} className="border-t border-border hover:bg-muted/10 transition-colors">
                    <td className="px-4 py-3 font-mono font-medium">{a.codModelo}</td>
                    <td className="px-3 py-3 truncate max-w-[160px]" title={a.descripcion}>{a.descripcion}</td>
                    <td className="px-3 py-3 truncate max-w-[140px]" title={a.proveedor}>{a.proveedor}</td>
                    <td className="px-3 py-3 text-center">{catBadge(a.categoria)}</td>
                    <td className="px-3 py-3 text-right">{formatNumber(a.ssActual)} u</td>
                    <td className="px-3 py-3 text-right">{formatNumber(a.maxVtaSemanalUlt4)}</td>
                    <td className="px-3 py-3 text-right">{a.leadTimeRealHabiles.toFixed(1)}</td>
                    <td className="px-4 py-3 text-right">
                      <p className={`font-bold text-sm ${increase ? "text-emerald-700" : "text-amber-700"}`}>
                        {formatNumber(a.ssSugerido)} u
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {increase ? "+" : ""}{pctChange.toFixed(0)}% vs actual
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground">
                        ({formatNumber(a.maxVtaSemanalUlt4)} × {a.leadTimeRealHabiles.toFixed(1)}/5)
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 bg-emerald-50/50 border-t border-emerald-100 text-[11px] text-emerald-800 flex items-start gap-2">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Fórmula: <span className="font-mono">SS_sugerido = max_venta_semanal_últimas_4_semanas × lead_time_real_hábiles / 5</span>
            {" "}— LT real derivado de diasHabiles(fechaOc, fechaEntrega) en las últimas 8 recepciones.
            Editá el SS en la planilla de parámetros del sistema.
          </span>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

function EmptyState() {
  return (
    <div className="py-20 text-center text-muted-foreground">
      <Package className="w-10 h-10 mx-auto mb-3 opacity-40" />
      <p className="text-sm font-medium">Sin artículos que coincidan con los filtros</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function PlanDeAccion() {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [activeTab, setActiveTab] = useState<Tab>("emitir");
  const [catFilter, setCatFilter] = useState("");
  const [proveedorFilter, setProveedorFilter] = useState("");

  const { data: reclamarData, isLoading: isReclamarLoading } = useGetOcPendientesTable();

  const overdueReclamar = useMemo(
    () => (reclamarData ?? []).filter((row) => {
      const d = parseDate(row.fechaEntrega ?? "");
      return d < today;
    }),
    [reclamarData, today],
  );

  const reclamarCount = overdueReclamar.length;

  const tabs: { id: Tab; count: number }[] = [
    { id: "emitir", count: EMITIR_OC_ARTICULOS.length },
    { id: "reclamar", count: reclamarCount },
    { id: "lead-time", count: ACTUALIZAR_LT_PROVEEDORES.filter((p) => p.badge === "ACTUALIZAR").length },
    { id: "stock-seguridad", count: AJUSTAR_SS_ARTICULOS.length },
  ];

  const proveedoresForTab = useMemo((): string[] => {
    if (activeTab === "emitir") {
      return [...new Set(EMITIR_OC_ARTICULOS.map((a) => a.proveedor))];
    }
    if (activeTab === "reclamar") {
      return [...new Set(overdueReclamar.map((r) => r.proveedor).filter(Boolean))];
    }
    if (activeTab === "lead-time") {
      return ACTUALIZAR_LT_PROVEEDORES.map((p) => p.proveedor);
    }
    return [...new Set(AJUSTAR_SS_ARTICULOS.map((a) => a.proveedor))];
  }, [activeTab, overdueReclamar]);

  function handleTabChange(tab: Tab) {
    setActiveTab(tab);
    setProveedorFilter("");
    setCatFilter("");
  }

  const kpis = useMemo(() => {
    if (activeTab === "emitir") {
      const arts = catFilter
        ? EMITIR_OC_ARTICULOS.filter((a) => a.categoria === catFilter)
        : EMITIR_OC_ARTICULOS;
      const provs = [...new Set(arts.map((a) => a.proveedorKey))];
      const mostUrgent = [...arts].sort((a, b) => b.diasEnQuiebre - a.diasEnQuiebre)[0];
      return [
        { title: "Artículos", value: arts.length },
        { title: "Unidades totales", value: formatNumber(arts.reduce((s, a) => s + a.cantidadSugerida, 0)) },
        { title: "Proveedores afectados", value: provs.length },
        { title: "Artículo más urgente", value: mostUrgent?.codModelo ?? "—", sub: mostUrgent ? `${mostUrgent.diasEnQuiebre} días en quiebre` : undefined },
      ];
    }
    if (activeTab === "reclamar") {
      const rows = overdueReclamar.map((r) => ({
        ...r,
        diasDelay: diasHabiles(parseDate(r.fechaEntrega ?? ""), today),
      }));
      const maxDelay = rows.length ? Math.max(...rows.map((r) => r.diasDelay)) : 0;
      const totalPendiente = rows.reduce((s, r) => s + (r.pendienteUnidades ?? 0), 0);
      const mostUrgent = [...rows].sort((a, b) => b.diasDelay - a.diasDelay)[0];
      return [
        { title: "OCs a reclamar", value: rows.length },
        { title: "Demora máxima", value: `${maxDelay} días háb.` },
        { title: "Unidades pendientes", value: formatNumber(Math.round(totalPendiente)) },
        { title: "Proveedor más urgente", value: mostUrgent?.proveedor ?? "—", sub: mostUrgent ? `${mostUrgent.diasDelay} días háb. de demora` : undefined },
      ];
    }
    if (activeTab === "lead-time") {
      const actualizar = ACTUALIZAR_LT_PROVEEDORES.filter((p) => p.badge === "ACTUALIZAR");
      const monitorear = ACTUALIZAR_LT_PROVEEDORES.filter((p) => p.badge === "MONITOREAR");
      const puntual = ACTUALIZAR_LT_PROVEEDORES.filter((p) => p.badge === "PUNTUAL");
      return [
        { title: "A actualizar", value: actualizar.length, sub: "≥60% entregas tardías" },
        { title: "A monitorear", value: monitorear.length, sub: "30–59% entregas tardías" },
        { title: "Puntuales", value: puntual.length, sub: "<30% entregas tardías" },
        { title: "Total proveedores", value: ACTUALIZAR_LT_PROVEEDORES.length, sub: "en análisis" },
      ];
    }
    const avgSsActual = AJUSTAR_SS_ARTICULOS.reduce((s, a) => s + a.ssActual, 0) / AJUSTAR_SS_ARTICULOS.length;
    const avgSsSugerido = AJUSTAR_SS_ARTICULOS.reduce((s, a) => s + a.ssSugerido, 0) / AJUSTAR_SS_ARTICULOS.length;
    return [
      { title: "Artículos", value: AJUSTAR_SS_ARTICULOS.length },
      { title: "SS promedio actual", value: `${Math.round(avgSsActual)} u` },
      { title: "SS promedio sugerido", value: `${Math.round(avgSsSugerido)} u` },
      { title: "Dónde editar", value: "Planilla de parámetros", sub: "Columna stock_seguridad" },
    ];
  }, [activeTab, catFilter, overdueReclamar, today]);

  const todayLabel = today.toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Plan de acción</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Acciones concretas para hoy — {todayLabel}
        </p>
      </div>

      {/* Action tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tabs.map(({ id, count }) => {
          const meta = TAB_META[id];
          const Icon = meta.icon;
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => handleTabChange(id)}
              className={`rounded-xl border-2 p-4 text-left transition-all ${
                isActive
                  ? meta.activeClass
                  : "bg-card border-border hover:border-muted-foreground/30 hover:shadow-sm"
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <Icon className={`w-5 h-5 ${isActive ? "opacity-90" : meta.color}`} />
                <span className={`text-2xl font-bold leading-none ${isActive ? "text-white" : "text-foreground"}`}>
                  {count}
                </span>
              </div>
              <p className={`text-sm font-semibold leading-tight ${isActive ? "text-white" : "text-foreground"}`}>
                {meta.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => (
          <KpiCard key={i} title={kpi.title} value={kpi.value} sub={kpi.sub} />
        ))}
      </div>

      {/* Filters */}
      <div className="bg-muted/20 border border-border rounded-lg px-4 py-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-muted-foreground shrink-0">Filtros</span>

        <Select value={catFilter || "__all__"} onValueChange={(v) => setCatFilter(v === "__all__" ? "" : v)}>
          <SelectTrigger className="h-7 text-xs bg-background w-36">
            <SelectValue placeholder="Categoría" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todas las cat.</SelectItem>
            {["A", "B", "C", "D"].map((c) => (
              <SelectItem key={c} value={c}>Categoría {c}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={proveedorFilter || "__all__"} onValueChange={(v) => setProveedorFilter(v === "__all__" ? "" : v)}>
          <SelectTrigger className="h-7 text-xs bg-background w-52">
            <SelectValue placeholder="Todos los proveedores" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos los proveedores</SelectItem>
            {proveedoresForTab.map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {activeTab === "reclamar" && catFilter && (
          <span className="text-[11px] text-muted-foreground italic">El filtro de categoría no aplica a OCs (dato no disponible)</span>
        )}
      </div>

      {/* Content */}
      {activeTab === "emitir" && (
        <EmitirOcSection catFilter={catFilter} proveedorFilter={proveedorFilter} />
      )}
      {activeTab === "reclamar" && (
        <ReclamarSection
          proveedorFilter={proveedorFilter}
          tableData={overdueReclamar}
          isLoading={isReclamarLoading}
          today={today}
        />
      )}
      {activeTab === "lead-time" && (
        <ActualizarLtSection catFilter={catFilter} proveedorFilter={proveedorFilter} />
      )}
      {activeTab === "stock-seguridad" && (
        <AjustarSsSection catFilter={catFilter} proveedorFilter={proveedorFilter} />
      )}
    </div>
  );
}
