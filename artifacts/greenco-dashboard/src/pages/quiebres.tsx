import { useState, useMemo } from "react";
import {
  useGetQuiebresSummary,
  useGetQuiebresTable,
} from "@workspace/api-client-react";
import type { QuiebresTableRow } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingDown, Search, ChevronDown, ChevronRight, X } from "lucide-react";
import { formatNumber } from "@/lib/formatters";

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

function CategoryCard({ catKey, count, pct }: { catKey: CatKey; count: number; pct: number }) {
  const m = CATEGORY_META[catKey];
  return (
    <Card className={`shadow-sm border ${m.colorBorder} overflow-hidden`}>
      <CardContent className="p-0">
        <div className={`${m.colorBg} px-5 py-4 flex items-start justify-between gap-2`}>
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-widest ${m.colorText} mb-1`}>{m.label}</p>
            <p className="text-3xl font-bold text-foreground tracking-tight">{formatNumber(count)}</p>
            <p className="text-xs text-muted-foreground mt-1">artículos en quiebre</p>
          </div>
          <div className="text-right">
            <p className={`text-2xl font-black ${m.colorText} tabular-nums`}>{pct.toFixed(1)}%</p>
            <p className="text-[10px] text-muted-foreground font-medium">del total</p>
          </div>
        </div>
        <div className="h-1.5 bg-muted/40">
          <div className={`h-full ${m.colorBar} transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Tab: Resumen
// ---------------------------------------------------------------------------

function ResumenTab({
  allRows,
  selectedCats,
  totalBroken,
  onProveedorClick,
  isLoading,
}: {
  allRows: QuiebresTableRow[];
  selectedCats: CatKey[];
  totalBroken: number;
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

  // Category stats (relative to total broken, not filtered)
  const catStats = useMemo(() => {
    const map = new Map<CatKey, number>();
    for (const r of allRows) {
      const k = normalizeCat(r.categoria || "");
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return CAT_ORDER
      .filter((k) => (selectedCats.length === 0 ? map.has(k) : selectedCats.includes(k)))
      .map((k) => ({
        catKey: k,
        count: map.get(k) ?? 0,
        pct: totalBroken > 0 ? ((map.get(k) ?? 0) / totalBroken) * 100 : 0,
      }));
  }, [allRows, selectedCats, totalBroken]);

  // Provider stats
  const byProveedorAll = useMemo(() => {
    const map = new Map<string, { articulos: number; cats: Set<CatKey> }>();
    for (const r of filtered) {
      const key = r.proveedor || "Sin proveedor";
      const cur = map.get(key) ?? { articulos: 0, cats: new Set<CatKey>() };
      cur.articulos += 1;
      cur.cats.add(normalizeCat(r.categoria || ""));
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
      {/* Filtered KPI */}
      {selectedCats.length > 0 && (
        <div className="bg-muted/20 border border-border rounded-lg px-4 py-3 flex items-center gap-3 flex-wrap">
          <span className="text-sm font-semibold text-foreground">
            Mostrando {formatNumber(filteredTotal)} artículos
          </span>
          <span className="text-muted-foreground text-sm">
            ({filteredTotal > 0 && totalBroken > 0 ? ((filteredTotal / totalBroken) * 100).toFixed(1) : 0}% del total quebrado)
          </span>
          <div className="flex gap-1 ml-2">
            {selectedCats.map((k) => catBadge(k))}
          </div>
        </div>
      )}

      {/* Category cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {catStats.map((s) => <CategoryCard key={s.catKey} {...s} />)}
      </div>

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
                      <span className="text-muted-foreground font-normal"> / —</span>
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
                    <span className="text-muted-foreground font-normal"> / —</span>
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
  const [proveedorFilter, setProveedorFilter] = useState(initialProveedor ?? "");
  const [catFilter, setCatFilter] = useState<CatKey[]>([]);
  const [search, setSearch] = useState("");
  const [groupMode, setGroupMode] = useState<GroupMode>("proveedor");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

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
          <div className="flex items-center gap-2 bg-primary/10 border border-primary/30 rounded-full px-3 py-1">
            <span className="text-xs font-semibold text-primary">{initialProveedor}</span>
            <button onClick={onClearProveedor} className="text-primary/60 hover:text-primary transition-colors">
              <X className="w-3 h-3" />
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
          const reclamar = rows.filter((r) => r.accionSugerida === "RECLAMAR_ENTREGA").length;
          const emitir   = rows.filter((r) => r.accionSugerida === "EMITIR_OC").length;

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
                    {rows.length} {rows.length === 1 ? "artículo" : "artículos"}
                  </span>
                  {reclamar > 0 && (
                    <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5 shrink-0">
                      {reclamar} reclamar
                    </span>
                  )}
                  {emitir > 0 && (
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 shrink-0">
                      {emitir} emitir OC
                    </span>
                  )}
                </div>
                <div className="shrink-0 text-muted-foreground">
                  {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </div>
              </button>

              {/* SKU table */}
              {isOpen && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs min-w-[700px]">
                    <thead className="bg-muted/10 border-b border-border">
                      <tr>
                        {groupMode === "categoria" && (
                          <th className="text-left px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Proveedor</th>
                        )}
                        <th className="text-left px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Cód. Modelo</th>
                        <th className="text-left px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Descripción</th>
                        {groupMode === "proveedor" && (
                          <th className="text-center px-3 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Cat.</th>
                        )}
                        <th className="text-right px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Vta. Semanal</th>
                        <th className="text-right px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">LT (días)</th>
                        <th className="text-right px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Stock Seg.</th>
                        <th className="text-right px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Pend. OC</th>
                        <th className="text-right px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">A Pedir</th>
                        <th className="text-center px-4 py-2 font-semibold text-muted-foreground uppercase tracking-wider">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, i) => {
                        const cat = normalizeCat(row.categoria || "");
                        const as_ = ACCION_STYLE[row.accionSugerida];
                        const rowBg = row.accionSugerida === "RECLAMAR_ENTREGA" ? "bg-red-50/30" : row.accionSugerida === "EMITIR_OC" ? "bg-blue-50/20" : "";
                        return (
                          <tr key={i} className={`border-t border-border hover:bg-muted/10 transition-colors ${rowBg}`}>
                            {groupMode === "categoria" && (
                              <td className="px-4 py-2 text-xs text-muted-foreground font-medium truncate max-w-[160px]" title={row.proveedor}>{row.proveedor}</td>
                            )}
                            <td className="px-4 py-2 font-mono font-semibold text-foreground">{row.codModelo}</td>
                            <td className="px-4 py-2 text-foreground max-w-[200px] truncate" title={row.descripcion}>{row.descripcion || "—"}</td>
                            {groupMode === "proveedor" && (
                              <td className="px-3 py-2 text-center">{catBadge(cat)}</td>
                            )}
                            <td className="px-4 py-2 text-right text-muted-foreground">{formatNumber(Math.round(row.ventaSemanal))} u</td>
                            <td className="px-4 py-2 text-right text-muted-foreground">{row.leadTimeDias}</td>
                            <td className="px-4 py-2 text-right text-muted-foreground">{formatNumber(Math.round(row.stockSeguridad))}</td>
                            <td className="px-4 py-2 text-right text-muted-foreground">{formatNumber(Math.round(row.cantidadPendienteOc))}</td>
                            <td className={`px-4 py-2 text-right font-bold ${as_ ? as_.text : "text-foreground"}`}>
                              {formatNumber(Math.round(row.cantidadAPedir))} u
                            </td>
                            <td className="px-4 py-2 text-center">{accionBadge(row.accionSugerida)}</td>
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
// Main page
// ---------------------------------------------------------------------------

export default function Quiebres() {
  const [activeTab, setActiveTab] = useState<Tab>("resumen");
  const [selectedCats, setSelectedCats] = useState<CatKey[]>([]);
  const [detailProveedor, setDetailProveedor] = useState<string | null>(null);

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
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">Sincronizá los datos para ver la situación actual.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + top KPIs */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Quiebres</h1>
        <p className="text-sm text-muted-foreground mt-1">Artículos con stock en cero o negativo — situación del día</p>
      </div>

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
        <Card className="shadow-sm border-slate-100 overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-slate-50 px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Artículos activos</p>
              {isSummaryLoading
                ? <Skeleton className="h-9 w-24 mt-1" />
                : <p className="text-3xl font-black tracking-tight text-muted-foreground">—</p>
              }
              <p className="text-xs text-muted-foreground mt-1">Universo total del catálogo</p>
            </div>
            <div className="h-1 bg-slate-200" />
          </CardContent>
        </Card>

        {/* % de quiebres */}
        <Card className="shadow-sm border-slate-100 overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-slate-50 px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">% de quiebres</p>
              {isSummaryLoading
                ? <Skeleton className="h-9 w-24 mt-1" />
                : <p className="text-3xl font-black tracking-tight text-muted-foreground">—</p>
              }
              <p className="text-xs text-muted-foreground mt-1">Quebrados / artículos activos</p>
            </div>
            <div className="h-1 bg-slate-200" />
          </CardContent>
        </Card>
      </div>

      {/* Secondary strip: proveedores + filtro */}
      <div className="flex flex-wrap items-center gap-4 bg-muted/10 border border-border rounded-xl px-5 py-3.5">
        {isSummaryLoading ? (
          <Skeleton className="h-7 w-40" />
        ) : (
          <>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Proveedores afectados</p>
              <p className="text-xl font-bold tracking-tight text-foreground">{summary?.proveedoresAfectados ?? 0}</p>
            </div>
            <div className="w-px h-8 bg-border" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Filtrar categoría</p>
              <CategoryFilter selected={selectedCats} onChange={setSelectedCats} />
            </div>
          </>
        )}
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
          totalBroken={total}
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
    </div>
  );
}
