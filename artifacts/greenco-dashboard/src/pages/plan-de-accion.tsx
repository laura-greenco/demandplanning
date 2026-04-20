import { useState, useMemo, useEffect } from "react";
import {
  useGetQuiebresSummary,
  useGetQuiebresTable,
  useGetQuiebresFilters,
} from "@workspace/api-client-react";
import type { QuiebresTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart, Bell, Clock, BarChart3,
  Package, AlertTriangle, TrendingDown,
  Check, ChevronsUpDown, Ban, Download,
  Loader2, ArrowRight,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACCION_STYLE: Record<string, { bg: string; text: string; border: string; label: string }> = {
  EMITIR_OC: {
    bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", label: "Emitir OC",
  },
  RECLAMAR_ENTREGA: {
    bg: "bg-red-50", text: "text-red-700", border: "border-red-200", label: "Reclamar entrega",
  },
  MONITOREAR: {
    bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", label: "Monitorear",
  },
  BLOQUEAR_CATALOGO: {
    bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-200", label: "Bloquear catálogo",
  },
};

const CATEGORY_COLORS: Record<string, string> = {
  A:       "bg-red-100 text-red-700 border-red-200",
  A_monto: "bg-red-100 text-red-700 border-red-200",
  B:       "bg-amber-100 text-amber-700 border-amber-200",
  B_monto: "bg-amber-100 text-amber-700 border-amber-200",
  C:       "bg-blue-100 text-blue-700 border-blue-200",
  C_monto: "bg-blue-100 text-blue-700 border-blue-200",
  D:       "bg-slate-100 text-slate-600 border-slate-200",
  D_monto: "bg-slate-100 text-slate-600 border-slate-200",
};

function catLabel(cat: string) {
  return cat.replace("_monto", "");
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function accionBadge(accion: string, diasDemora?: number | null) {
  const s = ACCION_STYLE[accion] ?? {
    bg: "bg-muted", text: "text-muted-foreground", border: "border-border", label: accion,
  };
  return (
    <div className="inline-flex flex-col items-center gap-1">
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${s.bg} ${s.text} ${s.border}`}>
        {s.label}
      </span>
      {accion === "RECLAMAR_ENTREGA" && diasDemora != null && (
        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold bg-red-100 text-red-700 border border-red-300 whitespace-nowrap">
          <Clock className="w-2.5 h-2.5" />{diasDemora} {diasDemora === 1 ? "día vencido" : "días vencido"}
        </span>
      )}
    </div>
  );
}

function catBadge(cat: string) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${CATEGORY_COLORS[cat] ?? "bg-muted text-muted-foreground border-border"}`}>
      {catLabel(cat)}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Lead-time alert hook
// ---------------------------------------------------------------------------

interface LtAlertRow {
  proveedor:     string;
  pctTardias:    number;
  ltRealHabAvg:  number;
  ltSugerido:    number;
  ltPactadoHab:  number;
  nRecepciones:  number;
  nTardias:      number;
  clasificacion: "ACTUALIZAR" | "MONITOREAR";
}

function useLeadTimeAlert() {
  const [actualizar, setActualizar] = useState<LtAlertRow[]>([]);
  const [monitorear, setMonitorear] = useState<LtAlertRow[]>([]);
  const [hasData, setHasData]       = useState(false);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/plan/lead-time-alert")
      .then((r) => r.json())
      .then((d) => {
        setActualizar(d.actualizar ?? []);
        setMonitorear(d.monitorear ?? []);
        setHasData(d.hasData ?? false);
      })
      .catch(() => setError("No se pudo cargar los datos de lead time"))
      .finally(() => setLoading(false));
  }, []);

  return { actualizar, monitorear, hasData, loading, error };
}

// ---------------------------------------------------------------------------
// Lead-time table (shared between ACTUALIZAR and MONITOREAR)
// ---------------------------------------------------------------------------

function LtTable({ rows, tier }: { rows: LtAlertRow[]; tier: "ACTUALIZAR" | "MONITOREAR" }) {
  const isActualizar = tier === "ACTUALIZAR";
  const badgeCls = isActualizar
    ? "text-amber-700 bg-amber-50 border-amber-200"
    : "text-slate-600 bg-slate-50 border-slate-200";
  const barCls   = isActualizar ? "bg-amber-400" : "bg-slate-400";
  const arrowCls = isActualizar ? "text-amber-500" : "text-slate-400";
  const ltCls    = isActualizar ? "text-amber-700 font-bold" : "text-slate-600 font-semibold";

  return (
    <Card className="shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[680px]">
          <thead className="bg-muted/30 border-b border-border">
            <tr>
              <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wide">% Tardías</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Tardías / Total</th>
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wide">LT pactado (h.h.)</th>
              <th className="text-center px-3 py-3" />
              <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wide">LT sugerido (h.h.)</th>
              <th className="text-right px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">N° recepciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const pctColor =
                row.pctTardias >= 90 ? "text-red-600 font-bold" :
                row.pctTardias >= 75 ? "text-orange-600 font-bold" :
                isActualizar         ? "text-amber-600 font-semibold" :
                                       "text-slate-600 font-semibold";
              return (
                <tr key={row.proveedor} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                  <td className="px-5 py-3 font-semibold text-foreground max-w-[220px] truncate">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wide border rounded-full px-2 py-0.5 whitespace-nowrap ${badgeCls}`}>
                        {tier}
                      </span>
                      {row.proveedor}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-muted/40 overflow-hidden">
                        <div className={`h-full rounded-full ${barCls}`} style={{ width: `${Math.min(row.pctTardias, 100)}%` }} />
                      </div>
                      <span className={pctColor}>{row.pctTardias}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">
                    {row.nTardias} / {row.nRecepciones}
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">
                    {row.ltPactadoHab > 0 ? `${row.ltPactadoHab} d` : "—"}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <ArrowRight className={`w-3.5 h-3.5 mx-auto ${arrowCls}`} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={`text-sm ${ltCls}`}>{row.ltSugerido} d</span>
                  </td>
                  <td className="px-5 py-3 text-right text-muted-foreground">{row.nRecepciones}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Lead-time alert section
// ---------------------------------------------------------------------------

function LeadTimeAlertSection() {
  const { actualizar, monitorear, hasData, loading, error } = useLeadTimeAlert();

  return (
    <div className="space-y-6">
      {/* Section header */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-amber-100 text-amber-700">
          <Clock className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">Lead time por proveedor</h2>
          <p className="text-xs text-muted-foreground">
            Basado en las últimas 8 recepciones · días hábiles (excluye fines de semana y feriados AR)
          </p>
        </div>
        {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground ml-auto" />}
        {!loading && !error && hasData && (
          <span className="ml-auto text-xs text-muted-foreground">
            {actualizar.length + monitorear.length} proveedor{actualizar.length + monitorear.length !== 1 ? "es" : ""} · datos reales
          </span>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>
      )}

      {/* No data */}
      {!loading && !error && !hasData && (
        <div className="rounded-lg border border-border bg-muted/10 py-12 text-center">
          <Clock className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-sm font-semibold text-foreground mb-1">Sin recepciones registradas</p>
          <p className="text-xs text-muted-foreground max-w-xs mx-auto">
            Sincronizá la hoja "recepciones" para calcular el cumplimiento de lead times por proveedor.
          </p>
        </div>
      )}

      {/* All good */}
      {!loading && !error && hasData && actualizar.length === 0 && monitorear.length === 0 && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-emerald-700" />
          </div>
          <div>
            <p className="text-sm font-bold text-emerald-800">Lead times bajo control</p>
            <p className="text-xs text-emerald-700">Ningún proveedor supera el 30% de entregas tardías.</p>
          </div>
        </div>
      )}

      {/* ACTUALIZAR block — ≥ 60% */}
      {!loading && !error && actualizar.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3 py-1">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              ACTUALIZAR · ≥ 60% tardías
            </span>
            <span className="text-xs text-muted-foreground">
              {actualizar.length} proveedor{actualizar.length !== 1 ? "es" : ""} — requieren actualizar su LT en el sistema
            </span>
          </div>
          <LtTable rows={actualizar} tier="ACTUALIZAR" />
        </div>
      )}

      {/* MONITOREAR block — 30–60% */}
      {!loading && !error && monitorear.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600 bg-slate-50 border border-slate-200 rounded-full px-3 py-1">
              <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
              MONITOREAR · 30–60% tardías
            </span>
            <span className="text-xs text-muted-foreground">
              {monitorear.length} proveedor{monitorear.length !== 1 ? "es" : ""} — seguimiento, sin acción inmediata
            </span>
          </div>
          <LtTable rows={monitorear} tier="MONITOREAR" />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Action stat card
// ---------------------------------------------------------------------------

function ActionCard({
  icon: Icon,
  label,
  count,
  colorIcon,
  colorCount,
  colorBorder,
  loading,
  isSelected,
  filteredCount,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  count: number;
  colorIcon: string;
  colorCount: string;
  colorBorder: string;
  loading: boolean;
  isSelected: boolean;
  filteredCount?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={count === 0}
      className={`w-full text-left rounded-xl overflow-hidden transition-all ${
        count === 0
          ? "opacity-40 cursor-not-allowed"
          : isSelected
            ? `border-2 ${colorBorder} shadow-md ring-2 ring-offset-1 ${colorBorder.replace("border-", "ring-")}`
            : "border border-border shadow-sm hover:shadow-md hover:border-muted-foreground/30 cursor-pointer"
      }`}
    >
      <div className="bg-card p-5 flex items-center gap-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${colorIcon} ${isSelected ? "scale-110" : ""} transition-transform`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">{label}</p>
          {loading
            ? <Skeleton className="h-7 w-12" />
            : <p className={`text-2xl font-bold tracking-tight leading-none ${colorCount}`}>{formatNumber(count)}</p>
          }
          <p className="text-[11px] text-muted-foreground mt-0.5">artículos</p>
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Provider block
// ---------------------------------------------------------------------------

function ProviderBlock({ proveedor, rows }: { proveedor: string; rows: QuiebresTableRow[] }) {
  const totalUnidades = rows.reduce((s, r) => s + r.cantidadAPedir, 0);
  const emitir        = rows.filter((r) => r.accionSugerida === "EMITIR_OC").length;
  const reclamar      = rows.filter((r) => r.accionSugerida === "RECLAMAR_ENTREGA").length;
  const bloquear      = rows.filter((r) => r.accionSugerida === "BLOQUEAR_CATALOGO").length;

  return (
    <Card className="shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 bg-muted/30 border-b border-border">
        <div className="flex items-center gap-3 flex-wrap">
          <p className="font-bold text-sm text-foreground">{proveedor}</p>
          <span className="text-[11px] text-muted-foreground font-medium">
            {rows.length} {rows.length === 1 ? "artículo" : "artículos"}
          </span>
          {reclamar > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
              <Bell className="w-3 h-3" />{reclamar} reclamar
            </span>
          )}
          {emitir > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
              <ShoppingCart className="w-3 h-3" />{emitir} emitir OC
            </span>
          )}
          {bloquear > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-2 py-0.5">
              <Ban className="w-3 h-3" />{bloquear} bloquear
            </span>
          )}
        </div>
        <div className="text-right shrink-0 ml-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Total a pedir</p>
          <p className="text-base font-bold text-foreground">{formatNumber(Math.round(totalUnidades))} u</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[750px]">
          <thead className="bg-muted/20 border-b border-border">
            <tr>
              <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Cód. Modelo</th>
              <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Descripción</th>
              <th className="text-center px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Cat.</th>
              <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Vta. Semanal</th>
              <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">LT (días)</th>
              <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Stock Seg.</th>
              <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Pend. OC</th>
              <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">A Pedir</th>
              <th className="text-center px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Acción</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const accionStyle = ACCION_STYLE[row.accionSugerida];
              const rowBg =
                row.accionSugerida === "RECLAMAR_ENTREGA" ? "bg-red-50/30" :
                row.accionSugerida === "EMITIR_OC"        ? "bg-blue-50/20" : "";
              return (
                <tr key={i} className={`border-t border-border hover:bg-muted/10 transition-colors ${rowBg}`}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-foreground">{row.codModelo}</td>
                  <td className="px-4 py-2.5 text-foreground max-w-[200px] truncate" title={row.descripcion}>{row.descripcion || "—"}</td>
                  <td className="px-4 py-2.5 text-center">{row.categoria ? catBadge(row.categoria) : "—"}</td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">{formatNumber(Math.round(row.ventaSemanal))} u</td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">{row.leadTimeDias}</td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">{formatNumber(Math.round(row.stockSeguridad))}</td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">{formatNumber(Math.round(row.cantidadPendienteOc))}</td>
                  <td className={`px-4 py-2.5 text-right font-bold ${accionStyle ? accionStyle.text : "text-foreground"}`}>
                    {formatNumber(Math.round(row.cantidadAPedir))} u
                  </td>
                  <td className="px-4 py-2.5 text-center">{accionBadge(row.accionSugerida, row.diasDemora)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-border bg-muted/20">
            <tr>
              <td colSpan={7} className="px-4 py-2.5 text-xs font-semibold text-muted-foreground text-right uppercase tracking-wide">Total</td>
              <td className="px-4 py-2.5 text-right font-bold text-foreground text-sm">{formatNumber(Math.round(totalUnidades))} u</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// CSV export helper
// ---------------------------------------------------------------------------

function buildCsv(rows: QuiebresTableRow[]): string {
  const header = [
    "Proveedor", "Cód. Modelo", "Descripción", "Categoría",
    "Vta. Semanal (u)", "Lead Time (días)", "Stock Seguridad",
    "Stock Máximo", "Pend. OC", "A Pedir (u)", "Acción", "Días Demora",
  ];

  const accionLabel: Record<string, string> = {
    EMITIR_OC:        "Emitir OC",
    RECLAMAR_ENTREGA: "Reclamar entrega",
    ACTUALIZAR_LT:    "Actualizar LT",
    AJUSTAR_SS:       "Ajustar SS",
    BLOQUEAR_CATALOGO:"Bloquear catálogo",
  };

  const escape = (v: string | number | null | undefined): string => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };

  const lines = rows.map((r) => [
    r.proveedor,
    r.codModelo,
    r.descripcion,
    r.categoria,
    Math.round(r.ventaSemanal),
    r.leadTimeDias,
    Math.round(r.stockSeguridad),
    Math.round(r.stockMaximo),
    Math.round(r.cantidadPendienteOc),
    Math.round(r.cantidadAPedir),
    accionLabel[r.accionSugerida] ?? r.accionSugerida,
    r.diasDemora ?? "",
  ].map(escape).join(","));

  return [header.map(escape).join(","), ...lines].join("\r\n");
}

function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Tab: Abastecimiento (stock-driven actions)
// ---------------------------------------------------------------------------

function AbastecimientoTab() {
  const [proveedorFilter, setProveedorFilter] = useState("__all__");
  const [categoriaFilter, setCategoriaFilter] = useState("__all__");
  const [accionFilter, setAccionFilter]       = useState<string | null>(null);
  const [proveedorOpen, setProveedorOpen]     = useState(false);

  const { data: summary, isLoading: isSummaryLoading } = useGetQuiebresSummary();
  const { data: tableRows, isLoading: isTableLoading }  = useGetQuiebresTable();
  const { data: filters }                                = useGetQuiebresFilters();

  const hasData   = summary?.hasData ?? false;
  const isLoading = isSummaryLoading || isTableLoading;

  const toggleAccion = (key: string) =>
    setAccionFilter((prev) => (prev === key ? null : key));

  const filteredRows = useMemo(() => {
    if (!tableRows) return [];
    return tableRows.filter((r) => {
      if (proveedorFilter !== "__all__" && r.proveedor !== proveedorFilter) return false;
      if (categoriaFilter !== "__all__" && r.categoria !== categoriaFilter) return false;
      if (accionFilter !== null && r.accionSugerida !== accionFilter) return false;
      return true;
    });
  }, [tableRows, proveedorFilter, categoriaFilter, accionFilter]);

  const groupedByProveedor = useMemo(() => {
    const map = new Map<string, QuiebresTableRow[]>();
    for (const row of filteredRows) {
      const key = row.proveedor || "Sin proveedor";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    }
    return [...map.entries()].map(([proveedor, rows]) => ({ proveedor, rows }));
  }, [filteredRows]);

  const filteredUnidades = filteredRows.reduce((s, r) => s + r.cantidadAPedir, 0);

  return (
    <div className="space-y-6">
      {/* Action cards — clickable to filter */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <ActionCard icon={ShoppingCart} label="Emitir OC"             count={summary?.emitirOc ?? 0}           colorIcon="bg-blue-100 text-blue-700"       colorCount="text-blue-700"    colorBorder="border-blue-400"    loading={isSummaryLoading} isSelected={accionFilter === "EMITIR_OC"}          filteredCount={accionFilter === "EMITIR_OC"          ? filteredRows.length : undefined} onClick={() => toggleAccion("EMITIR_OC")} />
        <ActionCard icon={Bell}         label="Reclamar entrega"       count={summary?.reclamarEntrega ?? 0}     colorIcon="bg-red-100 text-red-700"         colorCount="text-red-700"     colorBorder="border-red-400"     loading={isSummaryLoading} isSelected={accionFilter === "RECLAMAR_ENTREGA"}    filteredCount={accionFilter === "RECLAMAR_ENTREGA"    ? filteredRows.length : undefined} onClick={() => toggleAccion("RECLAMAR_ENTREGA")} />
        <ActionCard icon={Clock}        label="Actualizar lead time"   count={summary?.actualizarLt ?? 0}       colorIcon="bg-amber-100 text-amber-700"     colorCount="text-amber-700"   colorBorder="border-amber-400"   loading={isSummaryLoading} isSelected={accionFilter === "ACTUALIZAR_LT"}       filteredCount={accionFilter === "ACTUALIZAR_LT"       ? filteredRows.length : undefined} onClick={() => toggleAccion("ACTUALIZAR_LT")} />
        <ActionCard icon={BarChart3}    label="Ajustar stock de seg."  count={summary?.ajustarSs ?? 0}          colorIcon="bg-emerald-100 text-emerald-700" colorCount="text-emerald-700" colorBorder="border-emerald-400" loading={isSummaryLoading} isSelected={accionFilter === "AJUSTAR_SS"}          filteredCount={accionFilter === "AJUSTAR_SS"          ? filteredRows.length : undefined} onClick={() => toggleAccion("AJUSTAR_SS")} />
        <ActionCard icon={Ban}          label="Bloquear catálogo"      count={summary?.bloquearCatalogo ?? 0}   colorIcon="bg-violet-100 text-violet-700"   colorCount="text-violet-700"  colorBorder="border-violet-400"  loading={isSummaryLoading} isSelected={accionFilter === "BLOQUEAR_CATALOGO"}   filteredCount={accionFilter === "BLOQUEAR_CATALOGO"   ? filteredRows.length : undefined} onClick={() => toggleAccion("BLOQUEAR_CATALOGO")} />
      </div>


      {/* Filter bar */}
      <div className="bg-muted/20 border border-border rounded-lg px-4 py-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Package className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Filtros</span>
        </div>
        <Select value={categoriaFilter} onValueChange={setCategoriaFilter}>
          <SelectTrigger className="h-8 text-xs w-44 bg-background">
            <SelectValue placeholder="Todas las categorías" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todas las categorías</SelectItem>
            {(filters?.categorias ?? []).map((c) => (
              <SelectItem key={c} value={c}>Categoría {catLabel(c)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Popover open={proveedorOpen} onOpenChange={setProveedorOpen}>
          <PopoverTrigger asChild>
            <button
              role="combobox"
              aria-expanded={proveedorOpen}
              className="h-8 w-52 inline-flex items-center justify-between gap-1 rounded-md border border-input bg-background px-3 text-xs text-left font-normal shadow-sm hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <span className="truncate">
                {proveedorFilter === "__all__" ? "Todos los proveedores" : proveedorFilter}
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0" align="start">
            <Command>
              <CommandInput placeholder="Buscar proveedor..." className="h-8 text-xs" />
              <CommandList>
                <CommandEmpty className="py-4 text-xs">Sin resultados.</CommandEmpty>
                <CommandGroup>
                  <CommandItem
                    value="Todos los proveedores"
                    onSelect={() => { setProveedorFilter("__all__"); setProveedorOpen(false); }}
                    className="text-xs"
                  >
                    <Check className={`mr-2 h-3.5 w-3.5 ${proveedorFilter === "__all__" ? "opacity-100" : "opacity-0"}`} />
                    Todos los proveedores
                  </CommandItem>
                  {(filters?.proveedores ?? []).map((p) => (
                    <CommandItem
                      key={p}
                      value={p}
                      onSelect={(val) => { setProveedorFilter(val); setProveedorOpen(false); }}
                      className="text-xs"
                    >
                      <Check className={`mr-2 h-3.5 w-3.5 ${proveedorFilter === p ? "opacity-100" : "opacity-0"}`} />
                      {p}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {(proveedorFilter !== "__all__" || categoriaFilter !== "__all__" || accionFilter !== null) && (
          <button
            onClick={() => { setProveedorFilter("__all__"); setCategoriaFilter("__all__"); setAccionFilter(null); }}
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
          >
            Limpiar
          </button>
        )}
        {hasData && !isLoading && (
          <div className="ml-auto flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {filteredRows.length} artículos · {formatNumber(Math.round(filteredUnidades))} u a pedir
            </span>
            <button
              onClick={() => {
                const today  = new Date().toISOString().slice(0, 10);
                const suffix = accionFilter
                  ? `_${accionFilter.toLowerCase()}`
                  : proveedorFilter !== "__all__"
                    ? `_${proveedorFilter.replace(/\s+/g, "_").slice(0, 20).toLowerCase()}`
                    : "";
                triggerCsvDownload(buildCsv(filteredRows), `plan_accion${suffix}_${today}.csv`);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground border border-border rounded-md px-2.5 py-1 hover:bg-muted/30 hover:text-foreground transition-colors"
            >
              <Download className="w-3 h-3" />
              Descargar
            </button>
          </div>
        )}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="shadow-sm">
              <CardContent className="p-5 space-y-3">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* No data */}
      {!isLoading && !hasData && (
        <div className="rounded-lg border border-border bg-muted/10 py-24 text-center">
          <TrendingDown className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-base font-semibold text-foreground mb-2">Sin datos de abastecimiento</p>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Sincronizá los datos para ver el plan operativo.
          </p>
        </div>
      )}

      {/* Empty filters */}
      {!isLoading && hasData && groupedByProveedor.length === 0 && (
        <div className="rounded-lg border border-border bg-muted/10 py-16 text-center">
          <AlertTriangle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-semibold text-foreground mb-1">Sin resultados para estos filtros</p>
          <p className="text-xs text-muted-foreground">Probá cambiando la categoría o el proveedor.</p>
        </div>
      )}

      {/* Provider blocks */}
      {!isLoading && hasData && groupedByProveedor.length > 0 && (
        <div className="space-y-5">
          {groupedByProveedor.map(({ proveedor, rows }) => (
            <ProviderBlock key={proveedor} proveedor={proveedor} rows={rows} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function PlanDeAccion() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Plan de acción</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Acciones operativas sobre artículos quebrados, organizadas por origen
        </p>
      </div>

      <AbastecimientoTab />

      {/* Divider */}
      <div className="border-t border-border" />

      <LeadTimeAlertSection />
    </div>
  );
}
