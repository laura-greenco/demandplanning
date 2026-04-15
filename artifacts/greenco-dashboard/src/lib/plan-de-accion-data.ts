/**
 * Hardcoded example data for "Plan de acción".
 * Derived fields use diasHabiles() and the documented formulas.
 * To replace with real data: swap only the raw arrays below; all component logic stays unchanged.
 */

import { diasHabiles, parseDate } from "./dias-habiles";

// ---------------------------------------------------------------------------
// EMITIR OC — 6 articles grouped by provider
// ---------------------------------------------------------------------------

export interface EmitirOcArticulo {
  codModelo: string;
  descripcion: string;
  proveedor: string;
  proveedorKey: string;
  categoria: "A" | "B" | "C" | "D";
  diasEnQuiebre: number;
  vtaSemanal: number;
  leadTimeHabiles: number;
  stockSeguridad: number;
  cantidadSugerida: number;
}

const _emitirOcRaw: Omit<EmitirOcArticulo, "cantidadSugerida">[] = [
  {
    codModelo: "LAUR01",
    descripcion: "Tomate Triturado x 400g",
    proveedor: "LAUR SRL",
    proveedorKey: "LAUR SRL",
    categoria: "A",
    diasEnQuiebre: 5,
    vtaSemanal: 1040,
    leadTimeHabiles: 10,
    stockSeguridad: 50,
  },
  {
    codModelo: "LAUR02",
    descripcion: "Salsa de Tomate x 500g",
    proveedor: "LAUR SRL",
    proveedorKey: "LAUR SRL",
    categoria: "A",
    diasEnQuiebre: 3,
    vtaSemanal: 620,
    leadTimeHabiles: 10,
    stockSeguridad: 30,
  },
  {
    codModelo: "ALPH01",
    descripcion: "Aceite de Girasol x 900ml",
    proveedor: "Distribuidora Alpha SA",
    proveedorKey: "Distribuidora Alpha SA",
    categoria: "B",
    diasEnQuiebre: 7,
    vtaSemanal: 380,
    leadTimeHabiles: 15,
    stockSeguridad: 20,
  },
  {
    codModelo: "ALPH02",
    descripcion: "Vinagre de Vino x 750ml",
    proveedor: "Distribuidora Alpha SA",
    proveedorKey: "Distribuidora Alpha SA",
    categoria: "C",
    diasEnQuiebre: 2,
    vtaSemanal: 140,
    leadTimeHabiles: 15,
    stockSeguridad: 15,
  },
  {
    codModelo: "BETA01",
    descripcion: "Arroz Largo Fino x 1kg",
    proveedor: "Molinos Beta SRL",
    proveedorKey: "Molinos Beta SRL",
    categoria: "A",
    diasEnQuiebre: 10,
    vtaSemanal: 820,
    leadTimeHabiles: 8,
    stockSeguridad: 80,
  },
  {
    codModelo: "GAMA01",
    descripcion: "Lentejas Importadas x 500g",
    proveedor: "Importadora Gamma",
    proveedorKey: "Importadora Gamma",
    categoria: "D",
    diasEnQuiebre: 4,
    vtaSemanal: 90,
    leadTimeHabiles: 20,
    stockSeguridad: 10,
  },
];

export const EMITIR_OC_ARTICULOS: EmitirOcArticulo[] = _emitirOcRaw.map((a) => ({
  ...a,
  cantidadSugerida: Math.round((a.vtaSemanal * a.leadTimeHabiles) / 5 + a.stockSeguridad),
}));

// ---------------------------------------------------------------------------
// ACTUALIZAR LEAD TIME — 3 providers with last-8-reception histories
// Each reception has fechaOc + fechaEntrega; ltRealHabiles is derived via diasHabiles().
// ---------------------------------------------------------------------------

export type LtBadge = "ACTUALIZAR" | "MONITOREAR" | "PUNTUAL";

export interface LtRecepcion {
  fechaOc: string;
  fechaEntrega: string;
  ltComprometidoHabiles: number;
  ltRealHabiles: number;
  tardio: boolean;
}

export interface ActualizarLtProveedor {
  proveedor: string;
  categoria: "A" | "B" | "C" | "D";
  ltActualHabiles: number;
  recepciones: LtRecepcion[];
  pctTardio: number;
  avgRealLtHabiles: number;
  badge: LtBadge;
  ltSugerido: number | null;
}

interface LtRecepcionRaw {
  fechaOc: string;
  fechaEntrega: string;
  ltComprometidoHabiles: number;
}

interface LtProveedorRaw {
  proveedor: string;
  categoria: "A" | "B" | "C" | "D";
  ltActualHabiles: number;
  recepciones: LtRecepcionRaw[];
}

const _ltRaw: LtProveedorRaw[] = [
  {
    proveedor: "LAUR SRL",
    categoria: "A",
    ltActualHabiles: 10,
    recepciones: [
      { fechaOc: "2025-09-15", fechaEntrega: "2025-10-03", ltComprometidoHabiles: 10 },
      { fechaOc: "2025-10-20", fechaEntrega: "2025-11-07", ltComprometidoHabiles: 10 },
      { fechaOc: "2025-11-18", fechaEntrega: "2025-12-09", ltComprometidoHabiles: 10 },
      { fechaOc: "2025-12-22", fechaEntrega: "2026-01-14", ltComprometidoHabiles: 10 },
      { fechaOc: "2026-01-19", fechaEntrega: "2026-01-30", ltComprometidoHabiles: 10 },
      { fechaOc: "2026-02-12", fechaEntrega: "2026-03-03", ltComprometidoHabiles: 10 },
      { fechaOc: "2026-03-05", fechaEntrega: "2026-03-24", ltComprometidoHabiles: 10 },
      { fechaOc: "2026-03-27", fechaEntrega: "2026-04-14", ltComprometidoHabiles: 10 },
    ],
  },
  {
    proveedor: "Distribuidora Alpha SA",
    categoria: "B",
    ltActualHabiles: 15,
    recepciones: [
      { fechaOc: "2025-09-22", fechaEntrega: "2025-10-15", ltComprometidoHabiles: 15 },
      { fechaOc: "2025-10-27", fechaEntrega: "2025-11-14", ltComprometidoHabiles: 15 },
      { fechaOc: "2025-11-24", fechaEntrega: "2025-12-16", ltComprometidoHabiles: 15 },
      { fechaOc: "2026-01-05", fechaEntrega: "2026-01-22", ltComprometidoHabiles: 15 },
      { fechaOc: "2026-01-19", fechaEntrega: "2026-02-05", ltComprometidoHabiles: 15 },
      { fechaOc: "2026-02-17", fechaEntrega: "2026-03-10", ltComprometidoHabiles: 15 },
      { fechaOc: "2026-03-10", fechaEntrega: "2026-03-31", ltComprometidoHabiles: 15 },
      { fechaOc: "2026-03-24", fechaEntrega: "2026-04-09", ltComprometidoHabiles: 15 },
    ],
  },
  {
    proveedor: "Molinos Beta SRL",
    categoria: "A",
    ltActualHabiles: 8,
    recepciones: [
      { fechaOc: "2025-10-06", fechaEntrega: "2025-10-17", ltComprometidoHabiles: 8 },
      { fechaOc: "2025-11-10", fechaEntrega: "2025-11-21", ltComprometidoHabiles: 8 },
      { fechaOc: "2025-12-08", fechaEntrega: "2025-12-22", ltComprometidoHabiles: 8 },
      { fechaOc: "2026-01-12", fechaEntrega: "2026-01-22", ltComprometidoHabiles: 8 },
      { fechaOc: "2026-02-02", fechaEntrega: "2026-02-12", ltComprometidoHabiles: 8 },
      { fechaOc: "2026-03-02", fechaEntrega: "2026-03-12", ltComprometidoHabiles: 8 },
      { fechaOc: "2026-03-24", fechaEntrega: "2026-04-03", ltComprometidoHabiles: 8 },
      { fechaOc: "2026-04-03", fechaEntrega: "2026-04-14", ltComprometidoHabiles: 8 },
    ],
  },
];

function computeLtBadge(pct: number): LtBadge {
  if (pct >= 0.6) return "ACTUALIZAR";
  if (pct >= 0.3) return "MONITOREAR";
  return "PUNTUAL";
}

export const ACTUALIZAR_LT_PROVEEDORES: ActualizarLtProveedor[] = _ltRaw.map((p) => {
  const recepciones: LtRecepcion[] = p.recepciones.map((r) => {
    const ltRealHabiles = diasHabiles(parseDate(r.fechaOc), parseDate(r.fechaEntrega));
    return {
      fechaOc: r.fechaOc,
      fechaEntrega: r.fechaEntrega,
      ltComprometidoHabiles: r.ltComprometidoHabiles,
      ltRealHabiles,
      tardio: ltRealHabiles > r.ltComprometidoHabiles,
    };
  });

  const tardios = recepciones.filter((r) => r.tardio).length;
  const pctTardio = tardios / recepciones.length;
  const avgRealLtHabiles = recepciones.reduce((s, r) => s + r.ltRealHabiles, 0) / recepciones.length;
  const badge = computeLtBadge(pctTardio);
  const ltSugerido = badge === "ACTUALIZAR" ? Math.ceil(avgRealLtHabiles) : null;

  return { ...p, recepciones, pctTardio, avgRealLtHabiles, badge, ltSugerido };
});

// ---------------------------------------------------------------------------
// AJUSTAR STOCK DE SEGURIDAD — 4 articles
// leadTimeRealHabiles is derived from ACTUALIZAR_LT_PROVEEDORES where available.
// ---------------------------------------------------------------------------

export interface AjustarSsArticulo {
  codModelo: string;
  descripcion: string;
  proveedor: string;
  categoria: "A" | "B" | "C" | "D";
  ssActual: number;
  maxVtaSemanalUlt4: number;
  leadTimeRealHabiles: number;
  ssSugerido: number;
}

function getLtRealForProveedor(proveedor: string): number {
  const p = ACTUALIZAR_LT_PROVEEDORES.find((x) => x.proveedor === proveedor);
  return p ? p.avgRealLtHabiles : 10;
}

const _ssRaw: Omit<AjustarSsArticulo, "ssSugerido" | "leadTimeRealHabiles">[] = [
  {
    codModelo: "LAUR01",
    descripcion: "Tomate Triturado x 400g",
    proveedor: "LAUR SRL",
    categoria: "A",
    ssActual: 50,
    maxVtaSemanalUlt4: 1040,
  },
  {
    codModelo: "LAUR02",
    descripcion: "Salsa de Tomate x 500g",
    proveedor: "LAUR SRL",
    categoria: "A",
    ssActual: 30,
    maxVtaSemanalUlt4: 650,
  },
  {
    codModelo: "BETA01",
    descripcion: "Arroz Largo Fino x 1kg",
    proveedor: "Molinos Beta SRL",
    categoria: "A",
    ssActual: 80,
    maxVtaSemanalUlt4: 880,
  },
  {
    codModelo: "ALPH01",
    descripcion: "Aceite de Girasol x 900ml",
    proveedor: "Distribuidora Alpha SA",
    categoria: "B",
    ssActual: 20,
    maxVtaSemanalUlt4: 420,
  },
];

export const AJUSTAR_SS_ARTICULOS: AjustarSsArticulo[] = _ssRaw.map((a) => {
  const leadTimeRealHabiles = getLtRealForProveedor(a.proveedor);
  return {
    ...a,
    leadTimeRealHabiles,
    ssSugerido: Math.round((a.maxVtaSemanalUlt4 * leadTimeRealHabiles) / 5),
  };
});
