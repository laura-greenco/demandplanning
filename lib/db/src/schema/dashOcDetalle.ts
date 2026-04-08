import { pgTable, serial, text, integer, doublePrecision } from "drizzle-orm/pg-core";

export const dashOcDetalleTable = pgTable("dash_oc_detalle", {
  id: serial("id").primaryKey(),
  fechaOc: text("fecha_oc"),
  semanaOc: text("semana_oc"),
  mesOc: text("mes_oc"),
  anioOc: text("anio_oc"),
  proveedor: text("proveedor"),
  marcaNormalizada: text("marca_normalizada"),
  conservacionNormalizada: text("conservacion_normalizada"),
  oc: text("oc"),
  codModelo: text("cod_modelo"),
  codModeloBase: text("cod_modelo_base"),
  descripcion: text("descripcion"),
  cantidadPedida: integer("cantidad_pedida").default(0),
  precioUnitario: doublePrecision("precio_unitario").default(0),
  montoPedido: doublePrecision("monto_pedido").default(0),
});
