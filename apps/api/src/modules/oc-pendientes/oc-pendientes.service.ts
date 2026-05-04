import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type Row = {
  oc: string | null;
  proveedor: string | null;
  marca: string | null;
  fechaOc: string | null;
  fechaEntrega: string | null;
  diasVencida: number | null;
  cantidadPedidaTotal: number | null;
  cantidadRecibidaTotal: number | null;
  pendienteUnidades: number | null;
  estadoPendiente: string | null;
  flagVencida: string | null;
  montoTotalCabecera: number | null;
};

// fechaEntrega is stored as DD/MM/YYYY — convert to YYYY-MM-DD for comparison
function parseDMY(s: string): string {
  const [d, m, y] = s.split('/');
  if (!d || !m || !y) return s;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function buildWhere(q: Record<string, string>) {
  const { proveedor, marca, estado_pendiente } = q;
  const where: Record<string, unknown> = {};
  // Date filtering is done in JS after loading (stored format is DD/MM/YYYY)
  if (proveedor) where.proveedor = proveedor;
  if (marca) where.marca = marca;
  if (estado_pendiente) where.estadoPendiente = estado_pendiente;
  return where;
}

function applyDateFilter(rows: Row[], q: Record<string, string>): Row[] {
  const { fecha_entrega_from, fecha_entrega_to } = q;
  if (!fecha_entrega_from && !fecha_entrega_to) return rows;
  return rows.filter((r) => {
    if (!r.fechaEntrega) return false;
    const iso = parseDMY(r.fechaEntrega);
    if (fecha_entrega_from && iso < fecha_entrega_from) return false;
    if (fecha_entrega_to && iso > fecha_entrega_to) return false;
    return true;
  });
}

@Injectable()
export class OcPendientesService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(query: Record<string, string>) {
    const where = buildWhere(query);
    const rows = applyDateFilter(
      (await this.prisma.dashOcPendientesVencidas.findMany({ where })) as Row[],
      query,
    );

    if (rows.length === 0) {
      return {
        hasData: false,
        ocsVencidas: 0,
        ocsSinEntrega: 0,
        ocsEntregaParcial: 0,
        unidadesPendientes: 0,
        montoPendiente: 0,
      };
    }

    const ocsVencidas = new Set(rows.map((r) => r.oc).filter(Boolean)).size;
    const ocsSinEntrega = rows.filter((r) => r.estadoPendiente === 'SIN_ENTREGA').length;
    const ocsEntregaParcial = rows.filter((r) => r.estadoPendiente === 'ENTREGA_PARCIAL').length;
    const unidadesPendientes = rows.reduce((s, r) => s + (r.pendienteUnidades ?? 0), 0);
    const montoPendiente = rows.reduce((s, r) => s + (r.montoTotalCabecera ?? 0), 0);

    return { hasData: true, ocsVencidas, ocsSinEntrega, ocsEntregaParcial, unidadesPendientes, montoPendiente };
  }

  async getTable(query: Record<string, string>) {
    const where = buildWhere(query);
    const rows = applyDateFilter(
      (await this.prisma.dashOcPendientesVencidas.findMany({ where })) as Row[],
      query,
    );

    return rows
      .sort((a, b) => {
        // SIN_ENTREGA first
        if (a.estadoPendiente !== b.estadoPendiente) {
          return a.estadoPendiente === 'SIN_ENTREGA' ? -1 : 1;
        }
        // then by diasVencida descending
        return (b.diasVencida ?? 0) - (a.diasVencida ?? 0);
      })
      .map((r) => ({
        oc: r.oc ?? '',
        proveedor: r.proveedor ?? '',
        marca: r.marca ?? '',
        fechaOc: r.fechaOc ?? '',
        fechaEntrega: r.fechaEntrega ?? '',
        diasVencida: r.diasVencida ?? 0,
        cantidadPedidaTotal: r.cantidadPedidaTotal ?? 0,
        cantidadRecibidaTotal: r.cantidadRecibidaTotal ?? 0,
        pendienteUnidades: r.pendienteUnidades ?? 0,
        estadoPendiente: r.estadoPendiente ?? '',
        montoTotalCabecera: r.montoTotalCabecera ?? 0,
      }));
  }

  async getFilters() {
    const rows = (await this.prisma.dashOcPendientesVencidas.findMany({
      select: { proveedor: true, marca: true, estadoPendiente: true, fechaEntrega: true },
    })) as Pick<Row, 'proveedor' | 'marca' | 'estadoPendiente' | 'fechaEntrega'>[];

    return {
      proveedores: [...new Set(rows.map((r) => r.proveedor).filter(Boolean))].sort() as string[],
      marcas: [...new Set(rows.map((r) => r.marca).filter(Boolean))].sort() as string[],
      estados: [...new Set(rows.map((r) => r.estadoPendiente).filter(Boolean))].sort() as string[],
      fechas: [...new Set(rows.map((r) => r.fechaEntrega).filter(Boolean))].sort() as string[],
    };
  }
}
