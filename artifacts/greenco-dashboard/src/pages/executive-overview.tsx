import { useLocation } from "wouter";
import {
  useGetDashboardSummary,
  useGetTrendData,
  useGetWeeklyData,
  useGetDashboardMetadata,
} from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, formatPercent } from "@/lib/formatters";
import { isoWeekToRange, weekAxisLabel } from "@/lib/week-dates";
import {
  TrendingUp, TrendingDown, Package, CheckCircle2, Users,
  AlertTriangle, Minus, ArrowRight, Boxes, Clock, CalendarCheck, FileText,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { SemaphoreBadge } from "@/components/semaphore-badge";

// ---------------------------------------------------------------------------
// Trend chart custom tooltip
// ---------------------------------------------------------------------------

function TrendTooltip({ active, payload, granularity }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const weekRange = granularity === "week" ? isoWeekToRange(d.periodo) : null;

  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3 shadow-lg text-xs space-y-1.5">
      <p className="font-bold text-foreground">{d.periodo}</p>
      {weekRange && (
        <p className="text-muted-foreground">{weekRange.rangeLabel}</p>
      )}
      <div className="border-t border-border pt-1.5 space-y-1">
        <p className="flex justify-between gap-8">
          <span className="text-muted-foreground">Fill Rate</span>
          <span className="font-bold text-foreground">{formatPercent(d.fillRate)}</span>
        </p>
        <p className="flex justify-between gap-8">
          <span className="text-muted-foreground">Unid. pedidas</span>
          <span className="font-semibold">{formatNumber(d.unidadesPedidas)}</span>
        </p>
        <p className="flex justify-between gap-8">
          <span className="text-muted-foreground">Unid. recibidas</span>
          <span className="font-semibold">{formatNumber(d.unidadesRecibidas)}</span>
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

function KPICard({
  title, value, delta, deltaPct, isPercent = false, icon: Icon,
  highlight = false, onClick,
}: {
  title: string; value: number; delta?: number | null; deltaPct?: number | null;
  isPercent?: boolean; icon: React.ElementType; highlight?: boolean; onClick?: () => void;
}) {
  const formattedValue = isPercent ? formatPercent(value) : formatNumber(value);
  const hasDelta = delta != null && !isNaN(delta);
  const isPositive = hasDelta && delta! > 0;
  const noChange = hasDelta && Math.abs(delta!) < 0.001;

  return (
    <Card
      className={`shadow-sm transition-all ${onClick ? "cursor-pointer hover:shadow-md hover:scale-[1.01]" : ""} ${highlight ? "border-red-200 bg-red-50/60" : ""}`}
      onClick={onClick}
    >
      <CardContent className="p-6">
        <div className="flex justify-between items-start mb-4">
          <p className={`text-xs font-semibold uppercase tracking-wide ${highlight ? "text-red-700/80" : "text-muted-foreground"}`}>{title}</p>
          <div className={`p-2 rounded-md ${highlight ? "bg-red-100" : "bg-muted/50"}`}>
            <Icon className={`w-4 h-4 ${highlight ? "text-red-600" : "text-muted-foreground"}`} />
          </div>
        </div>
        <p className={`text-4xl font-bold tracking-tight ${highlight ? "text-red-700" : ""}`}>{formattedValue}</p>
        <div className="mt-3 flex items-center text-xs">
          {!hasDelta ? (
            <span className="text-muted-foreground">—</span>
          ) : noChange ? (
            <span className="flex items-center text-muted-foreground gap-1"><Minus className="w-3 h-3" /> Sin cambio</span>
          ) : (
            <>
              <span className={`flex items-center font-semibold gap-0.5 ${isPositive ? "text-green-700" : "text-red-600"}`}>
                {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {deltaPct != null ? `${Math.abs(deltaPct * 100).toFixed(1)}%` : ""}
              </span>
              <span className="text-muted-foreground ml-1.5">vs período anterior</span>
            </>
          )}
        </div>
        {highlight && onClick && (
          <p className="text-[10px] text-red-600 font-semibold mt-2 flex items-center gap-1">
            <ArrowRight className="w-3 h-3" /> Ver detalle
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Insights strip
// ---------------------------------------------------------------------------

function InsightsStrip({ summary }: { summary: any }) {
  const hasDelta = summary.deltaAbsoluto != null;
  const deltaUp = hasDelta && summary.deltaAbsoluto > 0.001;
  const deltaDown = hasDelta && summary.deltaAbsoluto < -0.001;

  const items = [
    {
      label: "Fill rate del período",
      value: formatPercent(summary.fillRateTotal),
      status: summary.fillRateTotal >= 0.9 ? "good" : summary.fillRateTotal >= 0.75 ? "warn" : "bad",
      icon: CheckCircle2,
    },
    ...(hasDelta ? [{
      label: "Variación vs período anterior",
      value: deltaUp ? `+${(summary.deltaAbsoluto * 100).toFixed(1)} pp` : deltaDown ? `${(summary.deltaAbsoluto * 100).toFixed(1)} pp` : "Sin cambio",
      status: deltaUp ? "good" : deltaDown ? "bad" : "neutral" as const,
      icon: deltaUp ? TrendingUp : deltaDown ? TrendingDown : Minus,
    }] : []),
    {
      label: "Proveedores críticos",
      value: summary.proveedoresCriticos > 0 ? `${summary.proveedoresCriticos} con fill rate < 75%` : "Sin proveedores críticos",
      status: summary.proveedoresCriticos > 0 ? "bad" : "good" as const,
      icon: AlertTriangle,
    },
    {
      label: "Códigos modelo activos",
      value: `${formatNumber(summary.codigosModeloActivos)} artículos`,
      status: "neutral" as const,
      icon: Boxes,
    },
  ];

  const statusStyle: Record<string, string> = {
    good: "text-green-700 bg-green-50 border-green-200",
    bad: "text-red-700 bg-red-50 border-red-200",
    warn: "text-amber-700 bg-amber-50 border-amber-200",
    neutral: "text-muted-foreground bg-muted/30 border-border",
  };
  const iconStyle: Record<string, string> = {
    good: "text-green-600", bad: "text-red-600", warn: "text-amber-600", neutral: "text-muted-foreground",
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((ins, i) => {
        const IconEl = ins.icon;
        return (
          <div key={i} className={`rounded-lg border px-4 py-3 flex items-start gap-3 ${statusStyle[ins.status]}`}>
            <IconEl className={`w-4 h-4 mt-0.5 shrink-0 ${iconStyle[ins.status]}`} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-70 mb-0.5">{ins.label}</p>
              <p className="text-xs font-semibold leading-snug">{ins.value}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Metadata strip (last sync / last data dates)
// ---------------------------------------------------------------------------

function formatSyncDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
  } catch {
    return iso;
  }
}

function formatIsoDate(ymd: string | null | undefined): string {
  if (!ymd) return "—";
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return ymd;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function MetadataStrip({ lastSyncAt, lastFechaRecepcion, lastFechaOc }: {
  lastSyncAt: string | null;
  lastFechaRecepcion: string | null;
  lastFechaOc: string | null;
}) {
  const items = [
    {
      icon: Clock,
      label: "Última actualización",
      value: formatSyncDate(lastSyncAt),
      title: "Fecha y hora de la última sincronización con Google Sheets",
    },
    {
      icon: CalendarCheck,
      label: "Último día de recepciones",
      value: formatIsoDate(lastFechaRecepcion),
      title: "Fecha más reciente con datos de fill rate / recepciones",
    },
    {
      icon: FileText,
      label: "Último día de OCs",
      value: formatIsoDate(lastFechaOc),
      title: "Fecha más reciente con datos de órdenes de compra",
    },
  ];

  return (
    <div className="flex flex-wrap gap-3">
      {items.map((item, i) => {
        const Icon = item.icon;
        return (
          <div
            key={i}
            title={item.title}
            className="flex items-center gap-2 bg-muted/30 border border-border rounded-lg px-3 py-2"
          >
            <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                {item.label}
              </p>
              <p className="text-xs font-semibold text-foreground leading-none">{item.value}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Executive Overview page
// ---------------------------------------------------------------------------

export default function ExecutiveOverview() {
  const [, setLocation] = useLocation();
  const { filters } = useFilters();

  const periodParams = {
    semana_from: filters.semanaFrom || undefined,
    semana_to: filters.semanaTo || undefined,
    proveedor: filters.proveedor || undefined,
    marca: filters.marca || undefined,
    conservacion: filters.conservacion || undefined,
  };

  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary({
    ...periodParams,
    comparison_mode: filters.comparisonMode,
  });

  const { data: trendData, isLoading: isTrendLoading } = useGetTrendData({
    ...periodParams,
    granularity: filters.granularity,
  });

  const { data: weeklyData, isLoading: isWeeklyLoading } = useGetWeeklyData({
    ...periodParams,
  });

  const { data: metadata } = useGetDashboardMetadata();

  const isLoading = isSummaryLoading || isTrendLoading || isWeeklyLoading;

  if (isLoading) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-8 w-72" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map((i) => <Skeleton key={i} className="h-36 w-full" />)}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1,2,3,4].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  // Provider ranking
  const providerMap: Record<string, { pedidas: number; recibidas: number }> = {};
  for (const r of weeklyData ?? []) {
    if (!providerMap[r.proveedor]) providerMap[r.proveedor] = { pedidas: 0, recibidas: 0 };
    providerMap[r.proveedor].pedidas += r.unidadesPedidas;
    providerMap[r.proveedor].recibidas += r.unidadesRecibidas;
  }
  const providerRanking = Object.entries(providerMap)
    .map(([proveedor, s]) => ({
      proveedor,
      fillRate: s.pedidas > 0 ? s.recibidas / s.pedidas : 0,
      unidadesPedidas: s.pedidas,
    }))
    .sort((a, b) => a.fillRate - b.fillRate)
    .slice(0, 10);

  const getBarColor = (fr: number) => fr < 0.75 ? "#dc2626" : fr < 0.9 ? "#d97706" : "#166534";

  const granularityLabel = filters.granularity === "week" ? "por semana" : filters.granularity === "month" ? "por mes" : "por año";

  // Period header with week date ranges
  let periodoLabel = "";
  if (summary) {
    const from = summary.periodoFrom;
    const to = summary.periodoTo;
    if (filters.granularity === "week") {
      const fromRange = isoWeekToRange(from);
      const toRange = isoWeekToRange(to);
      if (fromRange && toRange) {
        periodoLabel = `${from} (${fromRange.rangeLabel}) → ${to} (${toRange.rangeLabel})`;
      } else {
        periodoLabel = `${from} → ${to}`;
      }
    } else {
      periodoLabel = `${from} → ${to}`;
    }
  }

  // X-axis tick formatter
  const xAxisFormatter = (value: string) => {
    if (filters.granularity === "week") return weekAxisLabel(value);
    return value;
  };

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Resumen Ejecutivo</h2>
          <p className="text-sm text-muted-foreground mt-1">Fill rate general de proveedores Green&amp;Co</p>
        </div>
        {summary && (
          <div className="text-xs text-muted-foreground text-right max-w-lg">
            <span className="font-bold text-foreground text-[11px]">{periodoLabel}</span>
            {summary.comparisonMode !== "none" && (
              <span className="ml-2">· comparando con período anterior</span>
            )}
          </div>
        )}
      </div>

      <MetadataStrip
        lastSyncAt={metadata?.lastSyncAt ?? null}
        lastFechaRecepcion={metadata?.lastFechaRecepcion ?? null}
        lastFechaOc={metadata?.lastFechaOc ?? null}
      />

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Fill Rate Total" value={summary.fillRateTotal} delta={summary.deltaAbsoluto} deltaPct={summary.deltaPct} isPercent icon={CheckCircle2} />
          <KPICard title="Unidades Pedidas" value={summary.unidadesPedidas} icon={Package} />
          <KPICard title="Proveedores Activos" value={summary.proveedoresActivos} icon={Users} />
          <KPICard
            title="Proveedores Críticos" value={summary.proveedoresCriticos} icon={AlertTriangle}
            highlight onClick={summary.proveedoresCriticos > 0 ? () => setLocation("/proveedores") : undefined}
          />
        </div>
      )}

      {summary && <InsightsStrip summary={summary} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend chart */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Evolución de Fill Rate
              <span className="ml-2 font-normal text-xs normal-case">({granularityLabel})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData ?? []} margin={{ top: 10, right: 16, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                  <ReferenceLine y={0.9} stroke="#166534" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <ReferenceLine y={0.75} stroke="#d97706" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <XAxis
                    dataKey="periodo"
                    tickFormatter={xAxisFormatter}
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                    tickLine={false} axisLine={false} dy={8}
                  />
                  <YAxis
                    tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
                    domain={[0, 1]}
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                    tickLine={false} axisLine={false}
                  />
                  <RechartsTooltip content={<TrendTooltip granularity={filters.granularity} />} />
                  <Line
                    type="monotone" dataKey="fillRate" stroke="hsl(var(--primary))"
                    strokeWidth={2.5} dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Provider ranking */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              10 Proveedores con Peor Fill Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5 mt-1">
              {providerRanking.length === 0 && (
                <p className="text-sm text-muted-foreground py-8 text-center">Sin datos disponibles</p>
              )}
              {providerRanking.map((entry, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-32 shrink-0 text-xs font-medium text-right text-foreground leading-tight truncate" title={entry.proveedor}>
                    {entry.proveedor}
                  </div>
                  <div className="flex-1 relative h-6">
                    <div className="absolute inset-y-0 left-0 right-0 bg-muted/30 rounded-full" />
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${entry.fillRate * 100}%`, backgroundColor: getBarColor(entry.fillRate), opacity: 0.85 }} />
                  </div>
                  <div className="w-16 shrink-0"><SemaphoreBadge fillRate={entry.fillRate} /></div>
                  <div className="w-20 shrink-0 text-right text-xs text-muted-foreground">{formatNumber(entry.unidadesPedidas)} ped.</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
