import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type PlanRow = {
  proveedor: string | null;
  codModelo: string | null;
  descripcion: string | null;
  categoria: string | null;
  ventaSemanal: number | null;
  leadTimeDias: number | null;
  stockSeguridad: number | null;
  stockMaximo: number | null;
  cantidadPendienteOc: number | null;
  cantidadAPedir: number | null;
  accionSugerida: string | null;
  diasDemora: number | null;
};

type CatKey = 'A_monto' | 'B_monto' | 'C_monto' | 'D_monto';

function normalizeCat(cat: string): CatKey {
  if (cat.startsWith('A')) return 'A_monto';
  if (cat.startsWith('B')) return 'B_monto';
  if (cat.startsWith('C')) return 'C_monto';
  return 'D_monto';
}

function buildWhere(q: Record<string, string>) {
  const { proveedor, categoria } = q;
  const where: Record<string, unknown> = {};
  if (proveedor) where.proveedor = proveedor;
  if (categoria) where.categoria = categoria;
  return where;
}

@Injectable()
export class QuiebresService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(query: Record<string, string>) {
    const where = buildWhere(query);
    const rows = (await this.prisma.factPlanAccion.findMany({ where })) as PlanRow[];

    if (rows.length === 0) {
      return {
        hasData: false,
        totalArticulos: 0, totalUnidades: 0, proveedoresAfectados: 0,
        emitirOc: 0, reclamarEntrega: 0, actualizarLt: 0, ajustarSs: 0,
        articuloMasUrgenteCod: null, articuloMasUrgenteDesc: null,
        articulosActivos: null, pctQuiebres: null,
        catActivos: null,
      };
    }

    const emitirOc        = rows.filter((r) => r.accionSugerida === 'EMITIR_OC').length;
    const reclamarEntrega = rows.filter((r) => r.accionSugerida === 'RECLAMAR_ENTREGA').length;
    const actualizarLt    = rows.filter((r) => r.accionSugerida === 'ACTUALIZAR_LT').length;
    const ajustarSs       = rows.filter((r) => r.accionSugerida === 'AJUSTAR_SS').length;
    const totalUnidades   = rows.reduce((s, r) => s + (r.cantidadAPedir ?? 0), 0);
    const proveedoresAfectados = new Set(rows.map((r) => r.proveedor).filter(Boolean)).size;

    // Most urgent: highest cantidadAPedir
    const urgente = rows.reduce<PlanRow | null>(
      (best, r) => (r.cantidadAPedir ?? 0) > (best?.cantidadAPedir ?? 0) ? r : best, null,
    );

    // Active articles from catalog
    const catalogo = await this.prisma.factCatalogo.findMany();
    const articulosActivos = catalogo.reduce((s, r) => s + (r.articulosActivos ?? 0), 0) || null;

    const catActivos: Record<CatKey, number> = { A_monto: 0, B_monto: 0, C_monto: 0, D_monto: 0 };
    for (const c of catalogo) {
      if (!c.categoria) continue;
      catActivos[normalizeCat(c.categoria)] += c.articulosActivos ?? 0;
    }

    const pctQuiebres = articulosActivos && articulosActivos > 0
      ? (rows.length / articulosActivos) * 100
      : null;

    return {
      hasData: true,
      totalArticulos: rows.length,
      totalUnidades,
      proveedoresAfectados,
      emitirOc, reclamarEntrega, actualizarLt, ajustarSs,
      articuloMasUrgenteCod: urgente?.codModelo ?? null,
      articuloMasUrgenteDesc: urgente?.descripcion ?? null,
      articulosActivos,
      pctQuiebres,
      catActivos,
    };
  }

  async getTable(query: Record<string, string>) {
    const where = buildWhere(query);
    const rows = (await this.prisma.factPlanAccion.findMany({ where })) as PlanRow[];

    // Active articles per proveedor for drill-through
    const catalogo = await this.prisma.factCatalogo.findMany();
    const activosPorProveedor = new Map<string, number>();
    for (const c of catalogo) {
      if (!c.proveedor) continue;
      activosPorProveedor.set(c.proveedor, (activosPorProveedor.get(c.proveedor) ?? 0) + (c.articulosActivos ?? 0));
    }

    return rows
      .sort((a, b) => {
        // EMITIR_OC first, then by cantidadAPedir desc
        if (a.accionSugerida !== b.accionSugerida) {
          if (a.accionSugerida === 'EMITIR_OC') return -1;
          if (b.accionSugerida === 'EMITIR_OC') return 1;
          if (a.accionSugerida === 'RECLAMAR_ENTREGA') return -1;
          if (b.accionSugerida === 'RECLAMAR_ENTREGA') return 1;
        }
        return (b.cantidadAPedir ?? 0) - (a.cantidadAPedir ?? 0);
      })
      .map((r) => ({
        proveedor: r.proveedor ?? '',
        codModelo: r.codModelo ?? '',
        descripcion: r.descripcion ?? '',
        categoria: r.categoria ?? '',
        ventaSemanal: r.ventaSemanal ?? 0,
        leadTimeDias: r.leadTimeDias ?? 0,
        stockSeguridad: r.stockSeguridad ?? 0,
        stockMaximo: r.stockMaximo ?? 0,
        cantidadPendienteOc: r.cantidadPendienteOc ?? 0,
        cantidadAPedir: r.cantidadAPedir ?? 0,
        accionSugerida: r.accionSugerida ?? '',
        articulosActivosProveedor: activosPorProveedor.get(r.proveedor ?? '') ?? null,
      }));
  }

  async getFilters() {
    const rows = await this.prisma.factPlanAccion.findMany({
      select: { proveedor: true, categoria: true },
    });
    return {
      proveedores: [...new Set(rows.map((r) => r.proveedor).filter(Boolean))].sort() as string[],
      categorias: [...new Set(rows.map((r) => r.categoria).filter(Boolean))].sort() as string[],
    };
  }
}
