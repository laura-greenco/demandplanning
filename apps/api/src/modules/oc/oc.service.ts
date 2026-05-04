import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type Row = {
  fechaOc: string | null;
  semanaOc: string | null;
  mesOc: string | null;
  anioOc: string | null;
  oc: string | null;
  proveedor: string | null;
  marcaNormalizada: string | null;
  codModelo: string | null;
  cantidadPedida: number | null;
  montoEstimadoDetalle: number | null;
};

function buildWhere(q: Record<string, string>) {
  const { date_from, date_to, proveedor, marca, cod_modelo } = q;
  const where: Record<string, unknown> = {};
  if (date_from || date_to) {
    where.fechaOc = {
      ...(date_from ? { gte: date_from } : {}),
      ...(date_to ? { lte: date_to } : {}),
    };
  }
  if (proveedor) where.proveedor = proveedor;
  if (marca) where.marcaNormalizada = marca;
  if (cod_modelo) where.codModelo = cod_modelo;
  return where;
}

function compPeriod(from: string, to: string, mode: string): { from: string; to: string } | null {
  if (!mode || mode === 'none' || !from || !to) return null;
  const f = new Date(from);
  const t = new Date(to);
  if (mode === 'same_period_last_year') {
    const nf = new Date(f); nf.setFullYear(nf.getFullYear() - 1);
    const nt = new Date(t); nt.setFullYear(nt.getFullYear() - 1);
    return { from: nf.toISOString().slice(0, 10), to: nt.toISOString().slice(0, 10) };
  }
  if (mode === 'previous_period') {
    const dur = t.getTime() - f.getTime();
    const nt = new Date(f.getTime() - 86_400_000);
    const nf = new Date(nt.getTime() - dur);
    return { from: nf.toISOString().slice(0, 10), to: nt.toISOString().slice(0, 10) };
  }
  return null;
}

function agg(rows: Row[]) {
  return {
    unidadesPedidas: rows.reduce((s, r) => s + (r.cantidadPedida ?? 0), 0),
    montoPedido: rows.reduce((s, r) => s + (r.montoEstimadoDetalle ?? 0), 0),
    proveedoresConOc: new Set(rows.map((r) => r.proveedor).filter(Boolean)).size,
    ocsEmitidas: new Set(rows.map((r) => r.oc).filter(Boolean)).size,
    codigosModeloPedidos: new Set(rows.map((r) => r.codModelo).filter(Boolean)).size,
  };
}

@Injectable()
export class OcService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(query: Record<string, string>) {
    const where = buildWhere(query);
    const rows = (await this.prisma.dashOcDetalle.findMany({ where })) as Row[];
    const hasData = rows.length > 0;
    if (!hasData) {
      return {
        hasData: false,
        unidadesPedidas: 0, montoPedido: 0,
        proveedoresConOc: 0, ocsEmitidas: 0, codigosModeloPedidos: 0,
        periodoFrom: query.date_from ?? '', periodoTo: query.date_to ?? '',
        comparisonMode: query.comparison_mode ?? 'none',
      };
    }

    const main = agg(rows);
    const cp = compPeriod(query.date_from ?? '', query.date_to ?? '', query.comparison_mode ?? '');
    let compData: ReturnType<typeof agg> | null = null;
    if (cp) {
      const compWhere = { ...buildWhere(query), fechaOc: { gte: cp.from, lte: cp.to } };
      const compRows = (await this.prisma.dashOcDetalle.findMany({ where: compWhere })) as Row[];
      compData = compRows.length > 0 ? agg(compRows) : null;
    }

    const deltaUnidades = compData ? main.unidadesPedidas - compData.unidadesPedidas : null;
    const deltaMonto = compData ? main.montoPedido - compData.montoPedido : null;

    return {
      hasData: true,
      ...main,
      unidadesPedidasComp: compData?.unidadesPedidas ?? null,
      montoPedidoComp: compData?.montoPedido ?? null,
      deltaUnidades,
      deltaMonto,
      deltaUnidadesPct: compData && compData.unidadesPedidas > 0
        ? deltaUnidades! / compData.unidadesPedidas : null,
      deltaMontoPct: compData && compData.montoPedido > 0
        ? deltaMonto! / compData.montoPedido : null,
      periodoFrom: query.date_from ?? '',
      periodoTo: query.date_to ?? '',
      comparisonMode: query.comparison_mode ?? 'none',
    };
  }

  async getTrend(query: Record<string, string>) {
    const { granularity = 'week', comparison_mode = 'none', date_from = '', date_to = '' } = query;
    const where = buildWhere(query);
    const rows = (await this.prisma.dashOcDetalle.findMany({ where })) as Row[];

    const keyFn = (r: Row): string => {
      if (granularity === 'day') return r.fechaOc ?? '';
      if (granularity === 'month') return r.mesOc ?? '';
      if (granularity === 'year') return r.anioOc ?? '';
      return r.semanaOc ?? '';
    };

    const map = new Map<string, { unidadesPedidas: number; montoPedido: number }>();
    for (const r of rows) {
      const k = keyFn(r);
      if (!k) continue;
      const existing = map.get(k) ?? { unidadesPedidas: 0, montoPedido: 0 };
      existing.unidadesPedidas += r.cantidadPedida ?? 0;
      existing.montoPedido += r.montoEstimadoDetalle ?? 0;
      map.set(k, existing);
    }

    const cp = compPeriod(date_from, date_to, comparison_mode);
    const compMap = new Map<string, { unidadesPedidas: number; montoPedido: number }>();
    if (cp) {
      const compWhere = { ...buildWhere(query), fechaOc: { gte: cp.from, lte: cp.to } };
      const compRows = (await this.prisma.dashOcDetalle.findMany({ where: compWhere })) as Row[];
      for (const r of compRows) {
        const k = keyFn(r);
        if (!k) continue;
        const existing = compMap.get(k) ?? { unidadesPedidas: 0, montoPedido: 0 };
        existing.unidadesPedidas += r.cantidadPedida ?? 0;
        existing.montoPedido += r.montoEstimadoDetalle ?? 0;
        compMap.set(k, existing);
      }
    }

    const allKeys = [...new Set([...map.keys(), ...compMap.keys()])].sort();
    return allKeys.map((k) => {
      const m = map.get(k);
      const c = compMap.get(k);
      return {
        periodo: k,
        unidadesPedidas: m?.unidadesPedidas ?? 0,
        montoPedido: m?.montoPedido ?? 0,
        ...(cp ? {
          unidadesPedidasComp: c?.unidadesPedidas ?? null,
          montoPedidoComp: c?.montoPedido ?? null,
        } : {}),
      };
    });
  }

  async getTable(query: Record<string, string>) {
    const { group_by = 'proveedor', comparison_mode = 'none', date_from = '', date_to = '' } = query;
    const where = buildWhere(query);
    const rows = (await this.prisma.dashOcDetalle.findMany({ where })) as Row[];

    const dimFn = (r: Row): string => {
      if (group_by === 'marca') return r.marcaNormalizada ?? '';
      if (group_by === 'oc') return r.oc ?? '';
      if (group_by === 'cod_modelo') return r.codModelo ?? '';
      return r.proveedor ?? '';
    };

    const map = new Map<string, { unidadesPedidas: number; montoPedido: number }>();
    for (const r of rows) {
      const k = dimFn(r);
      if (!k) continue;
      const existing = map.get(k) ?? { unidadesPedidas: 0, montoPedido: 0 };
      existing.unidadesPedidas += r.cantidadPedida ?? 0;
      existing.montoPedido += r.montoEstimadoDetalle ?? 0;
      map.set(k, existing);
    }

    const cp = compPeriod(date_from, date_to, comparison_mode);
    const compMap = new Map<string, { unidadesPedidas: number; montoPedido: number }>();
    if (cp) {
      const compWhere = { ...buildWhere(query), fechaOc: { gte: cp.from, lte: cp.to } };
      const compRows = (await this.prisma.dashOcDetalle.findMany({ where: compWhere })) as Row[];
      for (const r of compRows) {
        const k = dimFn(r);
        if (!k) continue;
        const existing = compMap.get(k) ?? { unidadesPedidas: 0, montoPedido: 0 };
        existing.unidadesPedidas += r.cantidadPedida ?? 0;
        existing.montoPedido += r.montoEstimadoDetalle ?? 0;
        compMap.set(k, existing);
      }
    }

    const totalMonto = [...map.values()].reduce((s, v) => s + v.montoPedido, 0);
    return [...map.entries()]
      .map(([dimension, m]) => {
        const c = compMap.get(dimension);
        const deltaUnidades = c != null ? m.unidadesPedidas - c.unidadesPedidas : null;
        const deltaMonto = c != null ? m.montoPedido - c.montoPedido : null;
        return {
          dimension,
          unidadesPedidas: m.unidadesPedidas,
          montoPedido: m.montoPedido,
          unidadesPedidasComp: c?.unidadesPedidas ?? null,
          montoPedidoComp: c?.montoPedido ?? null,
          deltaUnidades,
          deltaMonto,
          deltaUnidadesPct: c && c.unidadesPedidas > 0 ? deltaUnidades! / c.unidadesPedidas : null,
          deltaMontoPct: c && c.montoPedido > 0 ? deltaMonto! / c.montoPedido : null,
          participacion: totalMonto > 0 ? m.montoPedido / totalMonto : 0,
        };
      })
      .sort((a, b) => b.montoPedido - a.montoPedido);
  }

  async getFilters() {
    const rows = await this.prisma.dashOcDetalle.findMany({
      select: {
        proveedor: true,
        marcaNormalizada: true,
        oc: true,
        fechaOc: true,
      },
    });
    return {
      proveedores: [...new Set(rows.map((r) => r.proveedor).filter(Boolean))].sort() as string[],
      marcas: [...new Set(rows.map((r) => r.marcaNormalizada).filter(Boolean))].sort() as string[],
      ocs: [...new Set(rows.map((r) => r.oc).filter(Boolean))].sort() as string[],
      fechas: [...new Set(rows.map((r) => r.fechaOc).filter(Boolean))].sort() as string[],
    };
  }

  async getMatchReport() {
    const cabeceras = await this.prisma.dashOcCabecera.findMany();
    return { cabeceras };
  }
}
