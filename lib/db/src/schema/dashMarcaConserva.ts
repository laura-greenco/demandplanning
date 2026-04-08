import { pgTable, serial, text, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dashMarcaConservaTable = pgTable("dash_marca_conserva", {
  id: serial("id").primaryKey(),
  proveedor: text("proveedor").notNull(),
  marca: text("marca").notNull(),
  marcaNormalizada: text("marca_normalizada").notNull().default(""),
  conservacion: text("conservacion").notNull(),
  conservacionNormalizada: text("conservacion_normalizada").notNull().default(""),
  unidadesPedidas: integer("unidades_pedidas").notNull().default(0),
  unidadesRecibidas: integer("unidades_recibidas").notNull().default(0),
  fillRate: real("fill_rate").notNull().default(0),
});

export const insertDashMarcaConservaSchema = createInsertSchema(dashMarcaConservaTable).omit({ id: true });
export type InsertDashMarcaConserva = z.infer<typeof insertDashMarcaConservaSchema>;
export type DashMarcaConserva = typeof dashMarcaConservaTable.$inferSelect;
