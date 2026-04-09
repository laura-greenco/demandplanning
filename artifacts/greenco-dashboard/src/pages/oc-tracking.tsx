import { useState } from "react";
import {
  useGetOcSummary, useGetOcTrend, useGetOcTable, useGetOcFilters,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Package, DollarSign, Users, FileText, Boxes,
  TrendingUp, TrendingDown, X, AlertCircle, MousePointerClick,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, Legend,
} from "recharts";
import { formatNumber, formatPercent } from "@/lib/formatters";

// ---------------------------------------------------------------------------
// Formatters
// ---------------------------------------------------------------------------

function formatMonto(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K`;
  return `$${Math.round(v).toLocaleString("es-AR")}`;
}

function formatDelta(v: number | null, isPercent = false): { text: string; positive: boolean; zero: boolean } {
  if (v == null) return { text: "—", positive: false, zero: true };
  const zero = Math.abs(v) < (isPercent ? 0.001 : 0.5);
  if (zero) return { text: "Sin cambio", positive: false, zero: true };
  const text = isPercent
    ? `${v > 0 ? "+" : ""}${(v * 100).toFixed(1)}%`
    : `${v > 0 ? "+" : ""}${formatNumber(Math.round(v))}`;
  return { text, positive: v > 0, zero: false };
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

function OcKPICard({
  title, value, delta, deltaPct, icon: Icon, currency = false,
}: {
  title: string; value: number; delta?: number | null; deltaPct?: number | null;
  icon: React.ElementType; currency?: boolean;
}) {
  const displayValue = currency ? formatMonto(value) : formatNumber(value);
  const d = formatDelta(deltaPct, true);

  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <div className="flex justify-between items-start mb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
          <div className="p-2 rounded-md bg-muted/50">
            <Icon className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>
        <p className="text-3xl font-bold tracking-tight">{displayValue}</p>
        <div className="mt-2.5 flex items-center text-xs">
          {d.zero ? (
            <span className="text-muted-foreground">{deltaPct == null ? "—" : "Sin cambio"}</span>
          ) : (
            <span className={`flex items-center font-semibold gap-0.5 ${d.positive ? "text-green-700" : "text-red-600"}`}>
              {d.positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              {d.text}
              <span className="text-muted-foreground font-normal ml-1">vs período anterior</span>
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Empty / not-configured state
// ---------------------------------------------------------------------------

function NoDataState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-6">
      <div className="p-5 rounded-full bg-muted/40">
        <AlertCircle className="w-12 h-12 text-muted-foreground" />
      </div>
      <div className="text-center max-w-md">
        <h3 className="text-lg font-bold mb-2">Sin datos de OCs</h3>
        <p className="text-sm text-muted-foreground mb-4">
          El módulo de Seguimiento de OCs necesita una fuente de datos configurada. El sistema está listo para sincronizar en cuanto se agregue la URL del CSV.
        </p>
        <div className="bg-muted/40 rounded-lg px-5 py-4 text-left">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Para activar este módulo:</p>
          <ol className="text-xs text-muted-foreground space-y-1.5 list-decimal list-inside">
            <li>Publicar la hoja de OCs como CSV en Google Sheets</li>
            <li>Agregar la variable de entorno <code className="bg-muted rounded px-1 font-mono">OC_DETALLE_CSV_URL</code></li>
            <li>Presionar <strong>Sincronizar</strong> para cargar los datos</li>
          </ol>
          <p className="text-xs text-muted-foreground mt-3 font-semibold">Columnas esperadas en el CSV:</p>
          <p className="text-[11px] font-mono text-muted-foreground mt-1 leading-relaxed">
            fecha_oc, proveedor, marca, conservacion, oc, cod_modelo, descripcion, cantidad_pedida, precio_unitario, monto_pedido
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trend Tooltip
// ---------------------------------------------------------------------------

function TrendTooltipContent({ active, payload, metric }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const isComp = d.unidadesPedidasComp != null || d.montoPedidoComp != null;
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3 shadow-lg text-xs space-y-1.5">
      <p className="font-bold">{d.periodo}</p>
      <div className="border-t border-border pt-1.5 space-y-1">
        {metric === "monto" ? (
          <>
            <p className="flex justify-between gap-6"><span className="text-muted-foreground">Monto actual</span><span className="font-bold">{formatMonto(d.montoPedido)}</span></p>
            {isComp && d.montoPedidoComp != null && (
              <p className="flex justify-between gap-6"><span className="text-muted-foreground">Período anterior</span><span>{formatMonto(d.montoPedidoComp)}</span></p>
            )}
          </>
        ) : (
          <>
            <p className="flex justify-between gap-6"><span className="text-muted-foreground">Unidades actual</span><span className="font-bold">{formatNumber(d.unidadesPedidas)}</span></p>
            {isComp && d.unidadesPedidasComp != null && (
              <p className="flex justify-between gap-6"><span className="text-muted-foreground">Período anterior</span><span>{formatNumber(d.unidadesPedidasComp)}</span></p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// OC Tracking page
// ---------------------------------------------------------------------------

type Granularity = "day" | "week" | "month" | "year";
type CompMode = "none" | "previous_period" | "same_period_last_year";
type GroupBy = "proveedor" | "marca" | "oc" | "cod_modelo";
type Metric = "unidades" | "monto";

const GROUP_BY_LABELS: Record<GroupBy, string> = {
  proveedor: "Proveedor",
  marca: "Marca",
  oc: "Número OC",
  cod_modelo: "Código Modelo",
};

const MESES: Record<string, string> = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre",
};

export default function OcTracking() {
  const [dateFrom, setDateFrom] = useState("2026-01-01");
  const [dateTo, setDateTo] = useState("2026-12-31");
  const [selectedYear, setSelectedYear] = useState("2026");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [granularity, setGranularity] = useState<Granularity>("week");
  const [metric, setMetric] = useState<Metric>("unidades");
  const [compMode, setCompMode] = useState<CompMode>("none");
  const [groupBy, setGroupBy] = useState<GroupBy>("proveedor");
  const [proveedor, setProveedor] = useState("");
  const [marca, setMarca] = useState("");
  const [codModelo, setCodModelo] = useState("");

  // Map group-by dimension to its state setter (for row click drill-through)
  const drillSetters: Partial<Record<GroupBy, (v: string) => void>> = {
    proveedor: setProveedor,
    marca: setMarca,
    cod_modelo: setCodModelo,
  };

  function handleRowClick(dimension: string) {
    const setter = drillSetters[groupBy];
    if (!setter) return;
    const currentVal =
      groupBy === "proveedor" ? proveedor :
      groupBy === "marca"     ? marca     :
      groupBy === "cod_modelo"? codModelo : "";
    // Toggle: clicking same row clears the filter
    setter(currentVal === dimension ? "" : dimension);
  }

  function getActiveDrill(): string {
    if (groupBy === "proveedor" && proveedor) return proveedor;
    if (groupBy === "marca"     && marca)     return marca;
    if (groupBy === "cod_modelo"&& codModelo) return codModelo;
    return "";
  }

  const filterParams = {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    proveedor: proveedor || undefined,
    marca: marca || undefined,
    cod_modelo: codModelo || undefined,
    comparison_mode: compMode,
  };

  const { data: summary, isLoading: isSummaryLoading } = useGetOcSummary(filterParams);
  const { data: trendData, isLoading: isTrendLoading } = useGetOcTrend({
    ...filterParams,
    granularity,
    metric,
  });
  const { data: tableData, isLoading: isTableLoading } = useGetOcTable({
    ...filterParams,
    group_by: groupBy,
  });
  const { data: filterOptions } = useGetOcFilters();

  // Derive available years and months from the fechas dataset
  const allFechas = filterOptions?.fechas ?? [];
  const availableYears = [...new Set(allFechas.map((f) => f.slice(0, 4)))].sort().reverse();
  const availableMonths = selectedYear
    ? [...new Set(allFechas.filter((f) => f.startsWith(selectedYear)).map((f) => f.slice(5, 7)))].sort()
    : [];

  function applyYearMonthRange(year: string, month: string) {
    if (!year) { setDateFrom(""); setDateTo(""); return; }
    if (!month) {
      setDateFrom(`${year}-01-01`);
      setDateTo(`${year}-12-31`);
    } else {
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      setDateFrom(`${year}-${month}-01`);
      setDateTo(`${year}-${month}-${String(lastDay).padStart(2, "0")}`);
    }
  }

  function handleYearChange(year: string) {
    const y = year === "__all__" ? "" : year;
    setSelectedYear(y);
    setSelectedMonth("");
    applyYearMonthRange(y, "");
  }

  function handleMonthChange(month: string) {
    const m = month === "__all__" ? "" : month;
    setSelectedMonth(m);
    applyYearMonthRange(selectedYear, m);
  }

  const isLoading = isSummaryLoading;
  const hasData = summary?.hasData ?? false;
  const hasFilters = !!(dateFrom || dateTo || selectedYear || selectedMonth || proveedor || marca || codModelo);

  const hasComp = compMode !== "none";

  // Trend data key depending on metric
  const trendKey = metric === "monto" ? "montoPedido" : "unidadesPedidas";
  const trendCompKey = metric === "monto" ? "montoPedidoComp" : "unidadesPedidasComp";
  const trendFormatter = metric === "monto"
    ? (v: number) => formatMonto(v)
    : (v: number) => formatNumber(v);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Seguimiento de OCs</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Monitoreo de órdenes de compra por período, proveedor, marca y código modelo
        </p>
      </div>

      {/* Local filter bar — two rows */}
      <div className="bg-muted/20 border border-border rounded-lg px-4 py-3 space-y-2.5">
        {/* Row 1: Period */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-muted-foreground shrink-0 w-12">Período</span>

          {/* Year */}
          <Select value={selectedYear || "__all__"} onValueChange={handleYearChange}>
            <SelectTrigger className="h-7 text-xs bg-background w-24"><SelectValue placeholder="Año" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos</SelectItem>
              {availableYears.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>

          {/* Month — only shown when a year is selected */}
          {selectedYear && (
            <Select value={selectedMonth || "__all__"} onValueChange={handleMonthChange}>
              <SelectTrigger className="h-7 text-xs bg-background w-36"><SelectValue placeholder="Mes" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos los meses</SelectItem>
                {availableMonths.map((m) => (
                  <SelectItem key={m} value={m}>{MESES[m] ?? m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="w-px h-5 bg-border" />

          {/* Custom date range */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">Desde</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setSelectedYear(""); setSelectedMonth(""); }}
              className="h-7 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">hasta</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setSelectedYear(""); setSelectedMonth(""); }}
              className="h-7 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="w-px h-5 bg-border" />

          {/* Granularity */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">Ver por</span>
            <Select value={granularity} onValueChange={(v) => setGranularity(v as Granularity)}>
              <SelectTrigger className="h-7 text-xs bg-background w-28"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Día</SelectItem>
                <SelectItem value="week">Semana</SelectItem>
                <SelectItem value="month">Mes</SelectItem>
                <SelectItem value="year">Año</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Metric */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">Métrica</span>
            <div className="flex rounded-md border border-input overflow-hidden bg-background">
              {(["unidades", "monto"] as Metric[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMetric(m)}
                  className={`px-3 h-7 text-xs font-medium transition-colors ${metric === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {m === "unidades" ? "Unidades" : "Monto"}
                </button>
              ))}
            </div>
          </div>

          {/* Comparison */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">Comparar</span>
            <Select value={compMode} onValueChange={(v) => setCompMode(v as CompMode)}>
              <SelectTrigger className="h-7 text-xs bg-background w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin comparación</SelectItem>
                <SelectItem value="previous_period">Período anterior</SelectItem>
                <SelectItem value="same_period_last_year">Mismo período año anterior</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Row 2: Dimension filters */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-border/40 pt-2.5">
          <span className="text-xs font-semibold text-muted-foreground shrink-0 w-12">Filtros</span>

          <Select value={proveedor || "__all__"} onValueChange={(v) => setProveedor(v === "__all__" ? "" : v)}>
            <SelectTrigger className="h-7 text-xs bg-background w-44"><SelectValue placeholder="Todos los proveedores" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los proveedores</SelectItem>
              {(filterOptions?.proveedores ?? []).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={marca || "__all__"} onValueChange={(v) => setMarca(v === "__all__" ? "" : v)}>
            <SelectTrigger className="h-7 text-xs bg-background w-36"><SelectValue placeholder="Todas las marcas" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todas las marcas</SelectItem>
              {(filterOptions?.marcas ?? []).map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              variant="ghost" size="sm"
              onClick={() => {
                setDateFrom(""); setDateTo("");
                setSelectedYear(""); setSelectedMonth("");
                setProveedor(""); setMarca(""); setCodModelo("");
                setCompMode("none");
              }}
              className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3 mr-1" />Limpiar
            </Button>
          )}
        </div>
      </div>

      {/* Active drill banner */}
      {(() => {
        const drill = getActiveDrill();
        if (!drill) return null;
        const label = GROUP_BY_LABELS[groupBy];
        return (
          <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-lg px-4 py-2.5 text-sm">
            <MousePointerClick className="w-4 h-4 text-primary shrink-0" />
            <span className="text-muted-foreground">Filtrando por {label}:</span>
            <span className="font-semibold text-primary">{drill}</span>
            <button
              onClick={() => {
                if (groupBy === "proveedor") setProveedor("");
                if (groupBy === "marca")     setMarca("");
                if (groupBy === "cod_modelo") setCodModelo("");
              }}
              className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Ver todos
            </button>
          </div>
        );
      })()}

      {/* No data state */}
      {!isLoading && !hasData && <NoDataState />}

      {/* Loading state */}
      {isLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-80 w-full" />
            <Skeleton className="h-80 w-full" />
          </div>
        </div>
      )}

      {/* Main content */}
      {!isLoading && hasData && summary && (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <OcKPICard
              title="Unidades Pedidas" value={summary.unidadesPedidas}
              delta={summary.deltaUnidades} deltaPct={summary.deltaUnidadesPct}
              icon={Package}
            />
            <OcKPICard
              title="Monto Pedido" value={summary.montoPedido}
              delta={summary.deltaMonto} deltaPct={summary.deltaMontoPct}
              icon={DollarSign} currency
            />
            <OcKPICard
              title="Proveedores con OC" value={summary.proveedoresConOc}
              icon={Users}
            />
            <OcKPICard
              title="OCs Emitidas" value={summary.ocsEmitidas}
              icon={FileText}
            />
            <OcKPICard
              title="Cód. Modelo Pedidos" value={summary.codigosModeloPedidos}
              icon={Boxes}
            />
          </div>

          {/* Period info */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Período:</span>
            <span className="font-semibold text-foreground">{summary.periodoFrom || "—"} → {summary.periodoTo || "—"}</span>
            {hasComp && <Badge variant="outline" className="text-[10px] font-normal">Comparación activa</Badge>}
          </div>

          {/* Chart + Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Trend chart */}
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Evolución · {metric === "monto" ? "Monto pedido" : "Unidades pedidas"}
                  <span className="font-normal normal-case ml-2 text-xs">({granularity === "day" ? "diario" : granularity === "week" ? "semanal" : granularity === "month" ? "mensual" : "anual"})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isTrendLoading ? <Skeleton className="h-64 w-full" /> : (
                  <div className="h-64">
                    {(trendData ?? []).length === 0 ? (
                      <div className="h-full flex items-center justify-center text-sm text-muted-foreground">Sin datos para el período seleccionado</div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendData ?? []} margin={{ top: 8, right: 16, bottom: 5, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                          <XAxis
                            dataKey="periodo"
                            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                            tickLine={false} axisLine={false} dy={6}
                          />
                          <YAxis
                            tickFormatter={trendFormatter}
                            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                            tickLine={false} axisLine={false}
                          />
                          <RechartsTooltip content={<TrendTooltipContent metric={metric} />} />
                          {hasComp && (
                            <Line
                              type="monotone" dataKey={trendCompKey}
                              stroke="hsl(var(--muted-foreground))" strokeWidth={1.5}
                              strokeDasharray="4 4" dot={false}
                              name="Período anterior"
                            />
                          )}
                          <Line
                            type="monotone" dataKey={trendKey}
                            stroke="hsl(var(--primary))" strokeWidth={2.5}
                            dot={{ r: 3.5, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                            activeDot={{ r: 5 }}
                            name="Período actual"
                          />
                          {hasComp && <Legend iconSize={10} iconType="line" wrapperStyle={{ fontSize: "10px", paddingTop: "8px" }} />}
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Group-by table */}
            <Card className="shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Desglose por
                </CardTitle>
                <div className="flex gap-1">
                  {(Object.keys(GROUP_BY_LABELS) as GroupBy[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => { setGroupBy(g); setProveedor(""); setMarca(""); setCodModelo(""); }}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${groupBy === g ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                    >
                      {GROUP_BY_LABELS[g]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-y-auto max-h-[280px]">
                {isTableLoading ? (
                  <div className="p-4 space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-8 w-full" />)}</div>
                ) : (tableData ?? []).length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">Sin datos</div>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-muted/50">
                      <tr>
                        <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">
                          {GROUP_BY_LABELS[groupBy]}
                          {groupBy !== "oc" && (
                            <span className="ml-1.5 font-normal normal-case text-[10px] opacity-60">· clic para filtrar</span>
                          )}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">{metric === "monto" ? "Monto" : "Unidades"}</th>
                        {hasComp && <th className="text-right px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Var.</th>}
                        <th className="text-right px-4 py-2.5 font-semibold text-muted-foreground uppercase tracking-wider">Part.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(tableData ?? []).map((row, i) => {
                        const val = metric === "monto" ? row.montoPedido : row.unidadesPedidas;
                        const deltaP = metric === "monto" ? row.deltaMontoPct : row.deltaUnidadesPct;
                        const d = formatDelta(deltaP, true);
                        const activeDrill = getActiveDrill();
                        const isSelected = activeDrill === row.dimension;
                        const isClickable = groupBy !== "oc";
                        return (
                          <tr
                            key={i}
                            onClick={() => isClickable && handleRowClick(row.dimension)}
                            className={`border-t border-border transition-colors ${
                              isClickable ? "cursor-pointer" : ""
                            } ${
                              isSelected
                                ? "bg-primary/10 border-l-2 border-l-primary"
                                : isClickable
                                  ? "hover:bg-muted/30"
                                  : ""
                            }`}
                          >
                            <td className="px-4 py-2.5 font-medium truncate max-w-[160px]" title={row.dimension}>
                              <div className="flex items-center gap-1.5">
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                                <span className={isSelected ? "text-primary font-semibold" : ""}>{row.dimension || "—"}</span>
                              </div>
                            </td>
                            <td className={`px-3 py-2.5 text-right font-semibold ${isSelected ? "text-primary" : ""}`}>
                              {metric === "monto" ? formatMonto(val) : formatNumber(val)}
                            </td>
                            {hasComp && (
                              <td className={`px-3 py-2.5 text-right font-semibold ${d.zero ? "text-muted-foreground" : d.positive ? "text-green-700" : "text-red-600"}`}>
                                {d.text}
                              </td>
                            )}
                            <td className="px-4 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <div className="w-16 h-1.5 rounded-full bg-muted/50 overflow-hidden">
                                  <div className={`h-full rounded-full ${isSelected ? "bg-primary" : "bg-primary/60"}`} style={{ width: `${row.participacion * 100}%` }} />
                                </div>
                                <span className="text-muted-foreground w-9 text-right">{(row.participacion * 100).toFixed(0)}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {/* Totals row */}
                    {(tableData ?? []).length > 0 && (() => {
                      const totalU = (tableData ?? []).reduce((s, r) => s + r.unidadesPedidas, 0);
                      const totalM = (tableData ?? []).reduce((s, r) => s + r.montoPedido, 0);
                      const totalUComp = hasComp ? (tableData ?? []).reduce((s, r) => s + (r.unidadesPedidasComp ?? 0), 0) : null;
                      const totalMComp = hasComp ? (tableData ?? []).reduce((s, r) => s + (r.montoPedidoComp ?? 0), 0) : null;
                      const deltaU = totalUComp != null ? totalU - totalUComp : null;
                      const deltaM = totalMComp != null ? totalM - totalMComp : null;
                      const deltaUPct = totalUComp && totalUComp > 0 ? (deltaU! / totalUComp) : null;
                      const deltaMPct = totalMComp && totalMComp > 0 ? (deltaM! / totalMComp) : null;
                      const d = formatDelta(metric === "monto" ? deltaMPct : deltaUPct, true);
                      return (
                        <tfoot className="border-t-2 border-border bg-muted/40">
                          <tr>
                            <td className="px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total</td>
                            <td className="px-3 py-2.5 text-right font-bold text-sm">
                              {metric === "monto" ? formatMonto(totalM) : formatNumber(totalU)}
                            </td>
                            {hasComp && (
                              <td className={`px-3 py-2.5 text-right font-bold text-sm ${d.zero ? "text-muted-foreground" : d.positive ? "text-green-700" : "text-red-600"}`}>
                                {d.text}
                              </td>
                            )}
                            <td className="px-4 py-2.5 text-right text-muted-foreground text-xs">100%</td>
                          </tr>
                        </tfoot>
                      );
                    })()}
                  </table>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
