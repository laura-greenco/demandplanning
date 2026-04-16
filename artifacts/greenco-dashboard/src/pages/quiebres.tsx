import { useMemo } from "react";
import {
  useGetQuiebresSummary,
  useGetQuiebresTable,
} from "@workspace/api-client-react";
import type { QuiebresTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingDown } from "lucide-react";
import { formatNumber } from "@/lib/formatters";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CATEGORY_META: Record<string, { label: string; labelShort: string; color: string; bg: string; border: string; bar: string }> = {
  A_monto: { label: "Categoría A", labelShort: "A", color: "text-red-700",    bg: "bg-red-50",    border: "border-red-200",    bar: "bg-red-500" },
  B_monto: { label: "Categoría B", labelShort: "B", color: "text-amber-700",  bg: "bg-amber-50",  border: "border-amber-200",  bar: "bg-amber-500" },
  C_monto: { label: "Categoría C", labelShort: "C", color: "text-blue-700",   bg: "bg-blue-50",   border: "border-blue-200",   bar: "bg-blue-500" },
  D_monto: { label: "Categoría D", labelShort: "D", color: "text-slate-600",  bg: "bg-slate-50",  border: "border-slate-200",  bar: "bg-slate-400" },
  A:       { label: "Categoría A", labelShort: "A", color: "text-red-700",    bg: "bg-red-50",    border: "border-red-200",    bar: "bg-red-500" },
  B:       { label: "Categoría B", labelShort: "B", color: "text-amber-700",  bg: "bg-amber-50",  border: "border-amber-200",  bar: "bg-amber-500" },
  C:       { label: "Categoría C", labelShort: "C", color: "text-blue-700",   bg: "bg-blue-50",   border: "border-blue-200",   bar: "bg-blue-500" },
  D:       { label: "Categoría D", labelShort: "D", color: "text-slate-600",  bg: "bg-slate-50",  border: "border-slate-200",  bar: "bg-slate-400" },
};

const CATEGORY_ORDER = ["A_monto", "A", "B_monto", "B", "C_monto", "C", "D_monto", "D"];

function normalizeCategory(cat: string): string {
  if (cat.startsWith("A")) return "A_monto";
  if (cat.startsWith("B")) return "B_monto";
  if (cat.startsWith("C")) return "C_monto";
  if (cat.startsWith("D")) return "D_monto";
  return cat;
}

// ---------------------------------------------------------------------------
// Category breakdown card
// ---------------------------------------------------------------------------

function CategoryCard({
  catKey,
  count,
  unidades,
  pct,
}: {
  catKey: string;
  count: number;
  unidades: number;
  pct: number;
}) {
  const meta = CATEGORY_META[catKey] ?? {
    label: catKey, labelShort: catKey, color: "text-foreground",
    bg: "bg-muted", border: "border-border", bar: "bg-primary",
  };

  return (
    <Card className={`shadow-sm border ${meta.border} overflow-hidden`}>
      <CardContent className="p-0">
        <div className={`${meta.bg} px-5 py-4 flex items-start justify-between gap-2`}>
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-widest ${meta.color} mb-1`}>{meta.label}</p>
            <p className="text-3xl font-bold text-foreground tracking-tight">{formatNumber(count)}</p>
            <p className="text-xs text-muted-foreground mt-1">{formatNumber(Math.round(unidades))} u a pedir</p>
          </div>
          <div className="text-right">
            <p className={`text-2xl font-black ${meta.color} tabular-nums`}>{pct.toFixed(1)}%</p>
            <p className="text-[10px] text-muted-foreground font-medium">del total</p>
          </div>
        </div>
        {/* Progress bar */}
        <div className="h-1.5 bg-muted/40">
          <div className={`h-full ${meta.bar} transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </CardContent>
    </Card>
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
  const total     = summary?.totalArticulos ?? 0;

  // ── Category breakdown ──────────────────────────────────────────────────
  const categoryStats = useMemo(() => {
    if (!tableRows) return [];
    const map = new Map<string, { count: number; unidades: number }>();
    for (const r of tableRows) {
      const key = normalizeCategory(r.categoria || "");
      const cur = map.get(key) ?? { count: 0, unidades: 0 };
      cur.count   += 1;
      cur.unidades += r.cantidadAPedir;
      map.set(key, cur);
    }
    return CATEGORY_ORDER
      .filter((k) => map.has(k))
      .map((k) => {
        const { count, unidades } = map.get(k)!;
        return { catKey: k, count, unidades, pct: total > 0 ? (count / total) * 100 : 0 };
      });
  }, [tableRows, total]);

  // ── Provider breakdown ──────────────────────────────────────────────────
  const byProveedor = useMemo(() => {
    if (!tableRows) return [];
    const map = new Map<string, { emitir: number; reclamar: number; unidades: number; articulos: number; cats: Set<string> }>();
    for (const r of tableRows) {
      const key = r.proveedor || "Sin proveedor";
      const cur = map.get(key) ?? { emitir: 0, reclamar: 0, unidades: 0, articulos: 0, cats: new Set() };
      cur.articulos += 1;
      cur.unidades  += r.cantidadAPedir;
      if (r.accionSugerida === "EMITIR_OC")        cur.emitir   += 1;
      if (r.accionSugerida === "RECLAMAR_ENTREGA") cur.reclamar += 1;
      if (r.categoria) cur.cats.add(normalizeCategory(r.categoria));
      map.set(key, cur);
    }
    return [...map.entries()]
      .map(([proveedor, stats]) => ({ proveedor, ...stats, cats: [...stats.cats] }))
      .sort((a, b) => (b.reclamar - a.reclamar) || (b.unidades - a.unidades));
  }, [tableRows]);

  // ── No data ──────────────────────────────────────────────────────────────
  if (!isLoading && !hasData) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Quiebres</h1>
          <p className="text-sm text-muted-foreground mt-1">Artículos con stock en cero o negativo — situación del día</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/10 py-24 text-center">
          <TrendingDown className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-base font-semibold text-foreground mb-2">Sin datos de quiebres</p>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Sincronizá los datos para ver la situación actual.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Quiebres</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Artículos con stock en cero o negativo — situación del día
        </p>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {isSummaryLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="shadow-sm"><CardContent className="p-5"><Skeleton className="h-3 w-24 mb-3" /><Skeleton className="h-8 w-20" /></CardContent></Card>
          ))
        ) : (
          <>
            <Card className="shadow-sm border-red-200">
              <CardContent className="p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Artículos quebrados hoy</p>
                <p className="text-3xl font-black tracking-tight text-red-700">{formatNumber(total)}</p>
                <p className="text-xs text-muted-foreground mt-1">artículos con stock ≤ 0</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardContent className="p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Proveedores afectados</p>
                <p className="text-3xl font-bold tracking-tight text-foreground">{summary?.proveedoresAfectados ?? 0}</p>
                <p className="text-xs text-muted-foreground mt-1">con al menos un artículo en quiebre</p>
              </CardContent>
            </Card>
            <Card className="shadow-sm border-red-100">
              <CardContent className="p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Artículo más urgente</p>
                <p className="text-lg font-black font-mono text-red-600 tracking-tight leading-tight">{summary?.articuloMasUrgenteCod ?? "—"}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-snug truncate">{summary?.articuloMasUrgenteDesc ?? ""}</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Category breakdown */}
      <div>
        <div className="flex items-baseline gap-2 mb-3">
          <h2 className="text-sm font-bold text-foreground uppercase tracking-wide">Distribución por categoría</h2>
          <span className="text-xs text-muted-foreground">% sobre total de artículos quebrados</span>
        </div>
        {isTableLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="shadow-sm"><CardContent className="p-5"><Skeleton className="h-4 w-16 mb-3" /><Skeleton className="h-8 w-20" /></CardContent></Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {categoryStats.map((s) => (
              <CategoryCard key={s.catKey} {...s} />
            ))}
          </div>
        )}
      </div>

      {/* Provider table */}
      {!isLoading && byProveedor.length > 0 && (
        <Card className="shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-baseline justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-foreground">Detalle por proveedor</p>
              <p className="text-xs text-muted-foreground mt-0.5">Ordenado por urgencia (mayor cantidad de artículos a reclamar primero)</p>
            </div>
            <span className="text-xs text-muted-foreground shrink-0">{byProveedor.length} proveedores</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead className="bg-muted/20 border-b border-border">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Proveedor</th>
                  <th className="text-center px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Cat.</th>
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
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        {p.cats.map((c) => {
                          const meta = CATEGORY_META[c];
                          return meta ? (
                            <span key={c} className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${meta.bg} ${meta.color} ${meta.border}`}>
                              {meta.labelShort}
                            </span>
                          ) : null;
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right text-muted-foreground">{p.articulos}</td>
                    <td className="px-5 py-3 text-right">
                      {p.reclamar > 0 ? <span className="font-bold text-red-700">{p.reclamar}</span> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {p.emitir > 0 ? <span className="font-bold text-blue-700">{p.emitir}</span> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-foreground">
                      {formatNumber(Math.round(p.unidades))} u
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-border bg-muted/20">
                <tr>
                  <td colSpan={2} className="px-5 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wide">Total</td>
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
