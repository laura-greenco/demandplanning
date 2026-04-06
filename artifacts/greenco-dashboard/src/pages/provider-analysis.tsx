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
    proveedor: filters.proveedor || undefined,
    semana: filters.semana || undefined,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-7 w-64 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Card>
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        </Card>
      </div>
    );
  }

  const aggregatedData = (data ?? []).reduce((acc: Record<string, any>, row) => {
    if (!acc[row.proveedor]) {
      acc[row.proveedor] = {
        proveedor: row.proveedor,
        unidadesPedidas: 0,
        unidadesRecibidas: 0,
        unidadesRechazadas: 0,
      };
    }
    acc[row.proveedor].unidadesPedidas += row.unidadesPedidas;
    acc[row.proveedor].unidadesRecibidas += row.unidadesRecibidas;
    acc[row.proveedor].unidadesRechazadas += row.unidadesRechazadas;
    return acc;
  }, {});

  let tableData = Object.values(aggregatedData).map((item: any) => ({
    ...item,
    fillRate: item.unidadesPedidas > 0 ? item.unidadesRecibidas / item.unidadesPedidas : 0,
  }));

  if (searchTerm) {
    tableData = tableData.filter((item) =>
      item.proveedor.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }

  tableData.sort((a, b) => {
    const aVal = a[sortConfig.key];
    const bVal = b[sortConfig.key];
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
        {label}
        <ArrowUpDown className="w-3 h-3" />
      </Button>
    </TableHead>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Análisis por Proveedor</h2>
        <p className="text-sm text-muted-foreground mt-1">Fill rate acumulado por proveedor en el período seleccionado.</p>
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
            Mostrando <span className="font-semibold text-foreground">{tableData.length}</span> proveedores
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
                  <TableCell>
                    <SemaphoreBadge fillRate={row.fillRate} />
                  </TableCell>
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
