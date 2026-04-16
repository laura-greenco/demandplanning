import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  useGetQuiebresSummary,
  useGetQuiebresTable,
} from "@workspace/api-client-react";
import type { QuiebresTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingDown, Search, ChevronDown, ChevronRight, X, Clock, TrendingUp, Inbox } from "lucide-react";
import { formatNumber } from "@/lib/formatters";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

type CatKey = "A_monto" | "B_monto" | "C_monto" | "D_monto";

const CATEGORY_META: Record<CatKey, {
  label: string; short: string; colorText: string; colorBg: string;
  colorBorder: string; colorBar: string; colorPill: string; colorPillActive: string;
}> = {
  A_monto: {
    label: "Categoría A", short: "A",
    colorText: "text-red-700", colorBg: "bg-red-50", colorBorder: "border-red-200",
    colorBar: "bg-red-500",
    colorPill: "border-red-200 text-red-600 bg-red-50 hover:bg-red-100",
    colorPillActive: "border-red-500 text-red-700 bg-red-100 ring-1 ring-red-400",
  },
  B_monto: {
    label: "Categoría B", short: "B",
    colorText: "text-amber-700", colorBg: "bg-amber-50", colorBorder: "border-amber-200",
    colorBar: "bg-amber-500",
    colorPill: "border-amber-200 text-amber-600 bg-amber-50 hover:bg-amber-100",
    colorPillActive: "border-amber-500 text-amber-700 bg-amber-100 ring-1 ring-amber-400",
  },
  C_monto: {
    label: "Categoría C", short: "C",
    colorText: "text-blue-700", colorBg: "bg-blue-50", colorBorder: "border-blue-200",
    colorBar: "bg-blue-500",
    colorPill: "border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-100",
    colorPillActive: "border-blue-500 text-blue-700 bg-blue-100 ring-1 ring-blue-400",
  },
  D_monto: {
    label: "Categoría D", short: "D",
    colorText: "text-slate-600", colorBg: "bg-slate-50", colorBorder: "border-slate-200",
    colorBar: "bg-slate-400",
    colorPill: "border-slate-200 text-slate-500 bg-slate-50 hover:bg-slate-100",
    colorPillActive: "border-slate-500 text-slate-700 bg-slate-100 ring-1 ring-slate-400",
  },
};

const CAT_ORDER: CatKey[] = ["A_monto", "B_monto", "C_monto", "D_monto"];

function normalizeCat(cat: string): CatKey {
  if (cat.startsWith("A")) return "A_monto";
  if (cat.startsWith("B")) return "B_monto";
  if (cat.startsWith("C")) return "C_monto";
  return "D_monto";
}

const ACCION_STYLE: Record<string, { bg: string; text: string; border: string; label: string }> = {
  EMITIR_OC:       { bg: "bg-blue-50", text: "text-blue-700",  border: "border-blue-200", label: "Emitir OC" },
  RECLAMAR_ENTREGA:{ bg: "bg-red-50",  text: "text-red-700",   border: "border-red-200",  label: "Reclamar" },
  MONITOREAR:      { bg: "bg-amber-50",text: "text-amber-700", border: "border-amber-200",label: "Monitorear" },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function accionBadge(accion: string) {
  const s = ACCION_STYLE[accion] ?? { bg: "bg-muted", text: "text-muted-foreground", border: "border-border", label: accion };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${s.bg} ${s.text} ${s.border}`}>
      {s.label}
    </span>
  );
}

function catBadge(key: CatKey) {
  const m = CATEGORY_META[key];
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${m.colorBg} ${m.colorText} ${m.colorBorder}`}>
      {m.short}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Tab type
// ---------------------------------------------------------------------------

type Tab = "resumen" | "detalle";

// ---------------------------------------------------------------------------
// Category filter pills
// ---------------------------------------------------------------------------

function CategoryFilter({
  selected,
  onChange,
}: {
  selected: CatKey[];
  onChange: (cats: CatKey[]) => void;
}) {
  const allSelected = selected.length === 0;

  const toggle = (k: CatKey) => {
    if (selected.includes(k)) {
      onChange(selected.filter((c) => c !== k));
    } else {
      onChange([...selected, k]);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Categoría</span>
      <button
        onClick={() => onChange([])}
        className={`px-3 py-1 rounded-full border text-xs font-semibold transition-all ${
          allSelected
            ? "border-foreground bg-foreground text-background"
            : "border-border text-muted-foreground hover:border-foreground hover:text-foreground bg-background"
        }`}
      >
        Todas
      </button>
      {CAT_ORDER.map((k) => {
        const m = CATEGORY_META[k];
        const active = selected.includes(k);
        return (
          <button
            key={k}
            onClick={() => toggle(k)}
            className={`px-3 py-1 rounded-full border text-xs font-bold transition-all ${active ? m.colorPillActive : m.colorPill}`}
          >
            {m.short}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Category stat card
// ---------------------------------------------------------------------------

type CatActivos = { A_monto: number; B_monto: number; C_monto: number; D_monto: number } | null;

function CategoryCard({
  catKey, count, pctDelTotal, articulosActivos, catActivos, isSelected, onToggle,
}: {
  catKey: CatKey; count: number; pctDelTotal: number;
  articulosActivos: number | null; catActivos: CatActivos; isSelected: boolean; onToggle: () => void;
}) {
  const m = CATEGORY_META[catKey];
  const pctDeActivos = articulosActivos != null && articulosActivos > 0
    ? (count / articulosActivos) * 100 : null;
  const activosCat = catActivos?.[catKey] ?? null;
  const pctDeActivosCat = activosCat != null && activosCat > 0
    ? (count / activosCat) * 100 : null;

  return (
    <button
      onClick={onToggle}
      className={`w-full text-left rounded-xl overflow-hidden transition-all cursor-pointer ${
        isSelected
          ? `border-2 ${m.colorBorder} shadow-lg ring-2 ring-offset-1 ${m.colorBorder.replace("border-", "ring-")}`
          : `border ${m.colorBorder} shadow-sm hover:shadow-md`
      }`}
    >
      <div className={`${m.colorBg} px-5 py-5`}>
        <div className="flex items-center justify-between mb-4">
          <p className={`text-[10px] font-bold uppercase tracking-widest ${m.colorText}`}>{m.label}</p>
          <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border border-current/30 ${m.colorText} bg-white/40`}>
            {formatNumber(count)} art.
          </span>
        </div>

        {/* Métrica 1: % sobre catálogo activo total — MÁS IMPORTANTE */}
        <div className="mb-3">
          <p className={`text-4xl font-black tabular-nums tracking-tight ${m.colorText}`}>
            {pctDeActivos != null ? pctDeActivos.toFixed(1) + "%" : "—"}
          </p>
          <p className={`text-[10px] font-medium mt-0.5 ${m.colorText} opacity-70`}>del catálogo activo total</p>
        </div>

        {/* Métrica 2: % sobre activos de la categoría */}
        <div className="mb-3 pb-3 border-b border-current/10">
          <p className={`text-xl font-bold tabular-nums ${m.colorText}`}>
            {pctDeActivosCat != null ? pctDeActivosCat.toFixed(1) + "%" : "—"}
          </p>
          <p className={`text-[10px] font-medium mt-0.5 ${m.colorText} opacity-70`}>
            de activos Cat. {m.short}
            {activosCat != null && <span className="opacity-60"> ({formatNumber(activosCat)})</span>}
          </p>
        </div>

        {/* Métrica 3: % del total quebrado — menor jerarquía */}
        <p className={`text-[11px] ${m.colorText} opacity-70`}>
          <span className="font-semibold opacity-100">{pctDelTotal.toFixed(1)}%</span>{" "}del total quebrado
        </p>
      </div>
      <div className={`h-1.5 ${m.colorBar}`} style={{ opacity: 0.6, width: `${Math.min(pctDelTotal, 100)}%`, minWidth: "8px" }} />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Tab: Resumen
// ---------------------------------------------------------------------------

function ResumenTab({
  allRows,
  selectedCats,
  onToggleCat,
  onClearCats,
  totalBroken,
  articulosActivos,
  catActivos,
  onProveedorClick,
  isLoading,
}: {
  allRows: QuiebresTableRow[];
  selectedCats: CatKey[];
  onToggleCat: (k: CatKey) => void;
  onClearCats: () => void;
  totalBroken: number;
  articulosActivos: number | null;
  catActivos: CatActivos;
  onProveedorClick: (p: string) => void;
  isLoading: boolean;
}) {
  const [proveedorSearch, setProveedorSearch] = useState("");

  const filtered = useMemo(
    () => selectedCats.length === 0
      ? allRows
      : allRows.filter((r) => selectedCats.includes(normalizeCat(r.categoria || ""))),
    [allRows, selectedCats],
  );

  const filteredTotal = filtered.length;

  // Always show all 4 categories — cards act as interactive filter toggles
  const catStats = useMemo(() => {
    const map = new Map<CatKey, number>();
    for (const r of allRows) {
      const k = normalizeCat(r.categoria || "");
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return CAT_ORDER.map((k) => ({
      catKey: k,
      count: map.get(k) ?? 0,
      pctDelTotal: totalBroken > 0 ? ((map.get(k) ?? 0) / totalBroken) * 100 : 0,
    }));
  }, [allRows, totalBroken]);

  // Provider stats
  const byProveedorAll = useMemo(() => {
    const map = new Map<string, { articulos: number; cats: Set<CatKey>; activos: number | null }>();
    for (const r of filtered) {
      const key = r.proveedor || "Sin proveedor";
      const cur = map.get(key) ?? { articulos: 0, cats: new Set<CatKey>(), activos: r.articulosActivosProveedor ?? null };
      cur.articulos += 1;
      cur.cats.add(normalizeCat(r.categoria || ""));
      if (cur.activos === null && r.articulosActivosProveedor != null) cur.activos = r.articulosActivosProveedor;
      map.set(key, cur);
    }
    return [...map.entries()]
      .map(([proveedor, s]) => ({
        proveedor,
        ...s,
        cats: [...s.cats],
        pct: filteredTotal > 0 ? (s.articulos / filteredTotal) * 100 : 0,
      }))
      .sort((a, b) => b.articulos - a.articulos);
  }, [filtered, filteredTotal]);

  const byProveedor = useMemo(() => {
    if (!proveedorSearch.trim()) return byProveedorAll;
    const q = proveedorSearch.toLowerCase();
    return byProveedorAll.filter((p) => p.proveedor.toLowerCase().includes(q));
  }, [byProveedorAll, proveedorSearch]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="shadow-sm"><CardContent className="p-5"><Skeleton className="h-4 w-16 mb-3" /><Skeleton className="h-8 w-20" /></CardContent></Card>
          ))}
        </div>
        <Card className="shadow-sm"><CardContent className="p-5"><Skeleton className="h-32 w-full" /></CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Category cards — clickable to filter */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {catStats.map((s) => (
          <CategoryCard
            key={s.catKey}
            catKey={s.catKey}
            count={s.count}
            pctDelTotal={s.pctDelTotal}
            articulosActivos={articulosActivos}
            catActivos={catActivos}
            isSelected={selectedCats.includes(s.catKey)}
            onToggle={() => onToggleCat(s.catKey)}
          />
        ))}
      </div>

      {/* Active filter indicator */}
      {selectedCats.length > 0 && (() => {
        const combinedQuebrados = selectedCats.reduce((s, k) => s + (catStats.find((c) => c.catKey === k)?.count ?? 0), 0);
        const combinedActivos   = catActivos != null
          ? selectedCats.reduce((s, k) => s + (catActivos[k] ?? 0), 0)
          : null;
        const combinedPct = combinedActivos != null && combinedActivos > 0
          ? (combinedQuebrados / combinedActivos) * 100 : null;
        const semColor = combinedPct == null ? "text-muted-foreground"
          : combinedPct <= 10 ? "text-emerald-700"
          : combinedPct <= 20 ? "text-amber-700"
          : "text-red-700";
        const labels = selectedCats.map((k) => CATEGORY_META[k].short).join(" + ");

        return (
          <div className="border border-border rounded-xl overflow-hidden shadow-sm">
            <div className="bg-muted/30 px-4 py-2.5 flex items-center justify-between gap-3 border-b border-border">
              <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Vista combinada · Cat. {labels}
              </span>
              <button onClick={onClearCats} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2">
                Limpiar
              </button>
            </div>
            <div className="bg-card px-5 py-4 flex flex-wrap items-center gap-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">Quebrados</p>
                <p className="text-2xl font-black tracking-tight text-foreground">{formatNumber(combinedQuebrados)}</p>
              </div>
              <div className="text-muted-foreground text-lg font-light">/</div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">Activos combinados</p>
                <p className="text-2xl font-black tracking-tight text-foreground">
                  {combinedActivos != null ? formatNumber(combinedActivos) : "—"}
                </p>
              </div>
              {combinedPct != null && (
                <>
                  <div className="text-muted-foreground text-lg font-light">=</div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">% de quiebre combinado</p>
                    <p className={`text-3xl font-black tracking-tight tabular-nums ${semColor}`}>
                      {combinedPct.toFixed(1)}%
                    </p>
                  </div>
                </>
              )}
              <div className="ml-auto text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">Artículos filtrados</p>
                <p className="text-base font-bold text-foreground">{formatNumber(filteredTotal)}</p>
              </div>
            </div>
          </div>
        );
      })()}


      {/* Provider table */}
      {byProveedorAll.length > 0 && (
        <Card className="shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex flex-wrap items-center gap-3 justify-between">
            <div>
              <p className="font-semibold text-sm text-foreground">Detalle por proveedor</p>
              <p className="text-xs text-muted-foreground mt-0.5">Hacé click en un proveedor para ver el detalle por SKU</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Buscar proveedor..."
                  value={proveedorSearch}
                  onChange={(e) => setProveedorSearch(e.target.value)}
                  className="h-8 pl-8 pr-3 text-xs rounded-md border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring text-foreground placeholder:text-muted-foreground w-48"
                />
              </div>
              <span className="text-xs text-muted-foreground shrink-0">{byProveedor.length} de {byProveedorAll.length}</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[440px]">
              <thead className="bg-muted/20 border-b border-border">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Proveedor</th>
                  <th className="text-center px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Cat.</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Quebrados / Activos</th>
                  <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">% del total</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {byProveedor.map((p, i) => (
                  <tr
                    key={i}
                    onClick={() => onProveedorClick(p.proveedor)}
                    className="border-t border-border hover:bg-primary/5 transition-colors cursor-pointer group"
                  >
                    <td className="px-5 py-3 font-medium text-foreground group-hover:text-primary transition-colors">
                      {p.proveedor}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        {p.cats.map((c) => {
                          const m = CATEGORY_META[c];
                          return m ? (
                            <span key={c} className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${m.colorBg} ${m.colorText} ${m.colorBorder}`}>
                              {m.short}
                            </span>
                          ) : null;
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-foreground tabular-nums">
                      <span className="text-red-700 font-bold">{p.articulos}</span>
                      <span className="text-muted-foreground font-normal"> / {p.activos != null ? p.activos : "—"}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 bg-muted/40 rounded-full overflow-hidden">
                          <div className="h-full bg-red-400 rounded-full" style={{ width: `${Math.min(p.pct, 100)}%` }} />
                        </div>
                        <span className="font-semibold text-foreground tabular-nums w-10 text-right text-xs">{p.pct.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground group-hover:text-primary transition-colors">
                      <ChevronRight className="w-4 h-4" />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-border bg-muted/20">
                <tr>
                  <td colSpan={2} className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className="font-bold text-red-700">{byProveedor.reduce((s, p) => s + p.articulos, 0)}</span>
                    <span className="text-muted-foreground font-normal">
                      {" / "}{byProveedor.some((p) => p.activos != null)
                        ? byProveedor.reduce((s, p) => s + (p.activos ?? 0), 0)
                        : "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-bold">100%</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab: Detalle
// ---------------------------------------------------------------------------

type GroupMode = "proveedor" | "categoria";

function DetalleTab({
  allRows,
  initialProveedor,
  onClearProveedor,
}: {
  allRows: QuiebresTableRow[];
  initialProveedor: string | null;
  onClearProveedor: () => void;
}) {
  const [, setLocation] = useLocation();
  const [proveedorFilter, setProveedorFilter] = useState(initialProveedor ?? "");
  const [catFilter, setCatFilter] = useState<CatKey[]>([]);
  const [search, setSearch] = useState("");
  const [groupMode, setGroupMode] = useState<GroupMode>("proveedor");

  // Auto-expand the initial provider group when arriving via click
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => initialProveedor ? new Set([initialProveedor]) : new Set(),
  );

  // Sync initial proveedor
  const currentFilter = initialProveedor ?? proveedorFilter;

  const proveedores = useMemo(() => {
    const s = new Set(allRows.map((r) => r.proveedor).filter(Boolean));
    return [...s].sort();
  }, [allRows]);

  const filtered = useMemo(() => {
    return allRows.filter((r) => {
      if (currentFilter && r.proveedor !== currentFilter) return false;
      if (catFilter.length > 0 && !catFilter.includes(normalizeCat(r.categoria || ""))) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!r.codModelo.toLowerCase().includes(q) && !r.descripcion.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [allRows, currentFilter, catFilter, search]);

  // Grouped rows
  const grouped = useMemo(() => {
    const map = new Map<string, QuiebresTableRow[]>();
    for (const r of filtered) {
      const key = groupMode === "proveedor" ? (r.proveedor || "Sin proveedor") : normalizeCat(r.categoria || "");
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    const entries = [...map.entries()].map(([key, rows]) => ({ key, rows }));
    if (groupMode === "categoria") {
      return entries.sort((a, b) => CAT_ORDER.indexOf(a.key as CatKey) - CAT_ORDER.indexOf(b.key as CatKey));
    }
    return entries.sort((a, b) => b.rows.length - a.rows.length);
  }, [filtered, groupMode]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const expandAll = () => setExpandedGroups(new Set(grouped.map((g) => g.key)));
  const collapseAll = () => setExpandedGroups(new Set());

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-muted/20 border border-border rounded-lg px-4 py-3 flex flex-wrap items-center gap-3">
        {/* Proveedor filter */}
        {initialProveedor ? (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/30 rounded-full px-3 py-1">
              <span className="text-xs font-semibold text-primary">{initialProveedor}</span>
              <button onClick={onClearProveedor} className="text-primary/60 hover:text-primary transition-colors">
                <X className="w-3 h-3" />
              </button>
            </div>
            <button
              onClick={() => setLocation("/plan-de-accion")}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/40 bg-primary/5 text-xs font-semibold text-primary hover:bg-primary/15 transition-colors"
            >
              Ver en Plan de acción →
            </button>
          </div>
        ) : (
          <select
            value={proveedorFilter}
            onChange={(e) => setProveedorFilter(e.target.value)}
            className="h-8 text-xs rounded-md border border-input bg-background px-2 focus:outline-none focus:ring-1 focus:ring-ring text-foreground"
          >
            <option value="">Todos los proveedores</option>
            {proveedores.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        )}

        {/* Category filter */}
        <div className="flex items-center gap-1.5">
          {CAT_ORDER.map((k) => {
            const m = CATEGORY_META[k];
            const active = catFilter.includes(k);
            return (
              <button
                key={k}
                onClick={() => setCatFilter(catFilter.includes(k) ? catFilter.filter((c) => c !== k) : [...catFilter, k])}
                className={`px-2.5 py-1 rounded-full border text-xs font-bold transition-all ${active ? m.colorPillActive : m.colorPill}`}
              >
                {m.short}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar SKU o descripción..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full pl-8 pr-3 text-xs rounded-md border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {/* Group mode */}
        <div className="flex items-center gap-1 ml-auto">
          <span className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wide mr-1">Agrupar</span>
          <button
            onClick={() => setGroupMode("proveedor")}
            className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all ${groupMode === "proveedor" ? "bg-foreground text-background border-foreground" : "bg-background text-muted-foreground border-border hover:border-foreground"}`}
          >
            Proveedor
          </button>
          <button
            onClick={() => setGroupMode("categoria")}
            className={`px-2.5 py-1 rounded text-xs font-semibold border transition-all ${groupMode === "categoria" ? "bg-foreground text-background border-foreground" : "bg-background text-muted-foreground border-border hover:border-foreground"}`}
          >
            Categoría
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>{formatNumber(filtered.length)} artículos · {grouped.length} grupos</span>
        <div className="flex gap-2">
          <button onClick={expandAll} className="hover:text-foreground transition-colors underline underline-offset-2">Expandir todo</button>
          <button onClick={collapseAll} className="hover:text-foreground transition-colors underline underline-offset-2">Colapsar todo</button>
        </div>
      </div>

      {/* No results */}
      {filtered.length === 0 && (
        <div className="rounded-lg border border-border bg-muted/10 py-16 text-center">
          <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-semibold text-foreground mb-1">Sin resultados</p>
          <p className="text-xs text-muted-foreground">Probá cambiando los filtros o la búsqueda.</p>
        </div>
      )}

      {/* Groups */}
      <div className="space-y-3">
        {grouped.map(({ key, rows }) => {
          const isOpen = expandedGroups.has(key);
          const catKey = groupMode === "categoria" ? key as CatKey : null;
          const meta = catKey ? CATEGORY_META[catKey] : null;

          return (
            <Card key={key} className="shadow-sm overflow-hidden">
              {/* Group header */}
              <button
                onClick={() => toggleGroup(key)}
                className="w-full flex items-center justify-between px-5 py-3 bg-muted/20 border-b border-border hover:bg-muted/30 transition-colors text-left gap-4"
              >
                <div className="flex items-center gap-3 flex-wrap flex-1 min-w-0">
                  {meta && (
                    <span className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold border ${meta.colorBg} ${meta.colorText} ${meta.colorBorder}`}>
                      {meta.short}
                    </span>
                  )}
                  <span className="font-bold text-sm text-foreground truncate">{meta ? meta.label : key}</span>
                  <span className="text-[11px] text-muted-foreground font-medium shrink-0">
                    {rows.length} {rows.length === 1 ? "artículo quebrado" : "artículos quebrados"}
                  </span>
                </div>
                <div className="shrink-0 text-muted-foreground">
                  {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </div>
              </button>

              {/* SKU table — solo cód., descripción y categoría */}
              {isOpen && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/10 border-b border-border">
                      <tr>
                        {groupMode === "categoria" && (
                          <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Proveedor</th>
                        )}
                        <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider w-32">Cód. Modelo</th>
                        <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Descripción</th>
                        <th className="text-center px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider w-16">Cat.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, i) => {
                        const cat = normalizeCat(row.categoria || "");
                        return (
                          <tr key={i} className="border-t border-border hover:bg-muted/10 transition-colors">
                            {groupMode === "categoria" && (
                              <td className="px-4 py-2.5 text-muted-foreground font-medium truncate max-w-[160px]" title={row.proveedor}>{row.proveedor}</td>
                            )}
                            <td className="px-4 py-2.5 font-mono font-semibold text-foreground">{row.codModelo}</td>
                            <td className="px-4 py-2.5 text-foreground" title={row.descripcion}>{row.descripcion || "—"}</td>
                            <td className="px-4 py-2.5 text-center">{catBadge(cat)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Evolución tab — placeholder (pending historical data source)
// ---------------------------------------------------------------------------

const MOCK_EVOL = [
  { semana: "Sem 9",  fecha: "mar",  pct: 16.46 },
  { semana: "Sem 10", fecha: "mar",  pct: 17.36 },
  { semana: "Sem 11", fecha: "mar",  pct: 20.29 },
  { semana: "Sem 12", fecha: "mar",  pct: 20.89 },
  { semana: "Sem 13", fecha: "mar",  pct: 18.62 },
  { semana: "Sem 14", fecha: "mar",  pct: 17.67 },
  { semana: "Sem 14", fecha: "abr",  pct: 13.87 },
  { semana: "Sem 15", fecha: "abr",  pct: 14.22 },
];

type EvolPeriod = "4s" | "8s" | "13s";
const EVOL_PERIODS: { key: EvolPeriod; label: string }[] = [
  { key: "4s",  label: "4 semanas" },
  { key: "8s",  label: "8 semanas" },
  { key: "13s", label: "13 semanas" },
];

const MOCK_SKU_RANKING = [
  { rank: 1, sku: "MEF001", descripcion: "Barrita Natural x35g Merluza", proveedor: "ABC Alimentos SRL",  cat: "B_monto", dias: 12 },
  { rank: 2, sku: "CAR042", descripcion: "Carne Vacuna Molida x500g",   proveedor: "Carnes del Sur SA",   cat: "A_monto", dias: 11 },
  { rank: 3, sku: "LAC019", descripcion: "Leche Entera x1L Sachet",     proveedor: "Lácteos Andinos",     cat: "A_monto", dias: 10 },
  { rank: 4, sku: "PAN007", descripcion: "Pan de Molde x600g",          proveedor: "Panadería Central",   cat: "B_monto", dias: 9  },
  { rank: 5, sku: "CON033", descripcion: "Conserva Atún al Aceite x170g", proveedor: "Mar Azul Ltda.",   cat: "C_monto", dias: 8  },
  { rank: 6, sku: "SAL011", descripcion: "Salsa de Tomate x500ml",      proveedor: "Alim. Primarios SA",  cat: "C_monto", dias: 7  },
  { rank: 7, sku: "ACE028", descripcion: "Aceite Girasol x900ml",       proveedor: "Aceites del Norte",   cat: "B_monto", dias: 7  },
  { rank: 8, sku: "ARR055", descripcion: "Arroz Parboil x1Kg",          proveedor: "Distribuidora Sur",   cat: "D_monto", dias: 6  },
];

function EvolucionTab() {
  const [period, setPeriod] = useState<EvolPeriod>("8s");
  const [pending] = useState(true);

  return (
    <div className="space-y-6">
      {/* Info banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-5 py-4 flex gap-4 items-start">
        <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
          <Inbox className="w-4 h-4 text-amber-700" />
        </div>
        <div>
          <p className="text-sm font-semibold text-amber-900 mb-1">Vista previa — datos de ejemplo</p>
          <p className="text-xs text-amber-800 leading-relaxed max-w-xl">
            Esta sección muestra la estructura final. Compartí la fuente de datos histórica (Google Sheets u otro origen) para conectar la evolución real de quiebres semana a semana.
          </p>
        </div>
      </div>

      {/* Period selector + chart card */}
      <Card className="shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-muted/20 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-sm text-foreground">Promedio semanal de quiebres</p>
            <p className="text-xs text-muted-foreground mt-0.5">% de artículos quebrados sobre el universo activo</p>
          </div>
          <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1">
            {EVOL_PERIODS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  period === key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <CardContent className="p-0">
          <div className="px-4 pt-6 pb-2 relative">
            {pending && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-[2px] rounded-b-lg">
                <div className="text-center">
                  <TrendingUp className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs font-semibold text-muted-foreground">Datos reales pendientes</p>
                </div>
              </div>
            )}
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={MOCK_EVOL} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradQuiebres" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#16a34a" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="semana"
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                  domain={[0, 25]}
                />
                <Tooltip
                  formatter={(v: number) => [`${v.toFixed(2)}%`, "% quiebres"]}
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <ReferenceLine y={15} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" strokeOpacity={0.5} label={{ value: "objetivo 15%", position: "insideTopRight", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Area
                  type="monotone"
                  dataKey="pct"
                  stroke="#16a34a"
                  strokeWidth={2.5}
                  fill="url(#gradQuiebres)"
                  dot={{ fill: "#16a34a", strokeWidth: 0, r: 4 }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                  label={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", formatter: (v: number) => `${v}%` }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* SKU Ranking */}
      <Card className="shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-baseline justify-between">
          <div>
            <p className="font-semibold text-sm text-foreground">SKUs con más días en quiebre en el periodo</p>
            <p className="text-xs text-muted-foreground mt-0.5">De mayor a menor acumulado de días sin stock</p>
          </div>
          <span className="text-xs text-muted-foreground">Filtros: proveedor · marca · SKU · categoría</span>
        </div>
        <div className="overflow-x-auto relative">
          {pending && (
            <div className="absolute inset-0 z-10 bg-background/60 backdrop-blur-[2px] flex items-center justify-center">
              <p className="text-xs font-semibold text-muted-foreground">Datos reales pendientes</p>
            </div>
          )}
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-muted/20 border-b border-border">
              <tr>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs w-12">#</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">SKU</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Descripción</th>
                <th className="text-left px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Proveedor</th>
                <th className="text-center px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Cat.</th>
                <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider text-xs">Días en quiebre</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_SKU_RANKING.map((row) => {
                const m = CATEGORY_META[row.cat as CatKey];
                const maxDias = MOCK_SKU_RANKING[0].dias;
                return (
                  <tr key={row.rank} className="border-t border-border hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-black ${
                        row.rank === 1 ? "bg-amber-100 text-amber-700" :
                        row.rank === 2 ? "bg-slate-100 text-slate-600" :
                        row.rank === 3 ? "bg-orange-100 text-orange-700" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-foreground">{row.sku}</td>
                    <td className="px-4 py-3 text-foreground max-w-[220px] truncate">{row.descripcion}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{row.proveedor}</td>
                    <td className="px-4 py-3 text-center">
                      {m && (
                        <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold border ${m.colorBg} ${m.colorText} ${m.colorBorder}`}>
                          {m.short}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-20 h-1.5 bg-muted/40 rounded-full overflow-hidden">
                          <div className="h-full bg-red-400 rounded-full" style={{ width: `${(row.dias / maxDias) * 100}%` }} />
                        </div>
                        <span className="font-bold text-foreground tabular-nums w-6 text-right">{row.dias}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

type PageView = "hoy" | "evolucion";

function formatTimestamp(d: Date): string {
  return d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    + " · "
    + d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
}

export default function Quiebres() {
  const [pageView, setPageView] = useState<PageView>("hoy");
  const [activeTab, setActiveTab] = useState<Tab>("resumen");
  const [selectedCats, setSelectedCats] = useState<CatKey[]>([]);
  const [detailProveedor, setDetailProveedor] = useState<string | null>(null);
  const [loadedAt] = useState(() => new Date());

  const { data: summary, isLoading: isSummaryLoading } = useGetQuiebresSummary();
  const { data: tableRows, isLoading: isTableLoading }  = useGetQuiebresTable();

  const hasData   = summary?.hasData ?? false;
  const isLoading = isSummaryLoading || isTableLoading;
  const total     = summary?.totalArticulos ?? 0;
  const rows      = tableRows ?? [];

  const handleProveedorClick = (proveedor: string) => {
    setDetailProveedor(proveedor);
    setActiveTab("detalle");
  };

  const handleClearProveedor = () => {
    setDetailProveedor(null);
  };

  return (
    <div className="space-y-5">
      {/* Header with page-level tabs */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Quiebres</h1>
          <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>Última actualización: {formatTimestamp(loadedAt)}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1 self-center">
          <button
            onClick={() => setPageView("hoy")}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
              pageView === "hoy"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Quiebres hoy
          </button>
          <button
            onClick={() => setPageView("evolucion")}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
              pageView === "evolucion"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Evolución
          </button>
        </div>
      </div>

      {/* Evolución view */}
      {pageView === "evolucion" && <EvolucionTab />}

      {/* Quiebres hoy view */}
      {pageView === "hoy" && !isLoading && !hasData && (
        <div className="rounded-lg border border-border bg-muted/10 py-24 text-center">
          <TrendingDown className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-base font-semibold text-foreground mb-2">Sin datos de quiebres</p>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">Sincronizá los datos para ver la situación actual.</p>
        </div>
      )}

      {pageView === "hoy" && (isLoading || hasData) && (<>

      {/* Top KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Artículos quebrados */}
        <Card className="shadow-sm border-red-100 overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-red-50 px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-red-600 mb-1">Artículos quebrados</p>
              {isSummaryLoading
                ? <Skeleton className="h-9 w-24 mt-1" />
                : <p className="text-3xl font-black tracking-tight text-foreground">{formatNumber(total)}</p>
              }
              <p className="text-xs text-muted-foreground mt-1">Con stock ≤ 0 hoy</p>
            </div>
            <div className="h-1 bg-red-400" />
          </CardContent>
        </Card>

        {/* Artículos activos */}
        <Card className="shadow-sm border-emerald-100 overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-emerald-50 px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 mb-1">Artículos activos</p>
              {isSummaryLoading
                ? <Skeleton className="h-9 w-24 mt-1" />
                : summary?.articulosActivos != null
                  ? <p className="text-3xl font-black tracking-tight text-foreground">{formatNumber(summary.articulosActivos)}</p>
                  : <p className="text-3xl font-black tracking-tight text-muted-foreground">—</p>
              }
              <p className="text-xs text-emerald-700/60 mt-1">Universo total del catálogo</p>
            </div>
            <div className="h-1 bg-emerald-300" />
          </CardContent>
        </Card>

        {/* % de quiebres */}
        {(() => {
          const pct = summary?.pctQuiebres ?? null;
          const bgColor   = pct == null ? "bg-slate-50"    : pct <= 10 ? "bg-emerald-50"  : pct <= 20 ? "bg-amber-50"  : "bg-red-50";
          const barColor  = pct == null ? "bg-slate-200"   : pct <= 10 ? "bg-emerald-400" : pct <= 20 ? "bg-amber-400" : "bg-red-400";
          const labelColor= pct == null ? "text-slate-500" : pct <= 10 ? "text-emerald-600": pct <= 20 ? "text-amber-600": "text-red-600";
          const textColor = pct == null ? "text-muted-foreground" : pct <= 10 ? "text-emerald-700" : pct <= 20 ? "text-amber-700" : "text-red-700";
          const borderColor=pct == null ? "border-slate-100": pct <= 10 ? "border-emerald-100": pct <= 20 ? "border-amber-100": "border-red-100";
          return (
            <Card className={`shadow-sm ${borderColor} overflow-hidden`}>
              <CardContent className="p-0">
                <div className={`${bgColor} px-5 py-4`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${labelColor} mb-1`}>% de quiebres</p>
                  {isSummaryLoading
                    ? <Skeleton className="h-9 w-24 mt-1" />
                    : pct != null
                      ? <p className={`text-3xl font-black tracking-tight ${textColor}`}>{pct.toFixed(1)}%</p>
                      : <p className="text-3xl font-black tracking-tight text-muted-foreground">—</p>
                  }
                  <p className={`text-xs mt-1 ${textColor} opacity-60`}>Quebrados / artículos activos</p>
                </div>
                <div className={`h-1 ${barColor}`} />
              </CardContent>
            </Card>
          );
        })()}
      </div>


      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        <button
          onClick={() => setActiveTab("resumen")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all -mb-px ${
            activeTab === "resumen"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          Resumen
        </button>
        <button
          onClick={() => setActiveTab("detalle")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all -mb-px ${
            activeTab === "detalle"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          Detalle SKU
          {detailProveedor && (
            <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full">
              {detailProveedor.split(" ")[0]}
            </span>
          )}
        </button>
      </div>

      {/* Tab content */}
      {activeTab === "resumen" && (
        <ResumenTab
          allRows={rows}
          selectedCats={selectedCats}
          onToggleCat={(k) => setSelectedCats((prev) => prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k])}
          onClearCats={() => setSelectedCats([])}
          totalBroken={total}
          articulosActivos={summary?.articulosActivos ?? null}
          catActivos={summary?.catActivos ?? null}
          onProveedorClick={handleProveedorClick}
          isLoading={isLoading}
        />
      )}

      {activeTab === "detalle" && (
        <DetalleTab
          allRows={rows}
          initialProveedor={detailProveedor}
          onClearProveedor={handleClearProveedor}
        />
      )}
    </>)}
    </div>
  );
}
