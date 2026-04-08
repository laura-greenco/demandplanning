import { pgTable, serial, text, doublePrecision, integer } from "drizzle-orm/pg-core";

export const dashOcCabeceraTable = pgTable("dash_oc_cabecera", {
  id: serial("id").primaryKey(),
  oc: text("oc"),
  ocRaw: text("oc_raw"),
  fechaOc: text("fecha_oc"),
  semanaOc: text("semana_oc"),
  mesOc: text("mes_oc"),
  anioOc: text("anio_oc"),
  proveedor: text("proveedor"),
  totalCabecera: doublePrecision("total_cabecera").default(0),
  lineasMatcheadas: integer("lineas_matcheadas").default(0),
  estadoMatch: text("estado_match"),
});
