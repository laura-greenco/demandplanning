import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  BellRing, AlertTriangle, TrendingDown, Users,
  PackageX, BarChart3, MessageCircleWarning, ShieldAlert,
  ArrowUpRight, ArrowDownRight, Minus, CalendarDays,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types & mock data
// ---------------------------------------------------------------------------

type Urgencia = "critica" | "moderada" | "baja";

interface AlertaRow {
  sku: string;
  descripcion: string;
  proveedor: string;
  cat: string;
  origen: "faltante" | "fill_rate" | "reclamo";
  urgencia: Urgencia;
  diasRestantes: number | null;
  vtaSemanal: number;
  accion: string;
}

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
  sku: string;
  descripcion: string;
  urgencia: Urgencia;
  estado: "abierto" | "en_proceso" | "cerrado";
}

const MOCK_ALERTAS: AlertaRow[] = [
  { sku: "DIC0107", descripcion: "Avena Instantánea Integral 500g",        proveedor: "AGRO ANCONA SA",      cat: "A", origen: "faltante",  urgencia: "critica",  diasRestantes: 2,  vtaSemanal: 100, accion: "Emitir OC urgente" },
  { sku: "LAC0234", descripcion: "Leche Descremada UHT 1L",                proveedor: "LÁCTEOS DEL SUR",     cat: "A", origen: "fill_rate", urgencia: "critica",  diasRestantes: 4,  vtaSemanal: 340, accion: "Reclamar entrega" },
  { sku: "ACE0089", descripcion: "Aceite de Oliva Extra Virgen 500ml",     proveedor: "OLIVOS PATAGONIA",    cat: "A", origen: "reclamo",   urgencia: "critica",  diasRestantes: 3,  vtaSemanal: 210, accion: "Contactar proveedor" },
  { sku: "DIC0106", descripcion: "Avena Gruesa Integral 500g",             proveedor: "AGRO ANCONA SA",      cat: "A", origen: "faltante",  urgencia: "critica",  diasRestantes: 5,  vtaSemanal: 81,  accion: "Emitir OC urgente" },
  { sku: "CEP0012", descripcion: "Cereal de Maíz Tostado 350g",            proveedor: "GRANIX ALIMENTOS",    cat: "B", origen: "fill_rate", urgencia: "moderada", diasRestantes: 8,  vtaSemanal: 145, accion: "Monitorear" },
  { sku: "YOG0055", descripcion: "Yogur Natural Entero 190g",              proveedor: "LÁCTEOS DEL SUR",     cat: "B", origen: "reclamo",   urgencia: "moderada", diasRestantes: 9,  vtaSemanal: 290, accion: "Gestionar reclamo" },
  { sku: "ARR0101", descripcion: "Arroz Largo Fino 1kg",                   proveedor: "MOLINOS RÍO",         cat: "A", origen: "faltante",  urgencia: "moderada", diasRestantes: 11, vtaSemanal: 520, accion: "Emitir OC" },
  { sku: "FID0033", descripcion: "Fideos Spaghetti 500g",                  proveedor: "MOLINOS RÍO",         cat: "B", origen: "fill_rate", urgencia: "moderada", diasRestantes: 12, vtaSemanal: 380, accion: "Monitorear" },
  { sku: "AZU0007", descripcion: "Azúcar Refinada 1kg",                    proveedor: "LEDESMA SA",          cat: "A", origen: "faltante",  urgencia: "baja",     diasRestantes: 16, vtaSemanal: 410, accion: "Programar OC" },
  { sku: "SAL0003", descripcion: "Sal Marina Ahumada 500g",                proveedor: "SALINAS DEL NORTE",   cat: "C", origen: "reclamo",   urgencia: "baja",     diasRestantes: 18, vtaSemanal: 60,  accion: "Gestionar reclamo" },
];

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

const ORIGEN_STYLES: Record<AlertaRow["origen"], { label: string; color: string }> = {
  faltante:  { label: "Faltante op.",  color: "bg-red-100 text-red-700 border-red-200"       },
  fill_rate: { label: "Falla fill rate", color: "bg-violet-100 text-violet-700 border-violet-200" },
  reclamo:   { label: "Reclamo cliente", color: "bg-amber-100 text-amber-700 border-amber-200"  },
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
// Tab: Resumen General
// ---------------------------------------------------------------------------

function ResumenTab() {
  const criticas  = MOCK_ALERTAS.filter((a) => a.urgencia === "critica").length;
  const moderadas = MOCK_ALERTAS.filter((a) => a.urgencia === "moderada").length;
  const bajas     = MOCK_ALERTAS.filter((a) => a.urgencia === "baja").length;
  const provAfectados = new Set(MOCK_ALERTAS.map((a) => a.proveedor)).size;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={BellRing}             label="Total alertas activas"  value={MOCK_ALERTAS.length} sub="Todas las categorías"     color="bg-slate-100 text-slate-700"   />
        <KpiCard icon={ShieldAlert}          label="Alertas críticas"       value={criticas}             sub="Quiebre en menos de 7 días" color="bg-red-100 text-red-700"      />
        <KpiCard icon={AlertTriangle}        label="Alertas moderadas"      value={moderadas}            sub="Quiebre en 7–14 días"       color="bg-amber-100 text-amber-700"  />
        <KpiCard icon={Users}                label="Proveedores afectados"  value={provAfectados}        sub="Con al menos 1 alerta"      color="bg-violet-100 text-violet-700" />
      </div>

      {/* Distribución por tipo */}
      <div className="grid grid-cols-3 gap-4">
        {(["faltante", "fill_rate", "reclamo"] as AlertaRow["origen"][]).map((origen) => {
          const items = MOCK_ALERTAS.filter((a) => a.origen === origen);
          const s = ORIGEN_STYLES[origen];
          return (
            <Card key={origen} className="shadow-sm">
              <CardContent className="p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-3">{s.label}</p>
                <p className="text-3xl font-bold mb-1">{items.length}</p>
                <div className="flex gap-2 flex-wrap">
                  {(["critica", "moderada", "baja"] as Urgencia[]).map((u) => {
                    const n = items.filter((a) => a.urgencia === u).length;
                    if (!n) return null;
                    return (
                      <span key={u} className={`text-[10px] font-semibold border rounded-full px-2 py-0.5 ${URGENCIA_STYLES[u].badge}`}>
                        {n} {URGENCIA_STYLES[u].label.toLowerCase()}
                      </span>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Tabla top alertas */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <p className="text-sm font-bold">Top alertas activas</p>
            <span className="text-xs text-muted-foreground">Ordenadas por urgencia · datos simulados</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">SKU</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Descripción</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Proveedor</th>
                  <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cat.</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Origen</th>
                  <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Urgencia</th>
                  <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Días</th>
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Acción sugerida</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_ALERTAS.map((row, i) => {
                  const os = ORIGEN_STYLES[row.origen];
                  return (
                    <tr key={row.sku} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                      <td className="px-5 py-3 font-mono font-semibold text-foreground">{row.sku}</td>
                      <td className="px-3 py-3 text-foreground max-w-[200px] truncate">{row.descripcion}</td>
                      <td className="px-3 py-3 text-muted-foreground">{row.proveedor}</td>
                      <td className="px-3 py-3 text-center"><CatBadge cat={row.cat} /></td>
                      <td className="px-3 py-3">
                        <span className={`text-[10px] font-semibold border rounded-full px-2 py-0.5 ${os.color}`}>{os.label}</span>
                      </td>
                      <td className="px-3 py-3 text-center"><UrgenciaBadge urgencia={row.urgencia} /></td>
                      <td className="px-3 py-3 text-right">
                        {row.diasRestantes !== null ? (
                          <span className={`font-bold ${row.diasRestantes <= 5 ? "text-red-600" : row.diasRestantes <= 12 ? "text-amber-600" : "text-slate-500"}`}>
                            {row.diasRestantes}d
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">{row.accion}</td>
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

function ReclamosTab() {
  const abiertos = MOCK_RECLAMOS.filter((r) => r.estado === "abierto").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={MessageCircleWarning} label="Reclamos totales"  value={MOCK_RECLAMOS.length}                                     sub="Este período"      color="bg-slate-100 text-slate-700"   />
        <KpiCard icon={ShieldAlert}          label="Abiertos"          value={abiertos}                                                  sub="Requieren atención" color="bg-red-100 text-red-700"       />
        <KpiCard icon={AlertTriangle}        label="En proceso"        value={MOCK_RECLAMOS.filter((r) => r.estado === "en_proceso").length} sub="Siendo gestionados" color="bg-amber-100 text-amber-700"  />
        <KpiCard icon={Users}                label="Clientes con queja" value={new Set(MOCK_RECLAMOS.map((r) => r.cliente)).size}        sub="Cadenas afectadas" color="bg-violet-100 text-violet-700" />
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <p className="text-sm font-bold">Reclamos de clientes</p>
            <span className="text-xs text-muted-foreground">Datos simulados</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">ID</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Fecha</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Cliente</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Canal</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">SKU</th>
                  <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Descripción</th>
                  <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Urgencia</th>
                  <th className="text-center px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide">Estado</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_RECLAMOS.map((row, i) => (
                  <tr key={row.id} className={`border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                    <td className="px-5 py-3 font-mono font-semibold text-muted-foreground">{row.id}</td>
                    <td className="px-3 py-3 text-muted-foreground">{row.fecha}</td>
                    <td className="px-3 py-3 font-semibold text-foreground">{row.cliente}</td>
                    <td className="px-3 py-3 text-muted-foreground">{row.canal}</td>
                    <td className="px-3 py-3 font-mono text-foreground">{row.sku}</td>
                    <td className="px-3 py-3 text-muted-foreground max-w-[180px] truncate">{row.descripcion}</td>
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
