import { useState } from "react";
import { useGetSkuData, useGetWeeklyData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { SemaphoreBadge } from "@/components/semaphore-badge";
import { formatNumber, formatPercent } from "@/lib/formatters";
import { isoWeekToRange, weekAxisLabel } from "@/lib/week-dates";
import { Search, ArrowUpDown, TrendingUp, Package, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";

// ---------------------------------------------------------------------------
// Código modelo base helper
// ---------------------------------------------------------------------------

function getCodModeloBase(sku: string): string {
  if (!sku) return "";
  return sku.split(".")[0].trim().toUpperCase();
}

// ---------------------------------------------------------------------------
// Conservation badge colors
// ---------------------------------------------------------------------------

const conservacionColor: Record<string, string> = {
  Refrigerado: "bg-blue-50 text-blue-700 border-blue-200",
  Congelado: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Seco: "bg-amber-50 text-amber-700 border-amber-200",
  Chocolates: "bg-orange-50 text-orange-700 border-orange-200",
};

function getConservacionColor(c: string): string {
  const key = Object.keys(conservacionColor).find((k) => c?.toLowerCase().includes(k.toLowerCase()));
  return key ? conservacionColor[key] : "bg-muted text-muted-foreground border-border";
}

// ---------------------------------------------------------------------------
// SKU Evolution Panel
// ---------------------------------------------------------------------------

type SkuRow = {
  codModeloBase: string;
  codModelo: string;
  descripcion: string;
  proveedor: string;
  marcaNormalizada: string;
  conservacionNormalizada: string;
  unidadesPedidas: number;
  unidadesRecibidas: number;
  fillRate: number;
};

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

function SkuEvolutionPanel({ sku, onClose, semanaFrom, semanaTo }: {
  sku: SkuRow; onClose: () => void; semanaFrom?: string; semanaTo?: string;
}) {
  const { data: weeklyData, isLoading } = useGetWeeklyData({
    proveedor: sku.proveedor,
    marca: sku.marcaNormalizada || undefined,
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
            <span className="font-mono text-sm text-muted-foreground">{sku.codModeloBase}</span>
            <span className="text-base font-bold leading-snug">{sku.descripcion}</span>
          </SheetTitle>
        </SheetHeader>

        {/* SKU info */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {[
            { label: "Proveedor", value: sku.proveedor },
            { label: "Marca", value: sku.marcaNormalizada },
            { label: "Conservación", value: sku.conservacionNormalizada, isConservacion: true },
            { label: "Fill Rate Total", value: formatPercent(sku.fillRate), isFillRate: true, fillRate: sku.fillRate },
          ].map((item, i) => (
            <div key={i} className="bg-muted/30 rounded-lg p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">{item.label}</p>
              {item.isConservacion ? (
                <Badge variant="outline" className={`font-normal text-xs ${getConservacionColor(item.value)}`}>{item.value}</Badge>
              ) : item.isFillRate ? (
                <SemaphoreBadge fillRate={item.fillRate!} />
              ) : (
                <p className="text-sm font-semibold">{item.value}</p>
              )}
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="border rounded-lg p-3 flex items-center gap-3">
            <Package className="w-4 h-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Unid. pedidas</p>
              <p className="text-lg font-bold">{formatNumber(sku.unidadesPedidas)}</p>
            </div>
          </div>
          <div className="border rounded-lg p-3 flex items-center gap-3">
            <TrendingUp className="w-4 h-4 text-muted-foreground shrink-0" />
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Unid. recibidas</p>
              <p className="text-lg font-bold">{formatNumber(sku.unidadesRecibidas)}</p>
            </div>
          </div>
        </div>

        {/* Weekly evolution chart for marca + proveedor */}
        <div className="mb-2">
          <p className="text-sm font-semibold mb-1">Evolución semanal del fill rate</p>
          <p className="text-xs text-muted-foreground mb-4">
            Fill rate por semana · <span className="font-medium">{sku.marcaNormalizada}</span>
            {" "}· <span className="font-medium">{sku.proveedor}</span>
          </p>
        </div>

        {isLoading ? (
          <Skeleton className="h-56 w-full" />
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
// SKU Detail page
// ---------------------------------------------------------------------------

export default function SkuDetail() {
  const { filters } = useFilters();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSku, setSelectedSku] = useState<SkuRow | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "codModeloBase",
    direction: "asc",
  });

  const { data, isLoading } = useGetSkuData({
    proveedor: filters.proveedor || undefined,
    marca: filters.marca || undefined,
    conservacion: filters.conservacion || undefined,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-48 mb-2" />
        <Card><div className="space-y-3 p-6">{[1,2,3,4,5].map(i=><Skeleton key={i} className="h-10 w-full"/>)}</div></Card>
      </div>
    );
  }

  // Aggregate by codModeloBase: sum units, recalculate fill rate, keep first metadata
  const grouped = new Map<string, SkuRow>();
  for (const r of data ?? []) {
    const base = getCodModeloBase(r.codModelo);
    if (!grouped.has(base)) {
      grouped.set(base, {
        codModeloBase: base,
        codModelo: r.codModelo,
        descripcion: r.descripcion,
        proveedor: r.proveedor,
        marcaNormalizada: r.marcaNormalizada,
        conservacionNormalizada: r.conservacionNormalizada,
        unidadesPedidas: 0,
        unidadesRecibidas: 0,
        fillRate: 0,
      });
    }
    const entry = grouped.get(base)!;
    entry.unidadesPedidas += r.unidadesPedidas;
    entry.unidadesRecibidas += r.unidadesRecibidas;
    entry.fillRate = entry.unidadesPedidas > 0 ? entry.unidadesRecibidas / entry.unidadesPedidas : 0;
  }

  let tableData: SkuRow[] = [...grouped.values()];

  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    tableData = tableData.filter(
      (item) =>
        item.codModeloBase.toLowerCase().includes(term) ||
        item.codModelo.toLowerCase().includes(term) ||
        item.descripcion.toLowerCase().includes(term) ||
        item.proveedor.toLowerCase().includes(term) ||
        item.marcaNormalizada.toLowerCase().includes(term)
    );
  }

  tableData.sort((a, b) => {
    const aVal = a[sortConfig.key as keyof SkuRow];
    const bVal = b[sortConfig.key as keyof SkuRow];
    if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  // Totals over visible (filtered + sorted) rows
  const totalPedidas = tableData.reduce((s, r) => s + r.unidadesPedidas, 0);
  const totalRecibidas = tableData.reduce((s, r) => s + r.unidadesRecibidas, 0);
  const totalFillRate = totalPedidas > 0 ? totalRecibidas / totalPedidas : 0;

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
        <h2 className="text-2xl font-bold tracking-tight">Detalle por SKU</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Vista granular por artículo. <span className="text-primary font-medium">Hacé click en una fila para ver su evolución temporal.</span>
        </p>
      </div>

      {filters.marca && (
        <div className="flex items-center gap-2 text-sm text-primary bg-primary/5 border border-primary/20 rounded-lg px-4 py-2.5">
          <span className="font-semibold">Marca:</span>
          <span>{filters.marca}</span>
          <span className="text-muted-foreground ml-1">— mostrando {tableData.length} SKUs</span>
        </div>
      )}

      <Card className="shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="relative w-80">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar código, descripción, marca..."
              className="pl-8 h-8 bg-background text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{tableData.length}</span> artículos
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <SortHeader label="SKU" sortKey="codModeloBase" />
                <SortHeader label="Descripción" sortKey="descripcion" />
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
                  className="hover:bg-primary/5 cursor-pointer transition-colors group"
                  onClick={() => setSelectedSku(row)}
                >
                  <TableCell className="font-mono text-xs font-semibold text-foreground">{row.codModeloBase}</TableCell>
                  <TableCell>
                    <span className="text-sm font-medium truncate max-w-[180px] block" title={row.descripcion}>{row.descripcion}</span>
                  </TableCell>
                  <TableCell className="text-sm">{row.proveedor}</TableCell>
                  <TableCell className="text-sm font-medium">{row.marcaNormalizada}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`font-normal text-xs ${getConservacionColor(row.conservacionNormalizada)}`}>
                      {row.conservacionNormalizada}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesPedidas)}</TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesRecibidas)}</TableCell>
                  <TableCell><SemaphoreBadge fillRate={row.fillRate} /></TableCell>
                  <TableCell>
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </TableCell>
                </TableRow>
              ))}
              {tableData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-12 text-sm text-muted-foreground">
                    No se encontraron artículos con los filtros seleccionados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>

            {tableData.length > 0 && (
              <TableFooter className="bg-muted/40 border-t-2 border-border">
                <TableRow className="hover:bg-muted/40">
                  <TableCell colSpan={5} className="py-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Total visible
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground font-normal">
                      ({tableData.length} {tableData.length === 1 ? "SKU" : "SKUs"})
                    </span>
                  </TableCell>
                  <TableCell className="text-sm font-bold">{formatNumber(totalPedidas)}</TableCell>
                  <TableCell className="text-sm font-bold">{formatNumber(totalRecibidas)}</TableCell>
                  <TableCell><SemaphoreBadge fillRate={totalFillRate} /></TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      </Card>

      {selectedSku && (
        <SkuEvolutionPanel
          sku={selectedSku}
          onClose={() => setSelectedSku(null)}
          semanaFrom={filters.semanaFrom || undefined}
          semanaTo={filters.semanaTo || undefined}
        />
      )}
    </div>
  );
}
