import { useMemo } from "react";
import {
  useGetQuiebresSummary,
  useGetQuiebresTable,
} from "@workspace/api-client-react";
import type { QuiebresTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart, Bell, Clock, BarChart3, TrendingDown,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";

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
          {loading ? <Skeleton className="h-7 w-12" /> : (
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

function catBadge(cat: string) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${CATEGORY_COLORS[cat] ?? "bg-muted text-muted-foreground border-border"}`}>
      {catLabel(cat)}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function Quiebres() {
  const { data: summary, isLoading: isSummaryLoading } = useGetQuiebresSummary();
  const { data: tableRows, isLoading: isTableLoading }  = useGetQuiebresTable();

  const hasData   = summary?.hasData ?? false;
  const isLoading = isSummaryLoading || isTableLoading;

  const byProveedor = useMemo(() => {
    if (!tableRows) return [];
    const map = new Map<string, { emitir: number; reclamar: number; unidades: number; articulos: number }>();
    for (const r of tableRows) {
      const key = r.proveedor || "Sin proveedor";
      const cur = map.get(key) ?? { emitir: 0, reclamar: 0, unidades: 0, articulos: 0 };
      cur.articulos += 1;
      cur.unidades  += r.cantidadAPedir;
      if (r.accionSugerida === "EMITIR_OC")        cur.emitir   += 1;
      if (r.accionSugerida === "RECLAMAR_ENTREGA") cur.reclamar += 1;
      map.set(key, cur);
    }
    return [...map.entries()]
      .map(([proveedor, stats]) => ({ proveedor, ...stats }))
      .sort((a, b) => (b.reclamar - a.reclamar) || (b.unidades - a.unidades));
  }, [tableRows]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Quiebres</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Situación actual de artículos con stock en cero que requieren acción
        </p>
      </div>

      {/* Action cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ActionCard icon={ShoppingCart} label="Emitir OC"              count={summary?.emitirOc ?? 0}       color="bg-blue-100 text-blue-700"    loading={isSummaryLoading} />
        <ActionCard icon={Bell}         label="Reclamar entrega"        count={summary?.reclamarEntrega ?? 0} color="bg-red-100 text-red-700"      loading={isSummaryLoading} />
        <ActionCard icon={Clock}        label="Actualizar lead time"    count={summary?.actualizarLt ?? 0}   color="bg-amber-100 text-amber-700"  loading={isSummaryLoading} />
        <ActionCard icon={BarChart3}    label="Ajustar stock de seg."   count={summary?.ajustarSs ?? 0}      color="bg-emerald-100 text-emerald-700" loading={isSummaryLoading} />
      </div>

      {/* KPIs */}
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
            <KpiCard title="Artículos quebrados"   value={formatNumber(summary?.totalArticulos ?? 0)}               sub="con acción requerida" />
            <KpiCard title="Unidades a pedir"      value={formatNumber(Math.round(summary?.totalUnidades ?? 0))}    sub="suma de cantidad a pedir" />
            <KpiCard title="Proveedores afectados" value={summary?.proveedoresAfectados ?? 0}                       sub="con al menos un quiebre" />
            <KpiCard title="Artículo más urgente"  value={summary?.articuloMasUrgenteCod ?? "—"}                   sub={summary?.articuloMasUrgenteDesc ?? undefined} accent="font-mono text-red-600" />
          </>
        )}
      </div>

      {/* Summary table by proveedor */}
      {!isLoading && !hasData && (
        <div className="rounded-lg border border-border bg-muted/10 py-24 text-center">
          <TrendingDown className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-base font-semibold text-foreground mb-2">Sin datos de quiebres</p>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Sincronizá los datos para ver la situación actual de artículos quebrados.
          </p>
        </div>
      )}

      {!isLoading && hasData && byProveedor.length > 0 && (
        <Card className="shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-muted/30">
            <p className="font-semibold text-sm text-foreground">Resumen por proveedor</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Artículos quebrados agrupados por proveedor, ordenados por urgencia
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[520px]">
              <thead className="bg-muted/20 border-b border-border">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Proveedor</th>
                  <th className="text-right px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Artículos</th>
                  <th className="text-right px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Reclamar</th>
                  <th className="text-right px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Emitir OC</th>
                  <th className="text-right px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Unidades a pedir</th>
                </tr>
              </thead>
              <tbody>
                {byProveedor.map((p, i) => (
                  <tr key={i} className="border-t border-border hover:bg-muted/10 transition-colors">
                    <td className="px-5 py-3 font-medium text-foreground">{p.proveedor}</td>
                    <td className="px-5 py-3 text-right text-muted-foreground">{p.articulos}</td>
                    <td className="px-5 py-3 text-right">
                      {p.reclamar > 0
                        ? <span className="font-bold text-red-700">{p.reclamar}</span>
                        : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {p.emitir > 0
                        ? <span className="font-bold text-blue-700">{p.emitir}</span>
                        : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-foreground">
                      {formatNumber(Math.round(p.unidades))} u
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-border bg-muted/20">
                <tr>
                  <td className="px-5 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Total</td>
                  <td className="px-5 py-3 text-right font-bold">{byProveedor.reduce((s, p) => s + p.articulos, 0)}</td>
                  <td className="px-5 py-3 text-right font-bold text-red-700">{byProveedor.reduce((s, p) => s + p.reclamar, 0)}</td>
                  <td className="px-5 py-3 text-right font-bold text-blue-700">{byProveedor.reduce((s, p) => s + p.emitir, 0)}</td>
                  <td className="px-5 py-3 text-right font-bold text-foreground">
                    {formatNumber(Math.round(byProveedor.reduce((s, p) => s + p.unidades, 0)))} u
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
