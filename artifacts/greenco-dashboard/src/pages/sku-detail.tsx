import { useState } from "react";
import { useGetSkuData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SemaphoreBadge } from "@/components/semaphore-badge";
import { formatNumber } from "@/lib/formatters";
import { Search, ArrowUpDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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

export default function SkuDetail() {
  const { filters } = useFilters();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "fillRate",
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

  let tableData = [...(data ?? [])];

  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    tableData = tableData.filter(
      (item) =>
        item.codModelo.toLowerCase().includes(term) ||
        item.descripcion.toLowerCase().includes(term) ||
        item.proveedor.toLowerCase().includes(term) ||
        item.marcaNormalizada.toLowerCase().includes(term)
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
        <h2 className="text-2xl font-bold tracking-tight">Detalle por Código Modelo</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Vista granular por artículo para análisis y negociación con proveedores.
        </p>
      </div>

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
                <SortHeader label="Cód. Modelo" sortKey="codModelo" />
                <SortHeader label="Descripción" sortKey="descripcion" />
                <SortHeader label="Proveedor" sortKey="proveedor" />
                <SortHeader label="Marca" sortKey="marcaNormalizada" />
                <SortHeader label="Conservación" sortKey="conservacionNormalizada" />
                <SortHeader label="Unid. Pedidas" sortKey="unidadesPedidas" />
                <SortHeader label="Unid. Recibidas" sortKey="unidadesRecibidas" />
                <SortHeader label="Fill Rate" sortKey="fillRate" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, i) => (
                <TableRow key={i} className="hover:bg-muted/20 transition-colors">
                  <TableCell className="font-mono text-xs text-muted-foreground">{row.codModelo}</TableCell>
                  <TableCell>
                    <span className="text-sm font-medium truncate max-w-[200px] block" title={row.descripcion}>
                      {row.descripcion}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">{row.proveedor}</TableCell>
                  <TableCell className="text-sm">{row.marcaNormalizada}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`font-normal text-xs ${getConservacionColor(row.conservacionNormalizada)}`}
                    >
                      {row.conservacionNormalizada}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesPedidas)}</TableCell>
                  <TableCell className="text-sm">{formatNumber(row.unidadesRecibidas)}</TableCell>
                  <TableCell><SemaphoreBadge fillRate={row.fillRate} /></TableCell>
                </TableRow>
              ))}
              {tableData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-sm text-muted-foreground">
                    No se encontraron artículos con los filtros seleccionados.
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
