import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SyncService } from '../sync/sync.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sync: SyncService,
  ) {}

  // ---------------------------------------------------------------------------
  // Cross-filter helper
  // ---------------------------------------------------------------------------

  private async getMarcaProveedorSet(
    marca?: string,
    conservacion?: string,
  ): Promise<Set<string> | null> {
    if (!marca && !conservacion) return null;
    const where: Record<string, unknown> = {};
    if (marca) where['marcaNormalizada'] = marca;
    if (conservacion) where['conservacionNormalizada'] = conservacion;
    const rows = await this.prisma.dashMarcaConserva.findMany({
      distinct: ['proveedor'],
      select: { proveedor: true },
      where,
    });
    return new Set(rows.map((r) => r.proveedor).filter(Boolean) as string[]);
  }

  // ---------------------------------------------------------------------------
  // Period helpers
  // ---------------------------------------------------------------------------

  private parseIsoWeek(semana: string): { year: number; week: number } {
    const m = semana.match(/^(\d{4})-W(\d{2})$/);
    if (!m) return { year: 0, week: 0 };
    return { year: parseInt(m[1]), week: parseInt(m[2]) };
  }

  private weekDiff(
    a: { year: number; week: number },
    b: { year: number; week: number },
  ): number {
    return (b.year - a.year) * 52 + (b.week - a.week);
  }

  private addWeeks(semana: string, delta: number): string {
    const { year, week } = this.parseIsoWeek(semana);
    if (!year) return semana;
    let totalWeeks = week + delta;
    let y = year;
    while (totalWeeks <= 0) { y--; totalWeeks += 52; }
    while (totalWeeks > 52) { y++; totalWeeks -= 52; }
    return `${y}-W${totalWeeks.toString().padStart(2, '0')}`;
  }

  private shiftPeriodBack(semanaFrom: string, semanaTo: string) {
    const weeksFrom = this.parseIsoWeek(semanaFrom);
    const weeksTo = this.parseIsoWeek(semanaTo);
    const diff = this.weekDiff(weeksFrom, weeksTo) + 1;
    return {
      from: this.addWeeks(semanaFrom, -diff),
      to: this.addWeeks(semanaTo, -diff),
    };
  }

  private aggregatePeriod(rows: { proveedor: string; unidadesPedidas: number; unidadesRecibidas: number; unidadesRechazadas: number }[]) {
    const pedidas = rows.reduce((s, r) => s + r.unidadesPedidas, 0);
    const recibidas = rows.reduce((s, r) => s + r.unidadesRecibidas, 0);
    const rechazadas = rows.reduce((s, r) => s + r.unidadesRechazadas, 0);
    const fillRate = pedidas > 0 ? recibidas / pedidas : 0;
    const proveedores = new Set(rows.map((r) => r.proveedor));
    const criticos = [...proveedores].filter((p) => {
      const provRows = rows.filter((r) => r.proveedor === p);
      const ped = provRows.reduce((s, r) => s + r.unidadesPedidas, 0);
      const rec = provRows.reduce((s, r) => s + r.unidadesRecibidas, 0);
      return ped > 0 && rec / ped < 0.75;
    });
    return { pedidas, recibidas, rechazadas, fillRate, proveedoresActivos: proveedores.size, criticos: criticos.length };
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/summary
  // ---------------------------------------------------------------------------

  async getSummary(query: Record<string, string>) {
    const { semana_from, semana_to, comparison_mode, proveedor, marca, conservacion } = query;

    const allRows = await this.prisma.dashSemanalProveedor.findMany();
    if (allRows.length === 0) {
      return {
        fillRateTotal: 0, fillRateComparativo: null, deltaAbsoluto: null, deltaPct: null,
        unidadesPedidas: 0, unidadesRecibidas: 0, unidadesRechazadas: 0,
        proveedoresActivos: 0, codigosModeloActivos: 0, proveedoresCriticos: 0,
        ultimaSemana: '', periodoFrom: '', periodoTo: '', comparisonMode: comparison_mode ?? 'none',
      };
    }

    const semanas = [...new Set(allRows.map((r) => r.semana))].sort();
    const from = semana_from || semanas[0];
    const to = semana_to || semanas[semanas.length - 1];
    const ultimaSemana = semanas[semanas.length - 1];

    const marcaSet = await this.getMarcaProveedorSet(marca, conservacion);

    let currentRows = allRows.filter((r) => r.semana >= from && r.semana <= to);
    if (proveedor) currentRows = currentRows.filter((r) => r.proveedor === proveedor);
    if (marcaSet) currentRows = currentRows.filter((r) => marcaSet.has(r.proveedor));

    const { pedidas, recibidas, rechazadas, fillRate, proveedoresActivos, criticos } = this.aggregatePeriod(currentRows);

    const codigosModeloActivos = await this.prisma.dashSku.count();

    let fillRateComparativo: number | null = null;
    let deltaAbsoluto: number | null = null;
    let deltaPct: number | null = null;

    if (comparison_mode === 'previous_period') {
      const prevPeriod = this.shiftPeriodBack(from, to);
      let prevRows = allRows.filter((r) => r.semana >= prevPeriod.from && r.semana <= prevPeriod.to);
      if (proveedor) prevRows = prevRows.filter((r) => r.proveedor === proveedor);
      if (marcaSet) prevRows = prevRows.filter((r) => marcaSet.has(r.proveedor));
      const prevAgg = this.aggregatePeriod(prevRows);
      if (prevAgg.pedidas > 0) {
        fillRateComparativo = prevAgg.fillRate;
        deltaAbsoluto = fillRate - fillRateComparativo;
        deltaPct = fillRateComparativo !== 0 ? deltaAbsoluto / fillRateComparativo : null;
      }
    }

    return {
      fillRateTotal: fillRate, fillRateComparativo, deltaAbsoluto, deltaPct,
      unidadesPedidas: pedidas, unidadesRecibidas: recibidas, unidadesRechazadas: rechazadas,
      proveedoresActivos, codigosModeloActivos, proveedoresCriticos: criticos,
      ultimaSemana, periodoFrom: from, periodoTo: to, comparisonMode: comparison_mode ?? 'none',
    };
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/trend
  // ---------------------------------------------------------------------------

  async getTrend(query: Record<string, string>) {
    const { semana_from, semana_to, granularity, proveedor, marca, conservacion } = query;

    const marcaSet = await this.getMarcaProveedorSet(marca, conservacion);

    const where: Record<string, unknown> = {};
    if (semana_from || semana_to) {
      where['semana'] = {
        ...(semana_from ? { gte: semana_from } : {}),
        ...(semana_to ? { lte: semana_to } : {}),
      };
    }
    if (proveedor) where['proveedor'] = proveedor;
    if (marcaSet && marcaSet.size > 0) where['proveedor'] = { in: [...marcaSet] };

    const rows = await this.prisma.dashSemanalProveedor.findMany({ where });

    const grouped: Record<string, { pedidas: number; recibidas: number }> = {};
    for (const r of rows) {
      let key: string;
      if (granularity === 'year') key = r.anioOc || r.semana.slice(0, 4);
      else if (granularity === 'month') key = r.mesOc || `${r.semana.slice(0, 4)}-${r.semana.slice(6)}`;
      else key = r.semana;

      if (!grouped[key]) grouped[key] = { pedidas: 0, recibidas: 0 };
      grouped[key].pedidas += r.unidadesPedidas;
      grouped[key].recibidas += r.unidadesRecibidas;
    }

    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([periodo, s]) => ({
        periodo,
        unidadesPedidas: s.pedidas,
        unidadesRecibidas: s.recibidas,
        fillRate: s.pedidas > 0 ? s.recibidas / s.pedidas : 0,
      }));
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/weekly
  // ---------------------------------------------------------------------------

  async getWeekly(query: Record<string, string>) {
    const { proveedor, semana, semana_from, semana_to, marca, conservacion } = query;

    const marcaSet = await this.getMarcaProveedorSet(marca, conservacion);

    const where: Record<string, unknown> = {};
    if (proveedor) where['proveedor'] = proveedor;
    if (semana) where['semana'] = semana;
    if (semana_from || semana_to) {
      where['semana'] = {
        ...(semana_from ? { gte: semana_from } : {}),
        ...(semana_to ? { lte: semana_to } : {}),
      };
    }
    if (marcaSet && marcaSet.size > 0) where['proveedor'] = { in: [...marcaSet] };

    const rows = await this.prisma.dashSemanalProveedor.findMany({
      where,
      orderBy: { semana: 'asc' },
    });

    return rows.map((r) => ({
      semana: r.semana, proveedor: r.proveedor,
      unidadesPedidas: r.unidadesPedidas, unidadesRecibidas: r.unidadesRecibidas,
      unidadesRechazadas: r.unidadesRechazadas, fillRate: r.fillRate,
    }));
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/marca-conserva
  // ---------------------------------------------------------------------------

  async getMarcaConserva(query: Record<string, string>) {
    const { proveedor, marca, conservacion } = query;

    const where: Record<string, unknown> = {};
    if (proveedor) where['proveedor'] = proveedor;
    if (marca) where['marcaNormalizada'] = marca;
    if (conservacion) where['conservacionNormalizada'] = conservacion;

    const rows = await this.prisma.dashMarcaConserva.findMany({ where });

    return rows.map((r) => ({
      proveedor: r.proveedor, marca: r.marca, marcaNormalizada: r.marcaNormalizada,
      conservacion: r.conservacion, conservacionNormalizada: r.conservacionNormalizada,
      unidadesPedidas: r.unidadesPedidas, unidadesRecibidas: r.unidadesRecibidas, fillRate: r.fillRate,
    }));
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/sku
  // ---------------------------------------------------------------------------

  async getSku(query: Record<string, string>) {
    const { proveedor, marca, conservacion } = query;

    const where: Record<string, unknown> = {};
    if (proveedor) where['proveedor'] = proveedor;
    if (marca) where['marcaNormalizada'] = marca;
    if (conservacion) where['conservacionNormalizada'] = conservacion;

    const rows = await this.prisma.dashSku.findMany({
      where,
      orderBy: { fillRate: 'asc' },
    });

    return rows.map((r) => ({
      proveedor: r.proveedor, codModelo: r.sku, descripcion: r.descripcion,
      marcaNormalizada: r.marcaNormalizada, conservacionNormalizada: r.conservacionNormalizada,
      unidadesPedidas: r.unidadesPedidas, unidadesRecibidas: r.unidadesRecibidas, fillRate: r.fillRate,
    }));
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/sku-weekly
  // ---------------------------------------------------------------------------

  async getSkuWeekly(query: Record<string, string>) {
    const { cod_modelo_base, semana_from, semana_to } = query;
    if (!cod_modelo_base) return [];

    const semanaWhere: Record<string, unknown> = {};
    if (semana_from) semanaWhere['gte'] = semana_from;
    if (semana_to) semanaWhere['lte'] = semana_to;

    const grouped = await this.prisma.dashOcDetalle.groupBy({
      by: ['semanaOc'],
      where: {
        codModeloBase: cod_modelo_base,
        ...(Object.keys(semanaWhere).length > 0 ? { semanaOc: semanaWhere } : {}),
      },
      _sum: { cantidadPedida: true, cantidadRecibida: true },
      orderBy: { semanaOc: 'asc' },
    });

    return grouped
      .filter((r) => r.semanaOc)
      .map((r) => {
        const pedidas = r._sum.cantidadPedida ?? 0;
        const recibidas = r._sum.cantidadRecibida ?? 0;
        return {
          semana: r.semanaOc!,
          unidadesPedidas: pedidas,
          unidadesRecibidas: recibidas,
          fillRate: pedidas > 0 ? recibidas / pedidas : 0,
        };
      });
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/filters
  // ---------------------------------------------------------------------------

  async getFilters() {
    const [semanalRows, marcaRows] = await Promise.all([
      this.prisma.dashSemanalProveedor.findMany({
        select: { proveedor: true, semana: true, mesOc: true, anioOc: true },
      }),
      this.prisma.dashMarcaConserva.findMany({
        select: { marcaNormalizada: true, conservacionNormalizada: true },
      }),
    ]);

    return {
      proveedores: [...new Set(semanalRows.map((r) => r.proveedor).filter(Boolean))].sort(),
      semanas: [...new Set(semanalRows.map((r) => r.semana).filter(Boolean))].sort(),
      meses: [...new Set(semanalRows.map((r) => r.mesOc).filter(Boolean))].sort(),
      anios: [...new Set(semanalRows.map((r) => r.anioOc).filter(Boolean))].sort(),
      marcas: [...new Set(marcaRows.map((r) => r.marcaNormalizada).filter(Boolean))].sort(),
      conservaciones: [...new Set(marcaRows.map((r) => r.conservacionNormalizada).filter(Boolean))].sort(),
    };
  }

  // ---------------------------------------------------------------------------
  // GET /dashboard/metadata
  // ---------------------------------------------------------------------------

  async getMetadata() {
    const [detalleAgg, ocAgg] = await Promise.all([
      this.prisma.dashOcDetalle.aggregate({ _max: { fechaOc: true } }),
      this.prisma.dashOcCabecera.aggregate({ _max: { fechaOc: true } }),
    ]);

    return {
      lastSyncAt: this.sync.getLastSyncAt(),
      lastFechaRecepcion: detalleAgg._max.fechaOc ?? null,
      lastFechaOc: ocAgg._max.fechaOc ?? null,
    };
  }
}
