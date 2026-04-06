import { useState } from "react";
import { useGetWeeklyData } from "@workspace/api-client-react";
import { useFilters } from "@/hooks/use-filters";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SemaphoreBadge } from "@/components/semaphore-badge";
import { formatNumber } from "@/lib/formatters";
import { Search, ArrowUpDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export default function ProviderAnalysis() {
  const { filters } = useFilters();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'fillRate', direction: 'asc' });

  const { data, isLoading } = useGetWeeklyData({
    proveedor: filters.proveedor || undefined,
    semana: filters.semana || undefined
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-3xl font-bold tracking-tight">Provider Analysis</h2>
          <p className="text-muted-foreground">Comprehensive fill rate tracking by supplier.</p>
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

  // Aggregate if multiple weeks
  const aggregatedData = data?.reduce((acc: Record<string, any>, row) => {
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

  let tableData = Object.values(aggregatedData || {}).map(item => ({
    ...item,
    fillRate: item.unidadesPedidas > 0 ? (item.unidadesRecibidas / item.unidadesPedidas) : 0
  }));

  if (searchTerm) {
    tableData = tableData.filter(item => 
      item.proveedor.toLowerCase().includes(searchTerm.toLowerCase())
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
        <h2 className="text-3xl font-bold tracking-tight">Provider Analysis</h2>
        <p className="text-muted-foreground">Comprehensive fill rate tracking by supplier.</p>
      </div>

      <Card className="shadow-sm border-border overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="relative w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search provider..." 
              className="pl-9 h-9 bg-background"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="text-sm text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{tableData.length}</span> providers
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <SortHeader label="Provider" sortKey="proveedor" />
                <SortHeader label="Units Ordered" sortKey="unidadesPedidas" />
                <SortHeader label="Units Received" sortKey="unidadesRecibidas" />
                <SortHeader label="Units Rejected" sortKey="unidadesRechazadas" />
                <SortHeader label="Fill Rate" sortKey="fillRate" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, i) => (
                <TableRow key={i} className="hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">{row.proveedor}</TableCell>
                  <TableCell>{formatNumber(row.unidadesPedidas)}</TableCell>
                  <TableCell>{formatNumber(row.unidadesRecibidas)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatNumber(row.unidadesRechazadas)}</TableCell>
                  <TableCell>
                    <SemaphoreBadge fillRate={row.fillRate} />
                  </TableCell>
                </TableRow>
              ))}
              {tableData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                    No providers found matching your criteria.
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
