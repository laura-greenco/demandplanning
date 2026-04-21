import { useState, useEffect, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  BellRing, AlertTriangle, TrendingDown, Users,
  PackageX, BarChart3, MessageCircleWarning, ShieldAlert,
  ArrowUpRight, ArrowDownRight, Minus, Loader2, Hash, RefreshCw, DollarSign,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

// ---------------------------------------------------------------------------
// Types & mock data
// ---------------------------------------------------------------------------

type Urgencia = "critica" | "moderada" | "baja";

interface FaltanteRow {
  sku: string;
  descripcion: string;
  proveedor: string;
  cat: string;
  urgencia: Urgencia;
  stockActual: number;
  diasCobertura: number;
  vtaSemanal: number;
  diasAtras: number;
}

interface FillRateRow {
  proveedor: string;
  fillRate: number;
  meta: number;
  gap: number;
  skusAfectados: number;
  tendencia: "baja" | "estable" | "sube";
}

interface ReclamoRow {
  id: string;
  fecha: string;
  cliente: string;
  canal: string;
  vendedor: string;
  zona: string;
  sku: string;
  descripcion: string;
  marca: string;
  faltante: number;
  urgencia: Urgencia;
  estado: "abierto" | "en_proceso" | "cerrado";
}

interface ApiReclamo {
  id: number;
  reportDate: string;
  vendedor: string;
  zona: string;
  channel: string;
  clientName: string;
  marcaNombre: string | null;
  productoNombre: string | null;
  codModelo: string | null;
  quantityMissing: number;
  status: string;
  priority: string;
  managementStatus: string;
}

function mapApiReclamo(r: ApiReclamo): ReclamoRow {
  const mgmt = r.managementStatus?.toLowerCase() ?? "";
  let estado: ReclamoRow["estado"] = "abierto";
  if (mgmt === "en_proceso" || mgmt === "en proceso") estado = "en_proceso";
  else if (mgmt === "cerrado" || mgmt === "resuelto" || mgmt === "closed") estado = "cerrado";

  const prio = r.priority?.toLowerCase() ?? "normal";
  const urgencia: Urgencia = prio === "alto" || prio === "alta" || prio === "high" ? "critica"
    : prio === "medio" || prio === "media" || prio === "medium" ? "moderada"
    : "baja";

  const fechaRaw = r.reportDate ? r.reportDate.slice(5, 10).replace("-", "/") : "—";

  return {
    id: `RCL-${String(r.id).padStart(4, "0")}`,
    fecha: fechaRaw,
    cliente: r.clientName ?? "—",
    canal: r.channel ?? "—",
    vendedor: r.vendedor ?? "—",
    zona: r.zona ?? "—",
    sku: r.codModelo ?? "—",
    descripcion: r.productoNombre ?? "—",
    marca: r.marcaNombre ?? "—",
    faltante: r.quantityMissing ?? 0,
    urgencia,
    estado,
  };
}

function useReclamos() {
  const [rows, setRows] = useState<ReclamoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/reclamos/list")
      .then((r) => r.json())
      .then((data: { ok: boolean; reports: ApiReclamo[] }) => {
        if (!data.ok) throw new Error("API error");
        setRows((data.reports ?? []).map(mapApiReclamo));
        setError(null);
      })
      .catch(() => setError("No se pudo cargar los reclamos"))
      .finally(() => setLoading(false));
  }, []);

  return { rows, loading, error };
}

// ---------------------------------------------------------------------------
// Hook: real faltantes from quiebres API
// ---------------------------------------------------------------------------

interface ApiFaltante {
  sku: string; descripcion: string; proveedor: string; cat: string;
  urgencia: Urgencia; stockActual: number; diasCobertura: number;
  vtaSemanal: number; cantidadAPedir: number; accionSugerida: string;
  diasDemora: number | null; diasAtras: number;
}

function useFaltantes() {
  const [rows, setRows] = useState<FaltanteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/alerta/faltantes")
      .then((r) => r.json())
      .then((data: { ok: boolean; faltantes: ApiFaltante[] }) => {
        if (!data.ok) throw new Error("API error");
        setRows(data.faltantes ?? []);
        setError(null);
      })
      .catch(() => setError("No se pudo cargar los faltantes"))
      .finally(() => setLoading(false));
  }, []);

  return { rows, loading, error };
}

// ---------------------------------------------------------------------------
// Hook: real fill rate by proveedor from API
// ---------------------------------------------------------------------------

function useFillRateProvs() {
  const [rows, setRows] = useState<FillRateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/alerta/fill-rate")
      .then((r) => r.json())
      .then((data: { ok: boolean; proveedores: FillRateRow[] }) => {
        if (!data.ok) throw new Error("API error");
        setRows(data.proveedores ?? []);
        setError(null);
      })
      .catch(() => setError("No se pudo cargar el fill rate"))
      .finally(() => setLoading(false));
  }, []);

  return { rows, loading, error };
}

// ---------------------------------------------------------------------------
// Combined hook used by ResumenTab
// ---------------------------------------------------------------------------

function useAlertaData() {
  const faltantes  = useFaltantes();
  const fillRate   = useFillRateProvs();
  const reclamos   = useReclamos();

  const loading = faltantes.loading || fillRate.loading || reclamos.loading;
  const error   = faltantes.error ?? fillRate.error ?? reclamos.error ?? null;

  return { faltantes: faltantes.rows, fillRate: fillRate.rows, reclamos: reclamos.rows, loading, error };
}


// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const CAT_COLORS: Record<string, string> = {
  A: "bg-red-100 text-red-700 border-red-200",
  B: "bg-amber-100 text-amber-700 border-amber-200",
  C: "bg-blue-100 text-blue-700 border-blue-200",
};

const URGENCIA_STYLES: Record<Urgencia, { badge: string; dot: string; label: string }> = {
  critica:  { badge: "bg-red-100 text-red-700 border-red-200",     dot: "bg-red-500",   label: "Crítica"  },
  moderada: { badge: "bg-amber-100 text-amber-700 border-amber-200", dot: "bg-amber-500", label: "Moderada" },
  baja:     { badge: "bg-slate-100 text-slate-600 border-slate-200", dot: "bg-slate-400", label: "Baja"     },
};

const ESTADO_STYLES: Record<ReclamoRow["estado"], string> = {
  abierto:    "bg-red-100 text-red-700 border-red-200",
  en_proceso: "bg-amber-100 text-amber-700 border-amber-200",
  cerrado:    "bg-emerald-100 text-emerald-700 border-emerald-200",
};

const ESTADO_LABELS: Record<ReclamoRow["estado"], string> = {
  abierto:    "Abierto",
  en_proceso: "En proceso",
  cerrado:    "Cerrado",
};

function UrgenciaBadge({ urgencia }: { urgencia: Urgencia }) {
  const s = URGENCIA_STYLES[urgencia];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide border rounded-full px-2 py-0.5 ${s.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function CatBadge({ cat }: { cat: string }) {
  return (
    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold border ${CAT_COLORS[cat] ?? "bg-slate-100 text-slate-600 border-slate-200"}`}>
      {cat}
    </span>
  );
}

// ---------------------------------------------------------------------------
// KPI card
// ---------------------------------------------------------------------------

function KpiCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color: string;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5 flex items-start gap-4">
        <div className={`p-2.5 rounded-lg ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold mt-0.5">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Cross-module SKU ranking (aggregates all three sources)
// ---------------------------------------------------------------------------

interface SkuRiesgo {
  sku: string;
  descripcion: string;
  proveedor: string;
  cat: string;
  faltante: boolean;
  faltanteUrgencia?: Urgencia;
  diasCobertura?: number;
  fillRateBajo: boolean;
  fillRateVal?: number;
  reclamo: boolean;
  reclamoUrgencia?: Urgencia;
  reclamoCliente?: string;
  problemCount: number;
}

const URGENCIA_ORDER: Record<Urgencia, number> = { critica: 3, moderada: 2, baja: 1 };

function buildSkuRanking(
  faltantes: FaltanteRow[] = [],
  fillRateProvs: FillRateRow[] = [],
  reclamos: ReclamoRow[] = [],
): SkuRiesgo[] {
  const proveedoresConFalla = new Set((fillRateProvs ?? []).map((f) => f.proveedor));
  const fillRateByProv      = Object.fromEntries((fillRateProvs ?? []).map((f) => [f.proveedor, f.fillRate]));
  const map = new Map<string, SkuRiesgo>();

  for (const f of (faltantes ?? [])) {
    map.set(f.sku, {
      sku: f.sku, descripcion: f.descripcion, proveedor: f.proveedor, cat: f.cat,
      faltante: true, faltanteUrgencia: f.urgencia, diasCobertura: f.diasCobertura,
      fillRateBajo: proveedoresConFalla.has(f.proveedor),
      fillRateVal:  proveedoresConFalla.has(f.proveedor) ? fillRateByProv[f.proveedor] : undefined,
      reclamo: false, problemCount: 0,
    });
  }

  for (const r of (reclamos ?? [])) {
    if (map.has(r.sku)) {
      const e = map.get(r.sku)!;
      e.reclamo         = true;
      e.reclamoUrgencia = r.urgencia;
      e.reclamoCliente  = r.cliente;
    } else if (r.sku && r.sku !== "—") {
      map.set(r.sku, {
        sku: r.sku, descripcion: r.descripcion, proveedor: "—", cat: "—",
        faltante: false, fillRateBajo: false,
        reclamo: true, reclamoUrgencia: r.urgencia, reclamoCliente: r.cliente,
        problemCount: 0,
      });
    }
  }

  for (const e of map.values()) {
    e.problemCount = [e.faltante, e.fillRateBajo, e.reclamo].filter(Boolean).length;
  }

  return [...map.values()].sort((a, b) => {
    if (b.problemCount !== a.problemCount) return b.problemCount - a.problemCount;
    const scoreA = Math.max(
      URGENCIA_ORDER[a.faltanteUrgencia ?? "baja"],
      URGENCIA_ORDER[a.reclamoUrgencia  ?? "baja"],
    );
    const scoreB = Math.max(
      URGENCIA_ORDER[b.faltanteUrgencia ?? "baja"],
      URGENCIA_ORDER[b.reclamoUrgencia  ?? "baja"],
    );
    return scoreB - scoreA;
  });
}

// ---------------------------------------------------------------------------
// Tab: Resumen General
// ---------------------------------------------------------------------------

const MODULE_TAG: Record<string, { label: string; color: string }> = {
  faltante:  { label: "Faltante op.",    color: "bg-red-100 text-red-700 border-red-200"          },
  fill_rate: { label: "Falla fill rate", color: "bg-violet-100 text-violet-700 border-violet-200" },
  reclamo:   { label: "Reclamo cliente", color: "bg-amber-100 text-amber-700 border-amber-200"    },
};

function ResumenTab() {
  const { faltantes, fillRate, reclamos, loading, error } = useAlertaData();

  const ranking = buildSkuRanking(faltantes, fillRate, reclamos);

  const multiproblema = ranking.filter((r) => r.problemCount >= 2).length;
  const conFaltante   = ranking.filter((r) => r.faltante).length;
  const conReclamo    = ranking.filter((r) => r.reclamo).length;
  const conFillRate   = ranking.filter((r) => r.fillRateBajo).length;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={ShieldAlert}          label="SKUs con 2+ problemas"     value={loading ? "…" : multiproblema} sub="Mayor riesgo para el servicio"    color="bg-red-100 text-red-700"       />
        <KpiCard icon={PackageX}             label="Con faltante operativo"     value={loading ? "…" : conFaltante}   sub="Stock bajo o agotado"             color="bg-red-100 text-red-700"       />
        <KpiCard icon={BarChart3}            label="Con falla fill rate"        value={loading ? "…" : conFillRate}   sub="Proveedor bajo meta"              color="bg-violet-100 text-violet-700" />
        <KpiCard icon={MessageCircleWarning} label="Con reclamo de cliente"     value={loading ? "…" : conReclamo}    sub="Queja activa de cadena"           color="bg-amber-100 text-amber-700"   />
      </div>

      {/* Resumen por módulo */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { key: "faltante",  label: "Faltantes Operativos", count: conFaltante,   criticas: ranking.filter((r) => r.faltante && r.faltanteUrgencia === "critica").length,   mod: MODULE_TAG.faltante  },
          { key: "fill_rate", label: "Fallas Fill Rate",     count: conFillRate,   criticas: ranking.filter((r) => r.fillRateBajo && r.faltanteUrgencia === "critica").length, mod: MODULE_TAG.fill_rate },
          { key: "reclamo",   label: "Reclamos Clientes",    count: conReclamo,    criticas: ranking.filter((r) => r.reclamo && r.reclamoUrgencia === "critica").length,       mod: MODULE_TAG.reclamo   },
        ].map(({ key, label, count, criticas: crit, mod }) => (
          <Card key={key} className="shadow-sm">
            <CardContent className="p-5">
              <span className={`inline-block text-[10px] font-bold uppercase tracking-wide border rounded-full px-2 py-0.5 mb-3 ${mod.color}`}>{mod.label}</span>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
              <p className="text-3xl font-bold">{loading ? "…" : count} <span className="text-sm font-normal text-muted-foreground">SKUs</span></p>
              {!loading && crit > 0 && (
                <p className="text-xs text-red-600 font-semibold mt-1">{crit} crítico{crit !== 1 ? "s" : ""}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Ranking de SKUs por problemas */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">SKUs con mayores problemas</p>
              <p className="text-xs text-muted-foreground mt-0.5">Unificado entre Faltantes · Fill Rate · Reclamos — ordenado por cantidad de módulos afectados</p>
            </div>
            {loading
              ? <span className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0 ml-4"><Loader2 className="w-3 h-3 animate-spin" />Cargando…</span>
              : error
                ? <span className="text-xs text-red-500 shrink-0 ml-4">{error}</span>
                : <span className="text-xs text-muted-foreground shrink-0 ml-4">{ranking.length} SKUs · datos reales</span>
            }
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-center px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide w-10">Rank</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">SKU</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Descripción</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
                  <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cat.</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Módulos afectados</th>
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((row, i) => (
                  <tr
                    key={row.sku}
                    className={`border-b border-border last:border-0 ${
                      row.problemCount >= 2
                        ? "bg-red-50/40"
                        : i % 2 === 0 ? "" : "bg-muted/10"
                    }`}
                  >
                    {/* Rank badge */}
                    <td className="px-5 py-3 text-center">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold ${
                        i === 0 ? "bg-red-600 text-white" :
                        i === 1 ? "bg-red-400 text-white" :
                        i === 2 ? "bg-amber-500 text-white" :
                        "bg-muted text-muted-foreground"
                      }`}>{i + 1}</span>
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold">{row.sku}</td>
                    <td className="px-3 py-3 text-foreground max-w-[180px] truncate">{row.descripcion}</td>
                    <td className="px-3 py-3 text-muted-foreground">{row.proveedor}</td>
                    <td className="px-3 py-3 text-center">
                      {row.cat !== "—" ? <CatBadge cat={row.cat} /> : <span className="text-muted-foreground">—</span>}
                    </td>
                    {/* Module tags */}
                    <td className="px-3 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {row.faltante && (
                          <span className={`text-[10px] font-semibold border rounded-full px-1.5 py-0.5 ${MODULE_TAG.faltante.color}`}>
                            Faltante op.
                          </span>
                        )}
                        {row.fillRateBajo && (
                          <span className={`text-[10px] font-semibold border rounded-full px-1.5 py-0.5 ${MODULE_TAG.fill_rate.color}`}>
                            Fill rate {row.fillRateVal}%
                          </span>
                        )}
                        {row.reclamo && (
                          <span className={`text-[10px] font-semibold border rounded-full px-1.5 py-0.5 ${MODULE_TAG.reclamo.color}`}>
                            Reclamo
                          </span>
                        )}
                      </div>
                    </td>
                    {/* Detail */}
                    <td className="px-5 py-3 text-muted-foreground max-w-[200px]">
                      <div className="space-y-0.5">
                        {row.faltante && (
                          <p>
                            <UrgenciaBadge urgencia={row.faltanteUrgencia!} />
                            {" · "}
                            {row.diasCobertura === 0 ? "Sin stock" : `${row.diasCobertura}d cobertura`}
                          </p>
                        )}
                        {row.reclamo && (
                          <p className="text-[11px]">Reclamo de {row.reclamoCliente}</p>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hook: Faltantes Operativos CSV (Google Sheets)
// ---------------------------------------------------------------------------

interface CsvFaltanteRow {
  fecha: string;
  codModelo: string;
  descripcion: string;
  proveedor: string;
  marca: string;
  ocurrencias: number;
  cantTotal: number;
  montoTotal: number;
}

interface FaltantesCsvResponse {
  ok: boolean;
  rows: CsvFaltanteRow[];
  minFecha: string | null;
  maxFecha: string | null;
  total: number;
  error?: string;
}

function useFaltantesCSV() {
  const [data, setData] = useState<FaltantesCsvResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/faltantes/csv")
      .then((r) => r.json())
      .then((d: FaltantesCsvResponse) => {
        if (!d.ok) throw new Error(d.error ?? "API error");
        setData(d);
        setError(null);
      })
      .catch((e) => setError(e?.message ?? "No se pudo cargar los faltantes"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return { data, loading, error, reload: load };
}

// ---------------------------------------------------------------------------
// Tab: Faltantes Operativos
// ---------------------------------------------------------------------------

function FaltantesTab() {
  const { data, loading, error, reload } = useFaltantesCSV();

  const [desde, setDesde] = useState<string>("");
  const [hasta, setHasta] = useState<string>("");

  // Init date range once data arrives
  useEffect(() => {
    if (data?.minFecha && !desde) setDesde(data.minFecha);
    if (data?.maxFecha && !hasta) setHasta(data.maxFecha);
  }, [data]);

  // Filter + aggregate
  const aggregated = useMemo(() => {
    if (!data?.rows) return [];
    const filtered = data.rows.filter((r) => {
      if (desde && r.fecha < desde) return false;
      if (hasta && r.fecha > hasta) return false;
      return true;
    });

    const map = new Map<string, {
      codModelo: string; descripcion: string; proveedor: string; marca: string;
      ocurrencias: number; cantTotal: number; montoTotal: number;
    }>();

    for (const r of filtered) {
      const key = `${r.codModelo}|${r.proveedor}`;
      const existing = map.get(key);
      if (existing) {
        existing.ocurrencias += r.ocurrencias;
        existing.cantTotal   += r.cantTotal;
        existing.montoTotal  += r.montoTotal;
      } else {
        map.set(key, {
          codModelo:   r.codModelo,
          descripcion: r.descripcion,
          proveedor:   r.proveedor,
          marca:       r.marca,
          ocurrencias: r.ocurrencias,
          cantTotal:   r.cantTotal,
          montoTotal:  r.montoTotal,
        });
      }
    }

    return [...map.values()].sort((a, b) => b.ocurrencias - a.ocurrencias);
  }, [data, desde, hasta]);

  const totalSkus        = aggregated.length;
  const totalOcurrencias = aggregated.reduce((s, r) => s + r.ocurrencias, 0);
  const totalMonto       = aggregated.reduce((s, r) => s + r.montoTotal, 0);
  const top15            = aggregated.slice(0, 15);

  const BAR_COLOR = "#16a34a";

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Desde</label>
          <input
            type="date"
            value={desde}
            min={data?.minFecha ?? undefined}
            max={data?.maxFecha ?? undefined}
            onChange={(e) => setDesde(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Hasta</label>
          <input
            type="date"
            value={hasta}
            min={data?.minFecha ?? undefined}
            max={data?.maxFecha ?? undefined}
            onChange={(e) => setHasta(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button
          onClick={reload}
          className="h-9 inline-flex items-center gap-1.5 px-3 rounded-md border border-input text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar
        </button>
        {loading && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />Cargando…
          </span>
        )}
        {error && <span className="text-xs text-red-500">{error}</span>}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          icon={Hash}
          label="SKUs distintos en el período"
          value={loading ? "…" : totalSkus.toLocaleString("es-AR")}
          sub="Artículos con al menos un faltante"
          color="bg-red-100 text-red-700"
        />
        <KpiCard
          icon={PackageX}
          label="Total de ocurrencias"
          value={loading ? "…" : totalOcurrencias.toLocaleString("es-AR")}
          sub="Suma de faltantes registrados"
          color="bg-amber-100 text-amber-700"
        />
        <KpiCard
          icon={DollarSign}
          label="Monto del período"
          value={loading ? "…" : `$ ${totalMonto.toLocaleString("es-AR", { maximumFractionDigits: 0 })}`}
          sub="Impacto económico total"
          color="bg-emerald-100 text-emerald-700"
        />
      </div>

      {/* Bar chart — top 15 */}
      {!loading && top15.length > 0 && (
        <Card className="shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm font-bold mb-1">Top 15 SKUs por ocurrencias</p>
            <p className="text-xs text-muted-foreground mb-4">Artículos con mayor frecuencia de faltante en el período seleccionado</p>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={top15.map((r) => ({ name: r.codModelo, ocurrencias: r.ocurrencias, descripcion: r.descripcion }))}
                layout="vertical"
                margin={{ top: 0, right: 24, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={68}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as { name: string; ocurrencias: number; descripcion: string };
                    return (
                      <div className="rounded-lg border border-border bg-background shadow-md px-3 py-2 text-xs">
                        <p className="font-bold text-foreground">{d.name}</p>
                        <p className="text-muted-foreground truncate max-w-[200px]">{d.descripcion}</p>
                        <p className="mt-1 font-semibold text-foreground">{d.ocurrencias.toLocaleString("es-AR")} ocurrencias</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="ocurrencias" radius={[0, 4, 4, 0]}>
                  {top15.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? "#dc2626" : i < 3 ? "#f59e0b" : BAR_COLOR} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Full table */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">Faltantes por artículo</p>
              <p className="text-xs text-muted-foreground mt-0.5">Agrupado por SKU · ordenado por ocurrencias</p>
            </div>
            {!loading && !error && (
              <span className="text-xs text-muted-foreground shrink-0 ml-4">
                {aggregated.length} SKU{aggregated.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {!loading && aggregated.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <PackageX className="w-8 h-8 opacity-30" />
              <p className="text-sm">Sin faltantes en el período seleccionado</p>
            </div>
          )}

          {!loading && aggregated.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-center px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wide w-10">#</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cód. Modelo</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Descripción</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Marca</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Ocurrencias</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cant. total</th>
                    <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Monto total</th>
                  </tr>
                </thead>
                <tbody>
                  {aggregated.map((row, i) => (
                    <tr
                      key={`${row.codModelo}|${row.proveedor}`}
                      className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}
                    >
                      <td className="px-4 py-3 text-center text-muted-foreground">{i + 1}</td>
                      <td className="px-3 py-3 font-mono font-semibold text-foreground">{row.codModelo}</td>
                      <td className="px-3 py-3 text-foreground max-w-[220px] truncate">{row.descripcion}</td>
                      <td className="px-3 py-3 text-muted-foreground max-w-[160px] truncate">{row.proveedor}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.marca}</td>
                      <td className="px-3 py-3 text-right font-bold text-foreground">{row.ocurrencias.toLocaleString("es-AR")}</td>
                      <td className="px-3 py-3 text-right text-muted-foreground">{row.cantTotal.toLocaleString("es-AR")}</td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {row.montoTotal > 0
                          ? `$ ${row.montoTotal.toLocaleString("es-AR", { maximumFractionDigits: 0 })}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab: Fallas Fill Rate
// ---------------------------------------------------------------------------

function FillRateTab() {
  const { rows, loading, error } = useFillRateProvs();

  const totalSkus   = rows.reduce((s, r) => s + r.skusAfectados, 0);
  const avgGap      = rows.length > 0 ? rows.reduce((s, r) => s + r.gap, 0) / rows.length : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard icon={BarChart3}    label="Proveedores bajo meta"    value={loading ? "…" : rows.length}                                           sub="Meta: 90% fill rate"        color="bg-red-100 text-red-700"       />
        <KpiCard icon={PackageX}     label="SKUs en quiebre"          value={loading ? "…" : totalSkus}                                             sub="Con fill rate insuficiente" color="bg-amber-100 text-amber-700"   />
        <KpiCard icon={TrendingDown} label="Gap promedio"             value={loading ? "…" : `${Math.abs(avgGap).toFixed(1)}pp`}                    sub="Bajo la meta de 90%"        color="bg-violet-100 text-violet-700" />
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <p className="text-sm font-bold">Proveedores con falla de fill rate</p>
            {loading
              ? <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="w-3 h-3 animate-spin" />Cargando…</span>
              : error
                ? <span className="text-xs text-red-500">{error}</span>
                : <span className="text-xs text-muted-foreground">{rows.length} proveedores · últimas 8 semanas · datos reales</span>
            }
          </div>
          {!loading && rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Fill rate</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Meta</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Gap</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">SKUs en quiebre</th>
                    <th className="text-center px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Tendencia</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => {
                    const TrendIcon  = row.tendencia === "baja" ? ArrowDownRight : row.tendencia === "sube" ? ArrowUpRight : Minus;
                    const trendColor = row.tendencia === "baja" ? "text-red-500" : row.tendencia === "sube" ? "text-emerald-600" : "text-slate-400";
                    const fillColor  = row.fillRate < 50 ? "text-red-600 font-bold" : row.fillRate < 70 ? "text-amber-600 font-bold" : "text-slate-600 font-semibold";
                    return (
                      <tr key={row.proveedor} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                        <td className="px-5 py-3 font-semibold text-foreground max-w-[200px] truncate">{row.proveedor}</td>
                        <td className="px-3 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-20 h-1.5 rounded-full bg-muted/40 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${row.fillRate < 50 ? "bg-red-500" : row.fillRate < 70 ? "bg-amber-400" : "bg-emerald-500"}`}
                                style={{ width: `${Math.min(row.fillRate, 100)}%` }}
                              />
                            </div>
                            <span className={fillColor}>{row.fillRate}%</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right text-muted-foreground">{row.meta}%</td>
                        <td className="px-3 py-3 text-right font-bold text-red-600">{row.gap}pp</td>
                        <td className="px-3 py-3 text-right text-muted-foreground">{row.skusAfectados > 0 ? row.skusAfectados : "—"}</td>
                        <td className="px-5 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 ${trendColor} font-semibold text-[11px]`}>
                            <TrendIcon className="w-3.5 h-3.5" />
                            {row.tendencia === "baja" ? "Bajando" : row.tendencia === "sube" ? "Subiendo" : "Estable"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab: Reclamos Clientes
// ---------------------------------------------------------------------------

function topFrequency(items: string[]): { name: string; count: number } | null {
  const valid = items.filter((v) => v && v !== "—");
  if (valid.length === 0) return null;
  const freq: Record<string, number> = {};
  for (const v of valid) freq[v] = (freq[v] ?? 0) + 1;
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
  return { name: top[0], count: top[1] };
}

function ReclamosTab() {
  const { rows, loading, error } = useReclamos();

  const abiertos    = rows.filter((r) => r.estado === "abierto").length;
  const enProceso   = rows.filter((r) => r.estado === "en_proceso").length;
  const clientesSet = new Set(rows.map((r) => r.cliente)).size;

  const topMarca    = topFrequency(rows.map((r) => r.marca));
  const topArticulo = topFrequency(rows.map((r) => r.descripcion));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={MessageCircleWarning} label="Reclamos totales"   value={loading ? "…" : rows.length}    sub="Stock-Break Reporter"  color="bg-slate-100 text-slate-700"   />
        <KpiCard icon={ShieldAlert}          label="Abiertos"           value={loading ? "…" : abiertos}       sub="Requieren atención"    color="bg-red-100 text-red-700"       />
        <KpiCard icon={AlertTriangle}        label="En proceso"         value={loading ? "…" : enProceso}      sub="Siendo gestionados"    color="bg-amber-100 text-amber-700"   />
        <KpiCard icon={Users}                label="Clientes afectados" value={loading ? "…" : clientesSet}    sub="Cadenas con queja"     color="bg-violet-100 text-violet-700" />
      </div>

      {/* Más recurrente */}
      {!loading && !error && rows.length > 0 && (topMarca || topArticulo) && (
        <div className="flex flex-wrap gap-3 items-center">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Más recurrente:</span>
          {topMarca && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold border rounded-full px-3 py-1 bg-amber-50 text-amber-800 border-amber-200">
              <span className="text-[9px] font-bold uppercase tracking-widest text-amber-500">Marca</span>
              {topMarca.name}
              <span className="ml-0.5 flex items-center justify-center w-4 h-4 rounded-full bg-amber-200 text-amber-800 text-[9px] font-bold">{topMarca.count}</span>
            </span>
          )}
          {topArticulo && topArticulo.name !== "—" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold border rounded-full px-3 py-1 bg-red-50 text-red-800 border-red-200">
              <span className="text-[9px] font-bold uppercase tracking-widest text-red-400">Artículo</span>
              {topArticulo.name}
              <span className="ml-0.5 flex items-center justify-center w-4 h-4 rounded-full bg-red-200 text-red-800 text-[9px] font-bold">{topArticulo.count}</span>
            </span>
          )}
        </div>
      )}

      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <p className="text-sm font-bold">Reclamos de clientes</p>
            {loading
              ? <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="w-3 h-3 animate-spin" />Cargando…</span>
              : error
                ? <span className="text-xs text-red-500">{error}</span>
                : <span className="text-xs text-muted-foreground">{rows.length} reclamo{rows.length !== 1 ? "s" : ""} · Stock-Break Reporter</span>
            }
          </div>

          {!loading && !error && rows.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <MessageCircleWarning className="w-8 h-8 opacity-30" />
              <p className="text-sm">Sin reclamos registrados</p>
            </div>
          )}

          {!loading && rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Fecha</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cód. Modelo</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Producto</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Marca</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Vendedor</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Zona</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Faltante</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cliente</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Canal</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Urgencia</th>
                    <th className="text-center px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={row.id} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                      <td className="px-5 py-3 text-muted-foreground">{row.fecha}</td>
                      <td className="px-3 py-3 font-mono font-semibold text-foreground">{row.sku}</td>
                      <td className="px-3 py-3 text-foreground max-w-[200px] truncate">{row.descripcion}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.marca}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.vendedor}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.zona}</td>
                      <td className="px-3 py-3 text-right font-semibold text-foreground">{row.faltante > 0 ? `${row.faltante} u` : "—"}</td>
                      <td className="px-3 py-3 font-semibold text-foreground">{row.cliente}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.canal}</td>
                      <td className="px-3 py-3 text-center"><UrgenciaBadge urgencia={row.urgencia} /></td>
                      <td className="px-5 py-3 text-center">
                        <span className={`text-[10px] font-bold uppercase tracking-wide border rounded-full px-2 py-0.5 ${ESTADO_STYLES[row.estado]}`}>
                          {ESTADO_LABELS[row.estado]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type AlertaTab = "resumen" | "faltantes" | "fill_rate" | "reclamos";

const TABS: { key: AlertaTab; label: string; icon: React.ElementType }[] = [
  { key: "resumen",    label: "Resumen General",      icon: BellRing              },
  { key: "faltantes",  label: "Faltantes Operativos", icon: PackageX              },
  { key: "fill_rate",  label: "Fallas Fill Rate",     icon: BarChart3             },
  { key: "reclamos",   label: "Reclamos Clientes",    icon: MessageCircleWarning  },
];

export default function AlertaServicioPage() {
  const [activeTab, setActiveTab] = useState<AlertaTab>("resumen");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Alerta de Servicio</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Artículos en riesgo crítico de afectar el nivel de servicio al cliente
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border overflow-x-auto">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all -mb-px whitespace-nowrap ${
              activeTab === key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "resumen"   && <ResumenTab />}
      {activeTab === "faltantes" && <FaltantesTab />}
      {activeTab === "fill_rate" && <FillRateTab />}
      {activeTab === "reclamos"  && <ReclamosTab />}
    </div>
  );
}
