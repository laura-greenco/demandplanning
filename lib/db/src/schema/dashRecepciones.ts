import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";

export const dashRecepcionesTable = pgTable("dash_recepciones", {
  id:                  serial("id").primaryKey(),
  proveedor:           text("proveedor"),
  oc:                  text("oc"),
  fechaOc:             text("fecha_oc"),
  fechaRecepcion:      text("fecha_recepcion"),
  ltPactadoCorridos:   integer("lt_pactado_corridos"),
});
