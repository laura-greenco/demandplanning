import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  BellRing, AlertTriangle, TrendingDown, Users,
  PackageX, BarChart3, MessageCircleWarning, ShieldAlert,
  ArrowUpRight, ArrowDownRight, Minus, CalendarDays, Loader2,
} from "lucide-react";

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
  marca: string;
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

const MOCK_FALTANTES: FaltanteRow[] = [
  { sku: "DIC0107", descripcion: "Avena Instantánea Integral 500g",    proveedor: "AGRO ANCONA SA",    cat: "A", urgencia: "critica",  stockActual: 0,    diasCobertura: 0,  vtaSemanal: 100, diasAtras: 0  },
  { sku: "DIC0106", descripcion: "Avena Gruesa Integral 500g",         proveedor: "AGRO ANCONA SA",    cat: "A", urgencia: "critica",  stockActual: 50,   diasCobertura: 4,  vtaSemanal: 81,  diasAtras: 0  },
  { sku: "LAC0234", descripcion: "Leche Descremada UHT 1L",            proveedor: "LÁCTEOS DEL SUR",   cat: "A", urgencia: "critica",  stockActual: 0,    diasCobertura: 0,  vtaSemanal: 340, diasAtras: 1  },
  { sku: "ACE0089", descripcion: "Aceite de Oliva Extra Virgen 500ml", proveedor: "OLIVOS PATAGONIA",  cat: "A", urgencia: "moderada", stockActual: 120,  diasCobertura: 5,  vtaSemanal: 210, diasAtras: 2  },
  { sku: "YOG0055", descripcion: "Yogur Natural Entero 190g",          proveedor: "LÁCTEOS DEL SUR",   cat: "B", urgencia: "moderada", stockActual: 400,  diasCobertura: 9,  vtaSemanal: 290, diasAtras: 3  },
  { sku: "ARR0101", descripcion: "Arroz Largo Fino 1kg",               proveedor: "MOLINOS RÍO",       cat: "A", urgencia: "moderada", stockActual: 800,  diasCobertura: 11, vtaSemanal: 520, diasAtras: 5  },
  { sku: "CEP0012", descripcion: "Cereal de Maíz Tostado 350g",        proveedor: "GRANIX ALIMENTOS",  cat: "B", urgencia: "moderada", stockActual: 300,  diasCobertura: 8,  vtaSemanal: 145, diasAtras: 6  },
  { sku: "HAR0022", descripcion: "Harina 000 Panadera 1kg",            proveedor: "MOLINOS RÍO",       cat: "B", urgencia: "baja",     stockActual: 640,  diasCobertura: 14, vtaSemanal: 330, diasAtras: 8  },
  { sku: "AZU0007", descripcion: "Azúcar Refinada 1kg",                proveedor: "LEDESMA SA",        cat: "A", urgencia: "baja",     stockActual: 900,  diasCobertura: 16, vtaSemanal: 410, diasAtras: 10 },
  { sku: "FID0033", descripcion: "Fideos Spaghetti 500g",              proveedor: "MOLINOS RÍO",       cat: "B", urgencia: "baja",     stockActual: 1200, diasCobertura: 18, vtaSemanal: 380, diasAtras: 13 },
  { sku: "SAL0003", descripcion: "Sal Marina Ahumada 500g",            proveedor: "SALINAS DEL NORTE", cat: "C", urgencia: "baja",     stockActual: 500,  diasCobertura: 20, vtaSemanal: 60,  diasAtras: 18 },
  { sku: "AVC0044", descripcion: "Avena con Canela 400g",              proveedor: "AGRO ANCONA SA",    cat: "C", urgencia: "baja",     stockActual: 280,  diasCobertura: 22, vtaSemanal: 45,  diasAtras: 25 },
];

const MOCK_FILL_RATE: FillRateRow[] = [
  { proveedor: "LÁCTEOS DEL SUR",   marca: "Serenísima",       fillRate: 61, meta: 90, gap: -29, skusAfectados: 14, tendencia: "baja"    },
  { proveedor: "AGRO ANCONA SA",    marca: "Agro Ancona",      fillRate: 68, meta: 90, gap: -22, skusAfectados: 8,  tendencia: "baja"    },
  { proveedor: "OLIVOS PATAGONIA",  marca: "Patagonia Select", fillRate: 72, meta: 90, gap: -18, skusAfectados: 5,  tendencia: "estable" },
  { proveedor: "GRANIX ALIMENTOS",  marca: "Granix",           fillRate: 78, meta: 90, gap: -12, skusAfectados: 11, tendencia: "sube"    },
  { proveedor: "MOLINOS RÍO",       marca: "Don Vicente",      fillRate: 81, meta: 90, gap: -9,  skusAfectados: 7,  tendencia: "estable" },
  { proveedor: "LEDESMA SA",        marca: "Ledesma",          fillRate: 85, meta: 90, gap: -5,  skusAfectados: 3,  tendencia: "sube"    },
];

const MOCK_RECLAMOS: ReclamoRow[] = [
  { id: "RCL-0041", fecha: "16/04", cliente: "Coto CICSA",          canal: "Email",     sku: "LAC0234", descripcion: "Leche Descremada UHT 1L",             urgencia: "critica",  estado: "abierto"    },
  { id: "RCL-0040", fecha: "15/04", cliente: "Carrefour Argentina", canal: "Portal B2B", sku: "ACE0089", descripcion: "Aceite de Oliva Extra Virgen 500ml",  urgencia: "critica",  estado: "en_proceso" },
  { id: "RCL-0039", fecha: "14/04", cliente: "Día Argentina",       canal: "Teléfono",  sku: "YOG0055", descripcion: "Yogur Natural Entero 190g",            urgencia: "moderada", estado: "abierto"    },
  { id: "RCL-0038", fecha: "13/04", cliente: "La Anónima",          canal: "Email",     sku: "SAL0003", descripcion: "Sal Marina Ahumada 500g",              urgencia: "baja",     estado: "en_proceso" },
  { id: "RCL-0037", fecha: "12/04", cliente: "Walmart Argentina",   canal: "Portal B2B", sku: "FID0033", descripcion: "Fideos Spaghetti 500g",               urgencia: "moderada", estado: "cerrado"    },
];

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

function buildSkuRanking(): SkuRiesgo[] {
  const proveedoresConFalla = new Set(MOCK_FILL_RATE.map((f) => f.proveedor));
  const fillRateByProv      = Object.fromEntries(MOCK_FILL_RATE.map((f) => [f.proveedor, f.fillRate]));
  const map = new Map<string, SkuRiesgo>();

  for (const f of MOCK_FALTANTES) {
    map.set(f.sku, {
      sku: f.sku, descripcion: f.descripcion, proveedor: f.proveedor, cat: f.cat,
      faltante: true, faltanteUrgencia: f.urgencia, diasCobertura: f.diasCobertura,
      fillRateBajo: proveedoresConFalla.has(f.proveedor),
      fillRateVal:  proveedoresConFalla.has(f.proveedor) ? fillRateByProv[f.proveedor] : undefined,
      reclamo: false, problemCount: 0,
    });
  }

  for (const r of MOCK_RECLAMOS) {
    if (map.has(r.sku)) {
      const e = map.get(r.sku)!;
      e.reclamo         = true;
      e.reclamoUrgencia = r.urgencia;
      e.reclamoCliente  = r.cliente;
    } else {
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
  const ranking = buildSkuRanking();

  const multiproblema = ranking.filter((r) => r.problemCount >= 2).length;
  const conFaltante   = ranking.filter((r) => r.faltante).length;
  const conReclamo    = ranking.filter((r) => r.reclamo).length;
  const conFillRate   = ranking.filter((r) => r.fillRateBajo).length;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={ShieldAlert}          label="SKUs con 2+ problemas"     value={multiproblema} sub="Mayor riesgo para el servicio"    color="bg-red-100 text-red-700"       />
        <KpiCard icon={PackageX}             label="Con faltante operativo"     value={conFaltante}   sub="Stock bajo o agotado"             color="bg-red-100 text-red-700"       />
        <KpiCard icon={BarChart3}            label="Con falla fill rate"        value={conFillRate}   sub="Proveedor bajo meta"              color="bg-violet-100 text-violet-700" />
        <KpiCard icon={MessageCircleWarning} label="Con reclamo de cliente"     value={conReclamo}    sub="Queja activa de cadena"           color="bg-amber-100 text-amber-700"   />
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
              <p className="text-3xl font-bold">{count} <span className="text-sm font-normal text-muted-foreground">SKUs</span></p>
              {crit > 0 && (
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
            <span className="text-xs text-muted-foreground shrink-0 ml-4">datos simulados</span>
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
// Tab: Faltantes Operativos
// ---------------------------------------------------------------------------

const DATE_PRESETS = [
  { label: "Hoy",          dias: 0  },
  { label: "Últimos 7d",   dias: 7  },
  { label: "Últimos 15d",  dias: 15 },
  { label: "Últimos 30d",  dias: 30 },
] as const;

function FaltantesTab() {
  const [rangoFecha, setRangoFecha] = useState<number>(7);

  const rows = MOCK_FALTANTES.filter((r) => r.diasAtras <= rangoFecha);

  const sinStock  = rows.filter((r) => r.stockActual === 0).length;
  const criticas  = rows.filter((r) => r.urgencia === "critica").length;
  const vtaRiesgo = rows.reduce((s, r) => s + r.vtaSemanal, 0);

  return (
    <div className="space-y-6">
      {/* Date filter */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarDays className="w-3.5 h-3.5" />
          <span className="font-semibold uppercase tracking-wide">Período de detección</span>
        </div>
        <div className="flex gap-1">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.dias}
              onClick={() => setRangoFecha(p.dias)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-all ${
                rangoFecha === p.dias
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={PackageX}      label="SKUs sin stock"          value={sinStock}                                           sub="Quiebre total"          color="bg-red-100 text-red-700"       />
        <KpiCard icon={ShieldAlert}   label="Críticos (< 7 días)"     value={criticas}                                           sub="Requieren acción hoy"   color="bg-red-100 text-red-700"       />
        <KpiCard icon={AlertTriangle} label="SKUs afectados"           value={rows.length}                                        sub="Con cobertura baja"     color="bg-amber-100 text-amber-700"   />
        <KpiCard icon={TrendingDown}  label="Vta. semanal en riesgo"  value={`${vtaRiesgo.toLocaleString("es-AR")} u`}           sub="Unidades potenciales"   color="bg-violet-100 text-violet-700" />
      </div>

      {/* Table */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <p className="text-sm font-bold">Artículos con faltante operativo</p>
            <span className="text-xs text-muted-foreground">{rows.length} artículo{rows.length !== 1 ? "s" : ""} · datos simulados</span>
          </div>

          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <PackageX className="w-8 h-8 opacity-30" />
              <p className="text-sm">Sin faltantes detectados en este período</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">SKU</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Descripción</th>
                    <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cat.</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Stock actual</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cobertura</th>
                    <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Vta. semanal</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Detectado</th>
                    <th className="text-center px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Urgencia</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={row.sku} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                      <td className="px-5 py-3 font-mono font-semibold">{row.sku}</td>
                      <td className="px-3 py-3 text-foreground max-w-[180px] truncate">{row.descripcion}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.proveedor}</td>
                      <td className="px-3 py-3 text-center"><CatBadge cat={row.cat} /></td>
                      <td className="px-3 py-3 text-right font-semibold">
                        {row.stockActual === 0
                          ? <span className="text-red-600 font-bold">Sin stock</span>
                          : <span>{row.stockActual.toLocaleString("es-AR")} u</span>}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span className={`font-bold ${row.diasCobertura === 0 ? "text-red-600" : row.diasCobertura <= 7 ? "text-red-500" : row.diasCobertura <= 14 ? "text-amber-600" : "text-slate-500"}`}>
                          {row.diasCobertura === 0 ? "0 días" : `${row.diasCobertura} días`}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right text-muted-foreground">{row.vtaSemanal.toLocaleString("es-AR")} u</td>
                      <td className="px-3 py-3 text-center text-muted-foreground">
                        {row.diasAtras === 0 ? "Hoy" : `Hace ${row.diasAtras}d`}
                      </td>
                      <td className="px-5 py-3 text-center"><UrgenciaBadge urgencia={row.urgencia} /></td>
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
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard icon={BarChart3}    label="Proveedores bajo meta"    value={MOCK_FILL_RATE.length}                                                                     sub="Meta: 90% fill rate"        color="bg-red-100 text-red-700"    />
        <KpiCard icon={PackageX}     label="SKUs afectados"           value={MOCK_FILL_RATE.reduce((s, r) => s + r.skusAfectados, 0)}                                  sub="Con fill rate insuficiente" color="bg-amber-100 text-amber-700" />
        <KpiCard icon={TrendingDown} label="Gap promedio"             value={`${(MOCK_FILL_RATE.reduce((s, r) => s + r.gap, 0) / MOCK_FILL_RATE.length).toFixed(1)}pp`} sub="Bajo la meta de 90%"        color="bg-violet-100 text-violet-700" />
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <p className="text-sm font-bold">Proveedores con falla de fill rate</p>
            <span className="text-xs text-muted-foreground">Ordenados por fill rate · datos simulados</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Marca</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Fill rate</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Meta</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Gap</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">SKUs afect.</th>
                  <th className="text-center px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Tendencia</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_FILL_RATE.map((row, i) => {
                  const TrendIcon = row.tendencia === "baja" ? ArrowDownRight : row.tendencia === "sube" ? ArrowUpRight : Minus;
                  const trendColor = row.tendencia === "baja" ? "text-red-500" : row.tendencia === "sube" ? "text-emerald-600" : "text-slate-400";
                  const fillColor = row.fillRate < 70 ? "text-red-600 font-bold" : row.fillRate < 80 ? "text-amber-600 font-bold" : "text-slate-600 font-semibold";
                  return (
                    <tr key={row.proveedor} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                      <td className="px-5 py-3 font-semibold text-foreground">{row.proveedor}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.marca}</td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-20 h-1.5 rounded-full bg-muted/40 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${row.fillRate < 70 ? "bg-red-500" : row.fillRate < 80 ? "bg-amber-400" : "bg-emerald-500"}`}
                              style={{ width: `${row.fillRate}%` }}
                            />
                          </div>
                          <span className={fillColor}>{row.fillRate}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-muted-foreground">{row.meta}%</td>
                      <td className="px-3 py-3 text-right font-bold text-red-600">{row.gap}pp</td>
                      <td className="px-3 py-3 text-right text-muted-foreground">{row.skusAfectados}</td>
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
