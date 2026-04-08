import { pgTable, serial, text, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dashSemanalProveedorTable = pgTable("dash_semanal_proveedor", {
  id: serial("id").primaryKey(),
  semana: text("semana").notNull(),
  mesOc: text("mes_oc").notNull().default(""),
  anioOc: text("anio_oc").notNull().default(""),
  proveedor: text("proveedor").notNull(),
  unidadesPedidas: integer("unidades_pedidas").notNull().default(0),
  unidadesRecibidas: integer("unidades_recibidas").notNull().default(0),
  unidadesRechazadas: integer("unidades_rechazadas").notNull().default(0),
  fillRate: real("fill_rate").notNull().default(0),
});

export const insertDashSemanalProveedorSchema = createInsertSchema(dashSemanalProveedorTable).omit({ id: true });
export type InsertDashSemanalProveedor = z.infer<typeof insertDashSemanalProveedorSchema>;
export type DashSemanalProveedor = typeof dashSemanalProveedorTable.$inferSelect;
