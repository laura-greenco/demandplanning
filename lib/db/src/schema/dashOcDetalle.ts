import { pgTable, serial, text, integer, doublePrecision } from "drizzle-orm/pg-core";

export const dashOcDetalleTable = pgTable("dash_oc_detalle", {
  id: serial("id").primaryKey(),
  fechaOc: text("fecha_oc"),
  semanaOc: text("semana_oc"),
  mesOc: text("mes_oc"),
  anioOc: text("anio_oc"),
  oc: text("oc"),
  ocRaw: text("oc_raw"),
  proveedor: text("proveedor"),
  marcaNormalizada: text("marca_normalizada"),
  conservacionNormalizada: text("conservacion_normalizada"),
  descripcion: text("descripcion"),
  codModelo: text("cod_modelo"),
  codModeloBase: text("cod_modelo_base"),
  cantidadPedida: integer("cantidad_pedida").default(0),
  cantidadRecibida: integer("cantidad_recibida"),
  precioUnitario: doublePrecision("precio_unitario").default(0),
  montoEstimadoDetalle: doublePrecision("monto_pedido").default(0),
  montoOcCabecera: doublePrecision("monto_oc_cabecera"),
  estadoMatch: text("estado_match"),
});
