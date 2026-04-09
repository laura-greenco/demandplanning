import { useState } from "react";
import { useGetMarcaConservaData, useGetWeeklyData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SemaphoreBadge } from "@/components/semaphore-badge";
import { formatNumber, formatPercent } from "@/lib/formatters";
import { weekAxisLabel, isoWeekToRange } from "@/lib/week-dates";
import { Search, ArrowUpDown, ChevronRight, Package, TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";

const conservacionColor: Record<string, string> = {
  Refrigerado: "bg-blue-50 text-blue-700 border-blue-200",
  Congelado: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Seco: "bg-amber-50 text-amber-700 border-amber-200",
  Chocolates: "bg-orange-50 text-orange-700 border-orange-200",
};

function getConservacionColor(c: string): string {
  const key = Object.keys(conservacionColor).find((k) => c.toLowerCase().includes(k.toLowerCase()));
  return key ? conservacionColor[key] : "bg-muted text-muted-foreground border-border";
}

// ---------------------------------------------------------------------------
// Tooltip for trend chart
// ---------------------------------------------------------------------------

function TrendTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const weekRange = isoWeekToRange(d.semana);
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3 shadow-lg text-xs space-y-1.5">
      <p className="font-bold">{d.semana}</p>
      {weekRange && <p className="text-muted-foreground">{weekRange.rangeLabel}</p>}
      <div className="border-t border-border pt-1.5 space-y-1">
        <p className="flex justify-between gap-6"><span className="text-muted-foreground">Fill Rate</span><span className="font-bold">{formatPercent(d.fillRate)}</span></p>
        <p className="flex justify-between gap-6"><span className="text-muted-foreground">Pedidas</span><span>{formatNumber(d.unidadesPedidas)}</span></p>
        <p className="flex justify-between gap-6"><span className="text-muted-foreground">Recibidas</span><span>{formatNumber(d.unidadesRecibidas)}</span></p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Brand Evolution Panel
// ---------------------------------------------------------------------------

type BrandRow = {
  proveedor: string;
  marca: string;
  marcaNormalizada: string;
  conservacion: string;
  conservacionNormalizada: string;
  unidadesPedidas: number;
  unidadesRecibidas: number;
  fillRate: number;
};

function BrandEvolutionPanel({ row, onClose, semanaFrom, semanaTo }: {
  row: BrandRow; onClose: () => void; semanaFrom?: string; semanaTo?: string;
}) {
  const { data: weeklyData, isLoading } = useGetWeeklyData({
    proveedor: row.proveedor,
    marca: row.marcaNormalizada || row.marca,
    semana_from: semanaFrom || undefined,
    semana_to: semanaTo || undefined,
  });

  const chartData = (weeklyData ?? []).map((r) => ({
    semana: r.semana,
    fillRate: r.fillRate,
    unidadesPedidas: r.unidadesPedidas,
    unidadesRecibidas: r.unidadesRecibidas,
  }));

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-[600px] sm:max-w-[600px] overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground font-medium">{row.proveedor}</span>
            <span className="text-base font-bold leading-snug">{row.marcaNormalizada || row.marca}</span>
          </SheetTitle>
        </SheetHeader>

        {/* Summary metrics */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-muted/30 rounded-lg p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Fill Rate</p>
            <SemaphoreBadge fillRate={row.fillRate} />
          </div>
          <div className="bg-muted/30 rounded-lg p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Conservación</p>
            <Badge
              variant="outline"
              className={`font-normal text-xs ${getConservacionColor(row.conservacionNormalizada || row.conservacion)}`}
            >
              {row.conservacionNormalizada || row.conservacion}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="border rounded-lg p-3 flex items-center gap-3">
            <Package className="w-4 h-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Unid. pedidas</p>
              <p className="text-lg font-bold">{formatNumber(row.unidadesPedidas)}</p>
            </div>
          </div>
          <div className="border rounded-lg p-3 flex items-center gap-3">
            <TrendingUp className="w-4 h-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Unid. recibidas</p>
              <p className="text-lg font-bold">{formatNumber(row.unidadesRecibidas)}</p>
            </div>
          </div>
        </div>

        {/* Trend chart */}
        <div className="mb-2">
          <p className="text-sm font-semibold mb-1">Evolución semanal del fill rate</p>
          <p className="text-xs text-muted-foreground mb-4">
            Fill rate por semana · <span className="font-medium">{row.marcaNormalizada || row.marca}</span>
            {" "}· <span className="font-medium">{row.proveedor}</span>
          </p>
        </div>

        {isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : chartData.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-muted-foreground">Sin datos semanales para este período</div>
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                <ReferenceLine y={0.9} stroke="#166534" strokeDasharray="4 4" strokeOpacity={0.5} />
                <ReferenceLine y={0.75} stroke="#d97706" strokeDasharray="4 4" strokeOpacity={0.5} />
                <XAxis
                  dataKey="semana"
                  tickFormatter={weekAxisLabel}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 9 }}
                  tickLine={false} axisLine={false} dy={6}
                />
                <YAxis
                  tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
                  domain={[0, 1]}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                  tickLine={false} axisLine={false}
                />
                <RechartsTooltip content={<TrendTooltip />} />
                <Line
                  type="monotone" dataKey="fillRate" stroke="hsl(var(--primary))"
                  strokeWidth={2} dot={{ r: 3, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Brand & Conservation page
// ---------------------------------------------------------------------------

export default function BrandConservation() {
  const { filters } = useFilters();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBrand, setSelectedBrand] = useState<BrandRow | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "fillRate",
    direction: "asc",
  });

  const { data, isLoading } = useGetMarcaConservaData({
    proveedor: filters.proveedor || undefined,
    marca: filters.marca || undefined,
    conservacion: filters.conservacion || undefined,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-64 mb-2" />
        <Card><div className="space-y-3 p-6">{[1,2,3,4].map(i=><Skeleton key={i} className="h-10 w-full"/>)}</div></Card>
      </div>
    );
  }

  let tableData: BrandRow[] = (data ?? []).map((r) => ({
    proveedor: r.proveedor,
    marca: r.marca,
    marcaNormalizada: r.marcaNormalizada,
    conservacion: r.conservacion,
    conservacionNormalizada: r.conservacionNormalizada,
    unidadesPedidas: r.unidadesPedidas,
    unidadesRecibidas: r.unidadesRecibidas,
    fillRate: r.fillRate,
  }));

  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    tableData = tableData.filter(
      (item) =>
        item.proveedor.toLowerCase().includes(term) ||
        item.marcaNormalizada.toLowerCase().includes(term) ||
        item.conservacionNormalizada.toLowerCase().includes(term)
    );
  }

  tableData.sort((a, b) => {
    const aVal = a[sortConfig.key as keyof typeof a];
    const bVal = b[sortConfig.key as keyof typeof b];
    if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const requestSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const SortHeader = ({ label, sortKey }: { label: string; sortKey: string }) => (
    <TableHead>
      <Button
        variant="ghost"
        onClick={() => requestSort(sortKey)}
        className="h-8 px-2 -ml-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1 hover:text-foreground"
      >
        {label}<ArrowUpDown className="w-3 h-3" />
      </Button>
    </TableHead>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Marca y Conservación</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Desempeño por línea de producto y tipo de conservación.
        </p>
      </div>

      <Card className="shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="relative w-80">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar proveedor, marca o conservación..."
              className="pl-8 h-8 bg-background text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{tableData.length}</span> registros
            <span className="ml-2 text-[10px]">· clic en una fila para ver evolución</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <SortHeader label="Proveedor" sortKey="proveedor" />
                <SortHeader label="Marca" sortKey="marcaNormalizada" />
                <SortHeader label="Conservación" sortKey="conservacionNormalizada" />
                <SortHeader label="Unid. Pedidas" sortKey="unidadesPedidas" />
                <SortHeader label="Unid. Recibidas" sortKey="unidadesRecibidas" />
                <SortHeader label="Fill Rate" sortKey="fillRate" />
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, i) => (
                <TableRow
                  key={i}
                  className="hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => setSelectedBrand(row)}
                >
                  <TableCell className="font-semibold text-sm">{row.proveedor}</TableCell>
                  <TableCell className="text-sm font-medium">{row.marcaNormalizada || row.marca}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`font-normal text-xs ${getConservacionColor(row.conservacionNormalizada || row.conservacion)}`}
                    >
                      {row.conservacionNormalizada || row.conservacion}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesPedidas)}</TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesRecibidas)}</TableCell>
                  <TableCell><SemaphoreBadge fillRate={row.fillRate} /></TableCell>
                  <TableCell className="w-8 pr-3">
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
              {tableData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-sm text-muted-foreground">
                    No se encontraron registros con los filtros seleccionados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {selectedBrand && (
        <BrandEvolutionPanel
          row={selectedBrand}
          onClose={() => setSelectedBrand(null)}
          semanaFrom={filters.semanaFrom || undefined}
          semanaTo={filters.semanaTo || undefined}
        />
      )}
    </div>
  );
}
