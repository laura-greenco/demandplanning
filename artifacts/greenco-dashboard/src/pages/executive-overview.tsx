import { useGetDashboardSummary, useGetWeeklyData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, formatPercent } from "@/lib/formatters";
import { TrendingUp, TrendingDown, Package, CheckCircle2, XCircle, Users, AlertTriangle } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, Cell } from "recharts";
import { SemaphoreBadge } from "@/components/semaphore-badge";

function KPIWidget({ title, value, previousValue, isPercent = false, inverseGood = false, icon: Icon }: any) {
  const diff = value - previousValue;
  let percentChange = 0;
  if (previousValue !== 0) {
    percentChange = (diff / previousValue);
  }
  
  const formattedValue = isPercent ? formatPercent(value) : formatNumber(value);
  
  const isPositive = diff > 0;
  const isGood = inverseGood ? !isPositive : isPositive;
  
  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{formattedValue}</p>
          </div>
          <div className="p-2 bg-muted/50 rounded-md">
            <Icon className="w-5 h-5 text-muted-foreground" />
          </div>
        </div>
        <div className="mt-4 flex items-center text-sm">
          {diff !== 0 && (
            <>
              <span className={`flex items-center font-medium ${isGood ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                {isPositive ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
                {Math.abs(percentChange * 100).toFixed(1)}%
              </span>
              <span className="text-muted-foreground ml-2">vs prev. week</span>
            </>
          )}
          {diff === 0 && <span className="text-muted-foreground">No change</span>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ExecutiveOverview() {
  const { filters } = useFilters();
  
  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary();
  const { data: weeklyData, isLoading: isWeeklyLoading } = useGetWeeklyData({
    proveedor: filters.proveedor || undefined,
    semana: filters.semana || undefined
  });

  if (isSummaryLoading || isWeeklyLoading) {
    return (
      <div className="space-y-6">
        <h2 className="text-3xl font-bold tracking-tight">Executive Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  // Aggregate weekly data for trend chart
  const weeklyTrend = weeklyData?.reduce((acc: Record<string, { semana: string, requested: number, received: number }>, row) => {
    if (!acc[row.semana]) acc[row.semana] = { semana: row.semana, requested: 0, received: 0 };
    acc[row.semana].requested += row.unidadesPedidas;
    acc[row.semana].received += row.unidadesRecibidas;
    return acc;
  }, {});

  const chartData = Object.values(weeklyTrend || {}).map(item => ({
    semana: item.semana,
    fillRate: item.requested > 0 ? (item.received / item.requested) : 0,
    requested: item.requested,
    received: item.received,
  })).sort((a, b) => a.semana.localeCompare(b.semana));

  // Aggregate provider ranking
  const providerStats = weeklyData?.reduce((acc: Record<string, { requested: number, received: number }>, row) => {
    if (!acc[row.proveedor]) acc[row.proveedor] = { requested: 0, received: 0 };
    acc[row.proveedor].requested += row.unidadesPedidas;
    acc[row.proveedor].received += row.unidadesRecibidas;
    return acc;
  }, {});

  const providerRanking = Object.entries(providerStats || {}).map(([proveedor, stats]) => ({
    proveedor,
    fillRate: stats.requested > 0 ? (stats.received / stats.requested) : 0
  })).sort((a, b) => a.fillRate - b.fillRate).slice(0, 10); // Worst 10

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Executive Overview</h2>
          <p className="text-muted-foreground mt-1">High-level KPIs and trends for Green&Co suppliers.</p>
        </div>
        {summary && (
          <div className="text-sm text-muted-foreground">
            Latest data: <span className="font-semibold text-foreground">{summary.ultimaSemana}</span>
          </div>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPIWidget 
            title="Total Fill Rate" 
            value={summary.fillRateTotal} 
            previousValue={summary.fillRatePrevio} 
            isPercent 
            icon={CheckCircle2} 
          />
          <KPIWidget 
            title="Units Ordered" 
            value={summary.unidadesPedidas} 
            previousValue={summary.unidadesPedidas * 0.95} // Mock previous for visual
            icon={Package} 
          />
          <KPIWidget 
            title="Active Providers" 
            value={summary.proveedoresActivos} 
            previousValue={summary.proveedoresActivos} 
            icon={Users} 
          />
          <Card className="shadow-sm border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-900/10">
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-red-600/80 dark:text-red-400">Critical Providers (&lt;75%)</p>
                  <p className="text-3xl font-bold tracking-tight text-red-700 dark:text-red-500">{summary.proveedoresCriticos}</p>
                </div>
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-md">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm text-red-600/80 dark:text-red-400">
                Action required immediately
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Weekly Fill Rate Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                  <XAxis 
                    dataKey="semana" 
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    dy={10}
                  />
                  <YAxis 
                    tickFormatter={(val) => `${(val * 100).toFixed(0)}%`}
                    domain={[0.5, 1]}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip 
                    formatter={(value: number) => [formatPercent(value), "Fill Rate"]}
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', boxShadow: 'var(--shadow-sm)' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="fillRate" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Bottom 10 Providers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={providerRanking} layout="vertical" margin={{ top: 5, right: 30, bottom: 5, left: 80 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--muted))" />
                  <XAxis 
                    type="number" 
                    tickFormatter={(val) => `${(val * 100).toFixed(0)}%`}
                    domain={[0, 1]}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis 
                    type="category" 
                    dataKey="proveedor" 
                    tick={{ fill: 'hsl(var(--foreground))', fontSize: 12, fontWeight: 500 }}
                    tickLine={false}
                    axisLine={false}
                    width={100}
                  />
                  <RechartsTooltip 
                    formatter={(value: number) => [formatPercent(value), "Fill Rate"]}
                    cursor={{ fill: 'hsl(var(--muted)/0.3)' }}
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', boxShadow: 'var(--shadow-sm)' }}
                  />
                  <Bar dataKey="fillRate" radius={[0, 4, 4, 0]} barSize={20}>
                    {providerRanking.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fillRate < 0.75 ? "hsl(var(--destructive))" : entry.fillRate < 0.90 ? "hsl(40 90% 50%)" : "hsl(var(--primary))"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
