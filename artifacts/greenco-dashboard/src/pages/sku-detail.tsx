import { useState } from "react";
import { useGetSkuData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SemaphoreBadge } from "@/components/semaphore-badge";
import { formatNumber } from "@/lib/formatters";
import { Search, ArrowUpDown, FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export default function SkuDetail() {
  const { filters } = useFilters();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'fillRate', direction: 'asc' }); // Default sort by worst fill rate

  const { data, isLoading } = useGetSkuData({
    proveedor: filters.proveedor || undefined,
    marca: filters.marca || undefined,
    conservacion: filters.conservacion || undefined,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-3xl font-bold tracking-tight">SKU Detail</h2>
          <p className="text-muted-foreground">Granular item-level view for supplier negotiations.</p>
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-8 w-64" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  let tableData = [...(data || [])];

  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    tableData = tableData.filter(item => 
      item.proveedor.toLowerCase().includes(term) ||
      item.sku.toLowerCase().includes(term) ||
      item.descripcion.toLowerCase().includes(term) ||
      item.marca.toLowerCase().includes(term)
    );
  }

  tableData.sort((a, b) => {
    const aValue = a[sortConfig.key as keyof typeof a];
    const bValue = b[sortConfig.key as keyof typeof b];
    
    if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const SortHeader = ({ label, sortKey }: { label: string, sortKey: string }) => (
    <TableHead>
      <Button variant="ghost" onClick={() => requestSort(sortKey)} className="h-8 px-2 -ml-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1 hover:text-foreground">
        {label}
        <ArrowUpDown className="w-3 h-3" />
      </Button>
    </TableHead>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-3xl font-bold tracking-tight">SKU Detail</h2>
        <p className="text-muted-foreground">Granular item-level view for supplier negotiations.</p>
      </div>

      <Card className="shadow-sm border-border overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="relative w-80">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search SKU, description, brand..." 
              className="pl-9 h-9 bg-background"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="text-sm text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{tableData.length}</span> items
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <SortHeader label="SKU" sortKey="sku" />
                <SortHeader label="Description" sortKey="descripcion" />
                <SortHeader label="Provider" sortKey="proveedor" />
                <SortHeader label="Brand" sortKey="marca" />
                <SortHeader label="Ordered" sortKey="unidadesPedidas" />
                <SortHeader label="Received" sortKey="unidadesRecibidas" />
                <SortHeader label="Fill Rate" sortKey="fillRate" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, i) => (
                <TableRow key={i} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="font-mono text-xs text-muted-foreground">{row.sku}</TableCell>
                  <TableCell>
                    <div className="font-medium text-sm flex items-center gap-2">
                      <FileText className="w-3 h-3 text-muted-foreground shrink-0" />
                      <span className="truncate max-w-[200px] block" title={row.descripcion}>{row.descripcion}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{row.proveedor}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{row.marca}</TableCell>
                  <TableCell>{formatNumber(row.unidadesPedidas)}</TableCell>
                  <TableCell>{formatNumber(row.unidadesRecibidas)}</TableCell>
                  <TableCell>
                    <SemaphoreBadge fillRate={row.fillRate} />
                  </TableCell>
                </TableRow>
              ))}
              {tableData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                    No SKUs found matching your criteria.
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
