import { useState } from "react";
import { useGetWeeklyData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SemaphoreBadge } from "@/components/semaphore-badge";
import { formatNumber } from "@/lib/formatters";
import { Search, ArrowUpDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export default function ProviderAnalysis() {
  const { filters } = useFilters();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "fillRate",
    direction: "asc",
  });

  const { data, isLoading } = useGetWeeklyData({
    semana_from: filters.semanaFrom || undefined,
    semana_to: filters.semanaTo || undefined,
    proveedor: filters.proveedor || undefined,
    marca: filters.marca || undefined,
    conservacion: filters.conservacion || undefined,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-64 mb-2" />
        <Card><div className="space-y-3 p-6">{[1,2,3,4,5].map(i=><Skeleton key={i} className="h-10 w-full"/>)}</div></Card>
      </div>
    );
  }

  // Aggregate per provider
  const providerMap: Record<string, { pedidas: number; recibidas: number; rechazadas: number }> = {};
  for (const row of data ?? []) {
    if (!providerMap[row.proveedor]) providerMap[row.proveedor] = { pedidas: 0, recibidas: 0, rechazadas: 0 };
    providerMap[row.proveedor].pedidas += row.unidadesPedidas;
    providerMap[row.proveedor].recibidas += row.unidadesRecibidas;
    providerMap[row.proveedor].rechazadas += row.unidadesRechazadas;
  }

  let tableData = Object.entries(providerMap).map(([proveedor, s]) => ({
    proveedor,
    unidadesPedidas: s.pedidas,
    unidadesRecibidas: s.recibidas,
    unidadesRechazadas: s.rechazadas,
    fillRate: s.pedidas > 0 ? s.recibidas / s.pedidas : 0,
  }));

  if (searchTerm) {
    tableData = tableData.filter((item) =>
      item.proveedor.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }

  tableData.sort((a, b) => {
    const aVal = a[sortConfig.key as keyof typeof a] as number | string;
    const bVal = b[sortConfig.key as keyof typeof b] as number | string;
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

  const periodoLabel = filters.semanaFrom || filters.semanaTo
    ? `${filters.semanaFrom || "inicio"} → ${filters.semanaTo || "fin"}`
    : "Período completo";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Análisis por Proveedor</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Fill rate acumulado por proveedor · <span className="font-semibold">{periodoLabel}</span>
          {filters.marca && <span className="text-primary ml-2">· Marca: {filters.marca}</span>}
        </p>
      </div>

      <Card className="shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="relative w-72">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar proveedor..."
              className="pl-8 h-8 bg-background text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{tableData.length}</span> proveedores
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <SortHeader label="Proveedor" sortKey="proveedor" />
                <SortHeader label="Unid. Pedidas" sortKey="unidadesPedidas" />
                <SortHeader label="Unid. Recibidas" sortKey="unidadesRecibidas" />
                <SortHeader label="Unid. Rechazadas" sortKey="unidadesRechazadas" />
                <SortHeader label="Fill Rate" sortKey="fillRate" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, i) => (
                <TableRow key={i} className="hover:bg-muted/20 transition-colors">
                  <TableCell className="font-semibold text-sm">{row.proveedor}</TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesPedidas)}</TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesRecibidas)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatNumber(row.unidadesRechazadas)}</TableCell>
                  <TableCell><SemaphoreBadge fillRate={row.fillRate} /></TableCell>
                </TableRow>
              ))}
              {tableData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-sm text-muted-foreground">
                    No se encontraron proveedores con los filtros seleccionados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
