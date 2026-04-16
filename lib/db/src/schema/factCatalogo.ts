import { pgTable, serial, text, integer } from "drizzle-orm/pg-core";

export const factCatalogoTable = pgTable("fact_catalogo", {
  id: serial("id").primaryKey(),
  proveedor: text("proveedor"),
  categoria: text("categoria"),
  articulosActivos: integer("articulos_activos").default(0),
});
