import { pgTable, serial, text, doublePrecision, integer } from "drizzle-orm/pg-core";

export const factPlanAccionTable = pgTable("fact_plan_accion", {
  id: serial("id").primaryKey(),
  proveedor: text("proveedor"),
  codModelo: text("cod_modelo"),
  descripcion: text("descripcion"),
  categoria: text("categoria"),
  ventaSemanal: doublePrecision("venta_semanal").default(0),
  leadTimeDias: integer("lead_time_dias").default(0),
  stockSeguridad: doublePrecision("stock_seguridad").default(0),
  stockMaximo: doublePrecision("stock_maximo").default(0),
  cantidadPendienteOc: doublePrecision("cantidad_pendiente_oc").default(0),
  cantidadAPedir: doublePrecision("cantidad_a_pedir").default(0),
  accionSugerida: text("accion_sugerida"),
  diasDemora: integer("dias_demora"),
});
