import { useState } from "react";
import {
  useGetOcPendientesSummary,
  useGetOcPendientesTable,
  useGetOcPendientesFilters,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle, Clock, PackageX, Package, DollarSign, X, AlertCircle,
} from "lucide-react";
import { formatNumber } from "@/lib/formatters";

// ---------------------------------------------------------------------------
// Formatters
// ---------------------------------------------------------------------------

function formatMonto(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K`;
  return `$${Math.round(v).toLocaleString("es-AR")}`;
}

// ---------------------------------------------------------------------------
// Estado badge
// ---------------------------------------------------------------------------

function EstadoBadge({ estado }: { estado: string }) {
  if (estado === "SIN_ENTREGA") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-red-100 text-red-700 border border-red-200">
        <AlertTriangle className="w-2.5 h-2.5" />
        Sin entrega
      </span>
    );
  }
  if (estado === "ENTREGA_PARCIAL") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-700 border border-amber-200">
        <Clock className="w-2.5 h-2.5" />
        Parcial
      </span>
    );
  }
  return <span className="text-xs text-muted-foreground">{estado || "—"}</span>;
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

function KpiCard({
  title, value, icon: Icon, accent,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  accent?: "red" | "amber" | "neutral";
}) {
  const accentClass =
    accent === "red"    ? "bg-red-50 text-red-600 border-red-100" :
    accent === "amber"  ? "bg-amber-50 text-amber-600 border-amber-100" :
    "bg-muted/50 text-muted-foreground border-transparent";

  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <div className="flex justify-between items-start mb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
          <div className={`p-2 rounded-md border ${accentClass}`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <p className="text-3xl font-bold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// No data state
// ---------------------------------------------------------------------------

function NoDataState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-6">
      <div className="p-5 rounded-full bg-muted/40">
        <AlertCircle className="w-12 h-12 text-muted-foreground" />
      </div>
      <div className="text-center max-w-md">
        <h3 className="text-lg font-bold mb-2">Sin datos de OCs pendientes</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Este módulo consume la hoja <strong>fact_oc_pendientes_vencidas</strong> generada por Apps Script.
          Una vez publicada, configure la variable de entorno y sincronice.
        </p>
        <div className="bg-muted/40 rounded-lg px-5 py-4 text-left space-y-3">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Variable de entorno requerida</p>
            <code className="text-xs bg-muted rounded px-2 py-1 font-mono block">
              OC_PENDIENTES_VENCIDAS_CSV_URL
            </code>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Columnas esperadas en el CSV</p>
            <p className="text-[11px] font-mono text-muted-foreground leading-relaxed">
              oc, proveedor, marca, fecha_oc, fecha_entrega, dias_vencida,
              cantidad_pedida_total, cantidad_recibida_total, pendiente_unidades,
              estado_pendiente, flag_vencida, monto_total_cabecera
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Valores de estado_pendiente</p>
            <p className="text-[11px] font-mono text-muted-foreground">SIN_ENTREGA · ENTREGA_PARCIAL</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const MESES: Record<string, string> = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre",
};

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function OcPendientes() {
  const [proveedor, setProveedor] = useState("");
  const [marca, setMarca] = useState("");
  const [estadoPendiente, setEstadoPendiente] = useState("");
  const [fechaEntregaFrom, setFechaEntregaFrom] = useState("2026-01-01");
  const [fechaEntregaTo, setFechaEntregaTo] = useState("2026-12-31");
  const [selectedYear, setSelectedYear] = useState("2026");
  const [selectedMonth, setSelectedMonth] = useState("");

  const filterParams = {
    proveedor: proveedor || undefined,
    marca: marca || undefined,
    estado_pendiente: estadoPendiente || undefined,
    fecha_entrega_from: fechaEntregaFrom || undefined,
    fecha_entrega_to: fechaEntregaTo || undefined,
  };

  const { data: summary, isLoading: isSummaryLoading } = useGetOcPendientesSummary(filterParams);
  const { data: tableData, isLoading: isTableLoading } = useGetOcPendientesTable(filterParams);
  const { data: filterOptions } = useGetOcPendientesFilters();

  const allFechas = filterOptions?.fechas ?? [];
  const availableYears = [...new Set(allFechas.map((f) => f.slice(0, 4)))].sort().reverse();
  const availableMonths = selectedYear
    ? [...new Set(allFechas.filter((f) => f.startsWith(selectedYear)).map((f) => f.slice(5, 7)))].sort()
    : [];

  function applyYearMonthRange(year: string, month: string) {
    if (!year) { setFechaEntregaFrom(""); setFechaEntregaTo(""); return; }
    if (!month) {
      setFechaEntregaFrom(`${year}-01-01`);
      setFechaEntregaTo(`${year}-12-31`);
    } else {
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      setFechaEntregaFrom(`${year}-${month}-01`);
      setFechaEntregaTo(`${year}-${month}-${String(lastDay).padStart(2, "0")}`);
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

  const hasData    = summary?.hasData ?? false;
  const hasFilters = !!(selectedYear || selectedMonth || proveedor || marca || estadoPendiente || fechaEntregaFrom || fechaEntregaTo);

  const clearFilters = () => {
    setProveedor(""); setMarca(""); setEstadoPendiente("");
    setFechaEntregaFrom(""); setFechaEntregaTo("");
    setSelectedYear(""); setSelectedMonth("");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">OCs Pendientes Vencidas</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Órdenes de compra con fecha de entrega vencida que no fueron completamente recibidas
        </p>
      </div>

      {/* Filter bar — two rows */}
      <div className="bg-muted/20 border border-border rounded-lg px-4 py-3 space-y-2.5">
        {/* Row 1: Period */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-muted-foreground shrink-0 w-12">Período</span>

          <Select value={selectedYear || "__all__"} onValueChange={handleYearChange}>
            <SelectTrigger className="h-7 text-xs bg-background w-24"><SelectValue placeholder="Año" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos</SelectItem>
              {availableYears.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>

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

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">Entrega desde</span>
            <input
              type="date"
              value={fechaEntregaFrom}
              onChange={(e) => { setFechaEntregaFrom(e.target.value); setSelectedYear(""); setSelectedMonth(""); }}
              className="h-7 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground font-medium shrink-0">hasta</span>
            <input
              type="date"
              value={fechaEntregaTo}
              onChange={(e) => { setFechaEntregaTo(e.target.value); setSelectedYear(""); setSelectedMonth(""); }}
              className="h-7 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Row 2: Dimension filters */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-border/40 pt-2.5">
          <span className="text-xs font-semibold text-muted-foreground shrink-0 w-12">Filtros</span>

          <Select value={estadoPendiente || "__all__"} onValueChange={(v) => setEstadoPendiente(v === "__all__" ? "" : v)}>
            <SelectTrigger className="h-7 text-xs bg-background w-40"><SelectValue placeholder="Todos los estados" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los estados</SelectItem>
              {(filterOptions?.estados ?? ["SIN_ENTREGA", "ENTREGA_PARCIAL"]).map((e) => (
                <SelectItem key={e} value={e}>{e === "SIN_ENTREGA" ? "Sin entrega" : "Entrega parcial"}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={proveedor || "__all__"} onValueChange={(v) => setProveedor(v === "__all__" ? "" : v)}>
            <SelectTrigger className="h-7 text-xs bg-background w-48"><SelectValue placeholder="Todos los proveedores" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos los proveedores</SelectItem>
              {(filterOptions?.proveedores ?? []).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>

          {(filterOptions?.marcas ?? []).length > 0 && (
            <Select value={marca || "__all__"} onValueChange={(v) => setMarca(v === "__all__" ? "" : v)}>
              <SelectTrigger className="h-7 text-xs bg-background w-36"><SelectValue placeholder="Todas las marcas" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todas las marcas</SelectItem>
                {filterOptions!.marcas.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          )}

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground">
              <X className="w-3 h-3 mr-1" />Limpiar
            </Button>
          )}
        </div>
      </div>

      {/* No data */}
      {!isSummaryLoading && !hasData && <NoDataState />}

      {/* Loading */}
      {isSummaryLoading && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      )}

      {/* Main content */}
      {!isSummaryLoading && hasData && summary && (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <KpiCard
              title="OCs Vencidas" value={formatNumber(summary.ocsVencidas)}
              icon={AlertTriangle} accent="red"
            />
            <KpiCard
              title="Sin Entrega" value={formatNumber(summary.ocsSinEntrega)}
              icon={PackageX} accent="red"
            />
            <KpiCard
              title="Entrega Parcial" value={formatNumber(summary.ocsEntregaParcial)}
              icon={Clock} accent="amber"
            />
            <KpiCard
              title="Unidades Pendientes" value={formatNumber(Math.round(summary.unidadesPendientes))}
              icon={Package}
            />
            <KpiCard
              title="Monto Pendiente" value={formatMonto(summary.montoPendiente)}
              icon={DollarSign}
            />
          </div>

          {/* Table */}
          <Card className="shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
              <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Detalle de OCs vencidas
              </p>
              <p className="text-xs text-muted-foreground">
                Ordenadas por criticidad — sin entrega primero, luego por días vencida
              </p>
            </div>
            {isTableLoading ? (
              <div className="p-4 space-y-2">{[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : (tableData ?? []).length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground">Sin OCs que coincidan con los filtros</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[900px]">
                  <thead className="sticky top-0 bg-muted/60 border-b border-border">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider">OC</th>
                      <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Proveedor</th>
                      <th className="text-left px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Marca</th>
                      <th className="text-center px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Estado</th>
                      <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">F. Entrega</th>
                      <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Días venc.</th>
                      <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Pedido</th>
                      <th className="text-right px-3 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Recibido</th>
                      <th className="text-right px-4 py-3 font-semibold text-muted-foreground uppercase tracking-wider">Pendiente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(tableData ?? []).map((row, i) => {
                      const isSinEntrega = row.estadoPendiente === "SIN_ENTREGA";
                      const rowBg = isSinEntrega ? "bg-red-50/40" : "";
                      return (
                        <tr key={i} className={`border-t border-border ${rowBg} hover:bg-muted/20 transition-colors`}>
                          <td className="px-4 py-3 font-mono font-medium text-foreground">{row.oc || "—"}</td>
                          <td className="px-3 py-3 truncate max-w-[180px]" title={row.proveedor}>{row.proveedor || "—"}</td>
                          <td className="px-3 py-3 truncate max-w-[120px]" title={row.marca}>{row.marca || "—"}</td>
                          <td className="px-3 py-3 text-center">
                            <EstadoBadge estado={row.estadoPendiente} />
                          </td>
                          <td className="px-3 py-3 text-right font-medium text-foreground">{row.fechaEntrega || "—"}</td>
                          <td className={`px-3 py-3 text-right font-bold ${
                            (row.diasVencida ?? 0) > 30 ? "text-red-600" :
                            (row.diasVencida ?? 0) > 14 ? "text-amber-600" : "text-foreground"
                          }`}>
                            {(row.diasVencida ?? 0) > 0 ? `${row.diasVencida}d` : "—"}
                          </td>
                          <td className="px-3 py-3 text-right">{formatNumber(Math.round(row.cantidadPedidaTotal))}</td>
                          <td className="px-3 py-3 text-right">{formatNumber(Math.round(row.cantidadRecibidaTotal))}</td>
                          <td className={`px-4 py-3 text-right font-bold ${isSinEntrega ? "text-red-700" : "text-amber-700"}`}>
                            {formatNumber(Math.round(row.pendienteUnidades))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-border bg-muted/30">
                    <tr>
                      <td colSpan={6} className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        Total ({(tableData ?? []).length} OCs)
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-sm">
                        {formatNumber(Math.round((tableData ?? []).reduce((s, r) => s + r.cantidadPedidaTotal, 0)))}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-sm">
                        {formatNumber(Math.round((tableData ?? []).reduce((s, r) => s + r.cantidadRecibidaTotal, 0)))}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-sm text-red-700">
                        {formatNumber(Math.round((tableData ?? []).reduce((s, r) => s + r.pendienteUnidades, 0)))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
