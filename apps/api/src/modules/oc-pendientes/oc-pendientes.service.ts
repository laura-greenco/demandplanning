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

function buildWhere(q: Record<string, string>) {
  const { proveedor, marca, estado_pendiente, fecha_entrega_from, fecha_entrega_to } = q;
  const where: Record<string, unknown> = {};
  if (fecha_entrega_from || fecha_entrega_to) {
    where.fechaEntrega = {
      ...(fecha_entrega_from ? { gte: fecha_entrega_from } : {}),
      ...(fecha_entrega_to ? { lte: fecha_entrega_to } : {}),
    };
  }
  if (proveedor) where.proveedor = proveedor;
  if (marca) where.marca = marca;
  if (estado_pendiente) where.estadoPendiente = estado_pendiente;
  return where;
}

@Injectable()
export class OcPendientesService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(query: Record<string, string>) {
    const where = buildWhere(query);
    const rows = (await this.prisma.dashOcPendientesVencidas.findMany({ where })) as Row[];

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
    const rows = (await this.prisma.dashOcPendientesVencidas.findMany({ where })) as Row[];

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
