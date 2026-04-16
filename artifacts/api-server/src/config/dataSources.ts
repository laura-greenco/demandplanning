export const DATA_SOURCES = {
  semanalProveedor:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSrisseTukDexFLg-wYyhgjJU13BOmiU5eQEpi1ZCIQs1rPNp35HUECSTgxcSTBVlsbmXC7wN6BNvc5/pub?gid=1144322720&single=true&output=csv",
  marcaConserva:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSrisseTukDexFLg-wYyhgjJU13BOmiU5eQEpi1ZCIQs1rPNp35HUECSTgxcSTBVlsbmXC7wN6BNvc5/pub?gid=982792890&single=true&output=csv",
  sku:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSrisseTukDexFLg-wYyhgjJU13BOmiU5eQEpi1ZCIQs1rPNp35HUECSTgxcSTBVlsbmXC7wN6BNvc5/pub?gid=862488656&single=true&output=csv",
  // Consolidated OC tracking sheet (single source from Apps Script)
  ocSeguimiento: process.env.OC_SEGUIMIENTO_CSV_URL ?? "",
  // Legacy two-source URLs (kept for backward compat, ignored if ocSeguimiento is set)
  ocCabecera:    process.env.OC_CABECERA_CSV_URL    ?? "",
  ocRecepciones: process.env.OC_RECEPCIONES_CSV_URL ?? "",
  // Overdue pending OCs — pre-modeled by Apps Script
  ocPendientesVencidas: process.env.OC_PENDIENTES_VENCIDAS_CSV_URL ?? "",
  // Quiebres / Plan de acción — pre-modeled by Apps Script
  factPlanAccion: process.env.FACT_PLAN_ACCION_CSV_URL ?? "",
  // Catálogo activo — proveedor + total artículos activos
  factCatalogo: process.env.FACT_CATALOGO_CSV_URL ?? "",
} as const;
