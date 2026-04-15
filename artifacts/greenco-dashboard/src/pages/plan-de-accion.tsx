import { useState, useMemo } from "react";
import {
  useGetQuiebresSummary,
  useGetQuiebresTable,
  useGetQuiebresFilters,
} from "@workspace/api-client-react";
import type { QuiebresTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart, Bell, Clock, BarChart3,
  Package, AlertTriangle, TrendingDown,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACCION_STYLE: Record<string, { bg: string; text: string; border: string; label: string }> = {
  EMITIR_OC: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
    label: "Emitir OC",
  },
  RECLAMAR_ENTREGA: {
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
    label: "Reclamar entrega",
  },
  MONITOREAR: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    label: "Monitorear",
  },
};

const CATEGORY_COLORS: Record<string, string> = {
  A: "bg-red-100 text-red-700 border-red-200",
  B: "bg-amber-100 text-amber-700 border-amber-200",
  C: "bg-blue-100 text-blue-700 border-blue-200",
  D: "bg-slate-100 text-slate-600 border-slate-200",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function accionBadge(accion: string) {
  const s = ACCION_STYLE[accion] ?? {
    bg: "bg-muted", text: "text-muted-foreground", border: "border-border", label: accion,
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${s.bg} ${s.text} ${s.border}`}>
      {s.label}
    </span>
  );
}

function catBadge(cat: string) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${CATEGORY_COLORS[cat] ?? "bg-muted text-muted-foreground border-border"}`}>
      {cat}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Action Card
// ---------------------------------------------------------------------------

function ActionCard({
  icon: Icon,
  label,
  count,
  color,
  loading,
}: {
  icon: React.ElementType;
  label: string;
  count: number;
  color: string;
  loading: boolean;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">{label}</p>
          {loading ? (
            <Skeleton className="h-7 w-12" />
          ) : (
            <p className="text-2xl font-bold tracking-tight">{count}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

function KpiCard({ title, value, sub, accent }: {
  title: string; value: string | number; sub?: string; accent?: string;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">{title}</p>
        <p className={`text-2xl font-bold tracking-tight leading-none ${accent ?? ""}`}>{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1.5 leading-snug">{sub}</p>}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Provider block
// ---------------------------------------------------------------------------

function ProviderBlock({ proveedor, rows }: { proveedor: string; rows: QuiebresTableRow[] }) {
  const totalUnidades = rows.reduce((s, r) => s + r.cantidadAPedir, 0);
  const emitir        = rows.filter((r) => r.accionSugerida === "EMITIR_OC").length;
  const reclamar      = rows.filter((r) => r.accionSugerida === "RECLAMAR_ENTREGA").length;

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
                row.accionSugerida === "EMITIR_OC" ? "bg-blue-50/20" : "";
              return (
                <tr key={i} className={`border-t border-border hover:bg-muted/10 transition-colors ${rowBg}`}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-foreground">{row.codModelo}</td>
                  <td className="px-4 py-2.5 text-foreground max-w-[200px] truncate" title={row.descripcion}>
                    {row.descripcion || "—"}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {row.categoria ? catBadge(row.categoria) : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">
                    {formatNumber(Math.round(row.ventaSemanal))} u
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">{row.leadTimeDias}</td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">
                    {formatNumber(Math.round(row.stockSeguridad))}
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted-foreground">
                    {formatNumber(Math.round(row.cantidadPendienteOc))}
                  </td>
                  <td className={`px-4 py-2.5 text-right font-bold ${accionStyle ? accionStyle.text : "text-foreground"}`}>
                    {formatNumber(Math.round(row.cantidadAPedir))} u
                  </td>
                  <td className="px-4 py-2.5 text-center">{accionBadge(row.accionSugerida)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t-2 border-border bg-muted/20">
            <tr>
              <td colSpan={7} className="px-4 py-2.5 text-xs font-semibold text-muted-foreground text-right uppercase tracking-wide">
                Total
              </td>
              <td className="px-4 py-2.5 text-right font-bold text-foreground text-sm">
                {formatNumber(Math.round(totalUnidades))} u
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function PlanDeAccion() {
  const [proveedorFilter, setProveedorFilter] = useState("__all__");
  const [categoriaFilter, setCategoriaFilter] = useState("__all__");

  const filterParams = useMemo(() => ({
    proveedor: proveedorFilter !== "__all__" ? proveedorFilter : undefined,
    categoria: categoriaFilter !== "__all__" ? categoriaFilter : undefined,
  }), [proveedorFilter, categoriaFilter]);

  const { data: summary, isLoading: isSummaryLoading } = useGetQuiebresSummary(filterParams);
  const { data: tableRows, isLoading: isTableLoading }  = useGetQuiebresTable(filterParams);
  const { data: filters }                                = useGetQuiebresFilters();

  const hasData   = summary?.hasData ?? false;
  const isLoading = isSummaryLoading || isTableLoading;

  const groupedByProveedor = useMemo(() => {
    if (!tableRows) return [];
    const map = new Map<string, QuiebresTableRow[]>();
    for (const row of tableRows) {
      const key = row.proveedor || "Sin proveedor";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    }
    return [...map.entries()].map(([proveedor, rows]) => ({ proveedor, rows }));
  }, [tableRows]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Plan de acción — Quiebres</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Centro de control operativo: artículos quebrados y acciones requeridas por proveedor
        </p>
      </div>

      {/* Action cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ActionCard
          icon={ShoppingCart}
          label="Emitir OC"
          count={summary?.emitirOc ?? 0}
          color="bg-blue-100 text-blue-700"
          loading={isSummaryLoading}
        />
        <ActionCard
          icon={Bell}
          label="Reclamar entrega"
          count={summary?.reclamarEntrega ?? 0}
          color="bg-red-100 text-red-700"
          loading={isSummaryLoading}
        />
        <ActionCard
          icon={Clock}
          label="Actualizar lead time"
          count={summary?.actualizarLt ?? 0}
          color="bg-amber-100 text-amber-700"
          loading={isSummaryLoading}
        />
        <ActionCard
          icon={BarChart3}
          label="Ajustar stock de seguridad"
          count={summary?.ajustarSs ?? 0}
          color="bg-emerald-100 text-emerald-700"
          loading={isSummaryLoading}
        />
      </div>

      {/* KPI secondary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isSummaryLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="shadow-sm">
              <CardContent className="p-5">
                <Skeleton className="h-3 w-24 mb-3" />
                <Skeleton className="h-7 w-16" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <KpiCard
              title="Artículos quebrados"
              value={formatNumber(summary?.totalArticulos ?? 0)}
              sub="con acción requerida"
            />
            <KpiCard
              title="Unidades a pedir"
              value={formatNumber(Math.round(summary?.totalUnidades ?? 0))}
              sub="suma de cantidad a pedir"
            />
            <KpiCard
              title="Proveedores afectados"
              value={summary?.proveedoresAfectados ?? 0}
              sub="con al menos un quiebre"
            />
            <KpiCard
              title="Artículo más urgente"
              value={summary?.articuloMasUrgenteCod ?? "—"}
              sub={summary?.articuloMasUrgenteDesc ?? undefined}
              accent="font-mono text-red-600"
            />
          </>
        )}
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
              <SelectItem key={c} value={c}>Categoría {c}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={proveedorFilter} onValueChange={setProveedorFilter}>
          <SelectTrigger className="h-8 text-xs w-52 bg-background">
            <SelectValue placeholder="Todos los proveedores" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos los proveedores</SelectItem>
            {(filters?.proveedores ?? []).map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(proveedorFilter !== "__all__" || categoriaFilter !== "__all__") && (
          <button
            onClick={() => { setProveedorFilter("__all__"); setCategoriaFilter("__all__"); }}
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
          >
            Limpiar
          </button>
        )}

        {hasData && !isLoading && tableRows && (
          <span className="ml-auto text-xs text-muted-foreground">
            {tableRows.length} artículos
            {summary && summary.totalUnidades > 0 && (
              <> · {formatNumber(Math.round(summary.totalUnidades))} u a pedir</>
            )}
          </span>
        )}
      </div>

      {/* Content */}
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

      {!isLoading && !hasData && (
        <div className="rounded-lg border border-border bg-muted/10 py-24 text-center">
          <TrendingDown className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-base font-semibold text-foreground mb-2">Sin datos de quiebres</p>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Sincronizá los datos para ver el plan de acción con los artículos quebrados y sus acciones sugeridas.
          </p>
        </div>
      )}

      {!isLoading && hasData && groupedByProveedor.length === 0 && (
        <div className="rounded-lg border border-border bg-muted/10 py-16 text-center">
          <AlertTriangle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-semibold text-foreground mb-1">Sin resultados para estos filtros</p>
          <p className="text-xs text-muted-foreground">Probá cambiando la categoría o el proveedor.</p>
        </div>
      )}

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
