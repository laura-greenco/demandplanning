import { pgTable, serial, text, doublePrecision, integer } from "drizzle-orm/pg-core";

export const dashOcPendientesVencidasTable = pgTable("dash_oc_pendientes_vencidas", {
  id: serial("id").primaryKey(),
  oc: text("oc"),
  proveedor: text("proveedor"),
  marca: text("marca"),
  fechaOc: text("fecha_oc"),
  fechaEntrega: text("fecha_entrega"),
  diasVencida: integer("dias_vencida").default(0),
  cantidadPedidaTotal: doublePrecision("cantidad_pedida_total").default(0),
  cantidadRecibidaTotal: doublePrecision("cantidad_recibida_total").default(0),
  pendienteUnidades: doublePrecision("pendiente_unidades").default(0),
  estadoPendiente: text("estado_pendiente"),
  flagVencida: text("flag_vencida"),
  montoTotalCabecera: doublePrecision("monto_total_cabecera").default(0),
});
