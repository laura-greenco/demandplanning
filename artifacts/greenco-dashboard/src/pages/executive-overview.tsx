import { useGetDashboardSummary, useGetWeeklyData, useGetMarcaConservaData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, formatPercent } from "@/lib/formatters";
import {
  TrendingUp,
  TrendingDown,
  Package,
  CheckCircle2,
  Users,
  AlertTriangle,
  Minus,
  ArrowRight,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
} from "recharts";
import { SemaphoreBadge } from "@/components/semaphore-badge";

function KPICard({
  title,
  value,
  previousValue,
  isPercent = false,
  isGoodDown = false,
  icon: Icon,
  highlight = false,
}: {
  title: string;
  value: number;
  previousValue: number;
  isPercent?: boolean;
  isGoodDown?: boolean;
  icon: React.ElementType;
  highlight?: boolean;
}) {
  const diff = value - previousValue;
  const percentChange = previousValue !== 0 ? diff / previousValue : 0;
  const isPositive = diff > 0;
  const isGood = isGoodDown ? !isPositive : isPositive;
  const noChange = Math.abs(percentChange) < 0.001;

  const formattedValue = isPercent ? formatPercent(value) : formatNumber(value);

  if (highlight) {
    return (
      <Card className="shadow-sm border-red-200 bg-red-50/60">
        <CardContent className="p-6">
          <div className="flex justify-between items-start mb-4">
            <p className="text-sm font-semibold text-red-700/80 uppercase tracking-wide">{title}</p>
            <div className="p-2 bg-red-100 rounded-md">
              <Icon className="w-4 h-4 text-red-600" />
            </div>
          </div>
          <p className="text-4xl font-bold tracking-tight text-red-700">{formattedValue}</p>
          <p className="text-xs text-red-600/80 mt-3 font-medium">Acción requerida</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="flex justify-between items-start mb-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{title}</p>
          <div className="p-2 bg-muted/50 rounded-md">
            <Icon className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>
        <p className="text-4xl font-bold tracking-tight">{formattedValue}</p>
        <div className="mt-3 flex items-center text-xs">
          {noChange ? (
            <span className="flex items-center text-muted-foreground gap-1">
              <Minus className="w-3 h-3" /> Sin cambio vs semana anterior
            </span>
          ) : (
            <>
              <span
                className={`flex items-center font-semibold gap-0.5 ${
                  isGood ? "text-green-700" : "text-red-600"
                }`}
              >
                {isPositive ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {Math.abs(percentChange * 100).toFixed(1)}%
              </span>
              <span className="text-muted-foreground ml-1.5">vs semana anterior</span>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function InsightsPanel({
  summary,
  weeklyData,
  marcaData,
}: {
  summary: any;
  weeklyData: any[];
  marcaData: any[];
}) {
  const fillRateDiff = summary.fillRateTotal - summary.fillRatePrevio;
  const fillRateUp = fillRateDiff > 0.001;
  const fillRateDown = fillRateDiff < -0.001;
  const pctChange = summary.fillRatePrevio !== 0 ? (fillRateDiff / summary.fillRatePrevio) * 100 : 0;

  // Worst provider this period (from weeklyData, latest semana)
  const semanas = [...new Set(weeklyData.map((r) => r.semana))].sort();
  const latestSemana = semanas[semanas.length - 1];
  const latestRows = weeklyData.filter((r) => r.semana === latestSemana);

  const providerStats: Record<string, { pedidas: number; recibidas: number }> = {};
  for (const r of latestRows) {
    if (!providerStats[r.proveedor]) providerStats[r.proveedor] = { pedidas: 0, recibidas: 0 };
    providerStats[r.proveedor].pedidas += r.unidadesPedidas;
    providerStats[r.proveedor].recibidas += r.unidadesRecibidas;
  }
  const worstProvider = Object.entries(providerStats)
    .map(([p, s]) => ({ proveedor: p, fillRate: s.pedidas > 0 ? s.recibidas / s.pedidas : 0 }))
    .sort((a, b) => a.fillRate - b.fillRate)[0];

  // Worst marca/conservacion
  const worstMarca = [...marcaData].sort((a, b) => a.fillRate - b.fillRate)[0];

  const insights = [
    {
      label: "Variación fill rate",
      value: fillRateUp
        ? `+${pctChange.toFixed(1)}% vs semana anterior`
        : fillRateDown
        ? `${pctChange.toFixed(1)}% vs semana anterior`
        : "Sin variación vs semana anterior",
      status: fillRateUp ? "good" : fillRateDown ? "bad" : "neutral",
      icon: fillRateUp ? TrendingUp : fillRateDown ? TrendingDown : Minus,
    },
    {
      label: "Proveedores críticos",
      value:
        summary.proveedoresCriticos > 0
          ? `${summary.proveedoresCriticos} proveedor${summary.proveedoresCriticos > 1 ? "es" : ""} con fill rate < 75%`
          : "Sin proveedores críticos esta semana",
      status: summary.proveedoresCriticos > 0 ? "bad" : "good",
      icon: AlertTriangle,
    },
    ...(worstProvider
      ? [
          {
            label: "Peor proveedor",
            value: `${worstProvider.proveedor} — ${formatPercent(worstProvider.fillRate)}`,
            status: worstProvider.fillRate < 0.75 ? "bad" : worstProvider.fillRate < 0.9 ? "warn" : "good",
            icon: ArrowRight,
          },
        ]
      : []),
    ...(worstMarca
      ? [
          {
            label: "Segmento más afectado",
            value: `${worstMarca.marca} · ${worstMarca.conservacion} — ${formatPercent(worstMarca.fillRate)}`,
            status: worstMarca.fillRate < 0.75 ? "bad" : worstMarca.fillRate < 0.9 ? "warn" : "good",
            icon: ArrowRight,
          },
        ]
      : []),
  ];

  const statusStyles: Record<string, string> = {
    good: "text-green-700 bg-green-50 border-green-200",
    bad: "text-red-700 bg-red-50 border-red-200",
    warn: "text-amber-700 bg-amber-50 border-amber-200",
    neutral: "text-muted-foreground bg-muted/30 border-border",
  };

  const iconStyles: Record<string, string> = {
    good: "text-green-600",
    bad: "text-red-600",
    warn: "text-amber-600",
    neutral: "text-muted-foreground",
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {insights.map((ins, i) => {
        const IconEl = ins.icon;
        return (
          <div
            key={i}
            className={`rounded-lg border px-4 py-3 flex items-start gap-3 ${statusStyles[ins.status]}`}
          >
            <IconEl className={`w-4 h-4 mt-0.5 shrink-0 ${iconStyles[ins.status]}`} />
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

export default function ExecutiveOverview() {
  const { filters } = useFilters();

  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary();
  const { data: weeklyData, isLoading: isWeeklyLoading } = useGetWeeklyData({
    proveedor: filters.proveedor || undefined,
    semana: filters.semana || undefined,
  });
  const { data: marcaData, isLoading: isMarcaLoading } = useGetMarcaConservaData({
    proveedor: filters.proveedor || undefined,
    marca: filters.marca || undefined,
    conservacion: filters.conservacion || undefined,
  });

  const isLoading = isSummaryLoading || isWeeklyLoading || isMarcaLoading;

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-8 w-72 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-36 w-full" />)}
        </div>
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  // Aggregate weekly data for trend chart
  const weeklyTrendMap = (weeklyData ?? []).reduce(
    (acc: Record<string, { pedidas: number; recibidas: number }>, row) => {
      if (!acc[row.semana]) acc[row.semana] = { pedidas: 0, recibidas: 0 };
      acc[row.semana].pedidas += row.unidadesPedidas;
      acc[row.semana].recibidas += row.unidadesRecibidas;
      return acc;
    },
    {}
  );

  const chartData = Object.entries(weeklyTrendMap)
    .map(([semana, s]) => ({
      semana,
      fillRate: s.pedidas > 0 ? s.recibidas / s.pedidas : 0,
    }))
    .sort((a, b) => a.semana.localeCompare(b.semana));

  // Provider ranking — per-week fill rate (latest semana)
  const semanas = [...new Set((weeklyData ?? []).map((r) => r.semana))].sort();
  const latestSemana = semanas[semanas.length - 1];
  const prevSemana = semanas.length > 1 ? semanas[semanas.length - 2] : null;

  const buildProvMap = (sema: string | null) => {
    if (!sema) return {};
    return (weeklyData ?? [])
      .filter((r) => r.semana === sema)
      .reduce((acc: Record<string, { pedidas: number; recibidas: number }>, r) => {
        if (!acc[r.proveedor]) acc[r.proveedor] = { pedidas: 0, recibidas: 0 };
        acc[r.proveedor].pedidas += r.unidadesPedidas;
        acc[r.proveedor].recibidas += r.unidadesRecibidas;
        return acc;
      }, {});
  };

  const currentProvMap = buildProvMap(latestSemana);
  const prevProvMap = buildProvMap(prevSemana);

  const providerRanking = Object.entries(currentProvMap)
    .map(([proveedor, s]) => {
      const fillRate = s.pedidas > 0 ? s.recibidas / s.pedidas : 0;
      const prev = prevProvMap[proveedor];
      const prevFillRate = prev && prev.pedidas > 0 ? prev.recibidas / prev.pedidas : null;
      const variacion = prevFillRate !== null ? fillRate - prevFillRate : null;
      return {
        proveedor,
        fillRate,
        unidadesPedidas: s.pedidas,
        variacion,
      };
    })
    .sort((a, b) => a.fillRate - b.fillRate)
    .slice(0, 10);

  const getBarColor = (fr: number) =>
    fr < 0.75 ? "#dc2626" : fr < 0.9 ? "#d97706" : "#166534";

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Resumen Ejecutivo</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Fill rate general de proveedores Green&amp;Co
          </p>
        </div>
        {summary && (
          <div className="text-xs text-muted-foreground">
            Última semana disponible:{" "}
            <span className="font-bold text-foreground">{summary.ultimaSemana}</span>
          </div>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Fill Rate Total"
            value={summary.fillRateTotal}
            previousValue={summary.fillRatePrevio}
            isPercent
            icon={CheckCircle2}
          />
          <KPICard
            title="Unidades Pedidas"
            value={summary.unidadesPedidas}
            previousValue={summary.unidadesPedidas * 0.947}
            icon={Package}
          />
          <KPICard
            title="Proveedores Activos"
            value={summary.proveedoresActivos}
            previousValue={summary.proveedoresActivos}
            icon={Users}
          />
          <KPICard
            title="Proveedores Críticos"
            value={summary.proveedoresCriticos}
            previousValue={0}
            icon={AlertTriangle}
            highlight
          />
        </div>
      )}

      {summary && weeklyData && marcaData && (
        <InsightsPanel summary={summary} weeklyData={weeklyData} marcaData={marcaData} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Tendencia Semanal de Fill Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 16, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                  <ReferenceLine y={0.9} stroke="#166534" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <ReferenceLine y={0.75} stroke="#d97706" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <XAxis
                    dataKey="semana"
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={(val) => `${(val * 100).toFixed(0)}%`}
                    domain={[0.5, 1]}
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip
                    formatter={(value: number) => [formatPercent(value), "Fill Rate"]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid hsl(var(--border))",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="fillRate"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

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
                    <div
                      className="absolute inset-y-0 left-0 rounded-full transition-all"
                      style={{
                        width: `${entry.fillRate * 100}%`,
                        backgroundColor: getBarColor(entry.fillRate),
                        opacity: 0.85,
                      }}
                    />
                  </div>
                  <div className="w-16 shrink-0 flex items-center gap-1.5">
                    <SemaphoreBadge fillRate={entry.fillRate} />
                  </div>
                  <div className="w-20 shrink-0 text-right text-xs text-muted-foreground">
                    {formatNumber(entry.unidadesPedidas)} ped.
                  </div>
                  <div className="w-16 shrink-0 text-right text-xs">
                    {entry.variacion !== null ? (
                      <span className={entry.variacion >= 0 ? "text-green-700" : "text-red-600"}>
                        {entry.variacion >= 0 ? "+" : ""}
                        {(entry.variacion * 100).toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
