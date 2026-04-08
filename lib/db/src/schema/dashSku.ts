import { pgTable, serial, text, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dashSkuTable = pgTable("dash_sku", {
  id: serial("id").primaryKey(),
  proveedor: text("proveedor").notNull(),
  sku: text("sku").notNull(),
  descripcion: text("descripcion").notNull().default(""),
  marca: text("marca").notNull().default(""),
  marcaNormalizada: text("marca_normalizada").notNull().default(""),
  conservacion: text("conservacion").notNull().default(""),
  conservacionNormalizada: text("conservacion_normalizada").notNull().default(""),
  unidadesPedidas: integer("unidades_pedidas").notNull().default(0),
  unidadesRecibidas: integer("unidades_recibidas").notNull().default(0),
  fillRate: real("fill_rate").notNull().default(0),
});

export const insertDashSkuSchema = createInsertSchema(dashSkuTable).omit({ id: true });
export type InsertDashSku = z.infer<typeof insertDashSkuSchema>;
export type DashSku = typeof dashSkuTable.$inferSelect;
