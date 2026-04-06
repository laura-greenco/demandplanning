import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  dashSemanalProveedorTable,
  dashMarcaConservaTable,
  dashSkuTable,
} from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetWeeklyDataQueryParams,
  GetWeeklyDataResponse,
  GetMarcaConservaDataQueryParams,
  GetMarcaConservaDataResponse,
  GetSkuDataQueryParams,
  GetSkuDataResponse,
  GetFilterOptionsResponse,
} from "@workspace/api-zod";
import { and, eq, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const allRows = await db.select().from(dashSemanalProveedorTable);

  if (allRows.length === 0) {
    res.json(
      GetDashboardSummaryResponse.parse({
        fillRateTotal: 0,
        fillRatePrevio: 0,
        unidadesPedidas: 0,
        unidadesRecibidas: 0,
        unidadesRechazadas: 0,
        proveedoresActivos: 0,
        proveedoresCriticos: 0,
        ultimaSemana: "",
      })
    );
    return;
  }

  const semanas = [...new Set(allRows.map((r) => r.semana))].sort();
  const ultimaSemana = semanas[semanas.length - 1];
  const semanaAnterior = semanas.length > 1 ? semanas[semanas.length - 2] : null;

  const currentRows = allRows.filter((r) => r.semana === ultimaSemana);
  const prevRows = semanaAnterior
    ? allRows.filter((r) => r.semana === semanaAnterior)
    : [];

  const totalPedidas = currentRows.reduce((s, r) => s + r.unidadesPedidas, 0);
  const totalRecibidas = currentRows.reduce((s, r) => s + r.unidadesRecibidas, 0);
  const totalRechazadas = currentRows.reduce((s, r) => s + r.unidadesRechazadas, 0);
  const fillRateTotal = totalPedidas > 0 ? totalRecibidas / totalPedidas : 0;

  const prevPedidas = prevRows.reduce((s, r) => s + r.unidadesPedidas, 0);
  const prevRecibidas = prevRows.reduce((s, r) => s + r.unidadesRecibidas, 0);
  const fillRatePrevio = prevPedidas > 0 ? prevRecibidas / prevPedidas : fillRateTotal;

  const proveedores = new Set(currentRows.map((r) => r.proveedor));
  const proveedoresCriticos = currentRows.filter((r) => {
    const provRows = currentRows.filter((x) => x.proveedor === r.proveedor);
    const ped = provRows.reduce((s, x) => s + x.unidadesPedidas, 0);
    const rec = provRows.reduce((s, x) => s + x.unidadesRecibidas, 0);
    return ped > 0 && rec / ped < 0.75;
  });
  const uniqueCriticos = new Set(proveedoresCriticos.map((r) => r.proveedor));

  res.json(
    GetDashboardSummaryResponse.parse({
      fillRateTotal,
      fillRatePrevio,
      unidadesPedidas: totalPedidas,
      unidadesRecibidas: totalRecibidas,
      unidadesRechazadas: totalRechazadas,
      proveedoresActivos: proveedores.size,
      proveedoresCriticos: uniqueCriticos.size,
      ultimaSemana,
    })
  );
});

router.get("/dashboard/weekly", async (req, res): Promise<void> => {
  const parsed = GetWeeklyDataQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { proveedor, semana } = parsed.data;

  const conditions = [];
  if (proveedor) conditions.push(eq(dashSemanalProveedorTable.proveedor, proveedor));
  if (semana) conditions.push(eq(dashSemanalProveedorTable.semana, semana));

  const rows =
    conditions.length > 0
      ? await db
          .select()
          .from(dashSemanalProveedorTable)
          .where(and(...conditions))
          .orderBy(dashSemanalProveedorTable.semana)
      : await db
          .select()
          .from(dashSemanalProveedorTable)
          .orderBy(dashSemanalProveedorTable.semana);

  res.json(
    GetWeeklyDataResponse.parse(
      rows.map((r) => ({
        semana: r.semana,
        proveedor: r.proveedor,
        unidadesPedidas: r.unidadesPedidas,
        unidadesRecibidas: r.unidadesRecibidas,
        unidadesRechazadas: r.unidadesRechazadas,
        fillRate: r.fillRate,
      }))
    )
  );
});

router.get("/dashboard/marca-conserva", async (req, res): Promise<void> => {
  const parsed = GetMarcaConservaDataQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { proveedor, marca, conservacion } = parsed.data;

  const conditions = [];
  if (proveedor) conditions.push(eq(dashMarcaConservaTable.proveedor, proveedor));
  if (marca) conditions.push(eq(dashMarcaConservaTable.marca, marca));
  if (conservacion) conditions.push(eq(dashMarcaConservaTable.conservacion, conservacion));

  const rows =
    conditions.length > 0
      ? await db
          .select()
          .from(dashMarcaConservaTable)
          .where(and(...conditions))
      : await db.select().from(dashMarcaConservaTable);

  res.json(
    GetMarcaConservaDataResponse.parse(
      rows.map((r) => ({
        proveedor: r.proveedor,
        marca: r.marca,
        conservacion: r.conservacion,
        unidadesPedidas: r.unidadesPedidas,
        unidadesRecibidas: r.unidadesRecibidas,
        fillRate: r.fillRate,
      }))
    )
  );
});

router.get("/dashboard/sku", async (req, res): Promise<void> => {
  const parsed = GetSkuDataQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { proveedor, marca, conservacion } = parsed.data;

  const conditions = [];
  if (proveedor) conditions.push(eq(dashSkuTable.proveedor, proveedor));
  if (marca) conditions.push(eq(dashSkuTable.marca, marca));
  if (conservacion) conditions.push(eq(dashSkuTable.conservacion, conservacion));

  const rows =
    conditions.length > 0
      ? await db
          .select()
          .from(dashSkuTable)
          .where(and(...conditions))
          .orderBy(dashSkuTable.fillRate)
      : await db.select().from(dashSkuTable).orderBy(dashSkuTable.fillRate);

  res.json(
    GetSkuDataResponse.parse(
      rows.map((r) => ({
        proveedor: r.proveedor,
        sku: r.sku,
        descripcion: r.descripcion,
        marca: r.marca,
        conservacion: r.conservacion,
        unidadesPedidas: r.unidadesPedidas,
        unidadesRecibidas: r.unidadesRecibidas,
        fillRate: r.fillRate,
      }))
    )
  );
});

router.get("/dashboard/filters", async (req, res): Promise<void> => {
  const [semanalRows, marcaRows] = await Promise.all([
    db
      .selectDistinct({
        proveedor: dashSemanalProveedorTable.proveedor,
        semana: dashSemanalProveedorTable.semana,
      })
      .from(dashSemanalProveedorTable),
    db
      .selectDistinct({
        marca: dashMarcaConservaTable.marca,
        conservacion: dashMarcaConservaTable.conservacion,
      })
      .from(dashMarcaConservaTable),
  ]);

  const proveedores = [...new Set(semanalRows.map((r) => r.proveedor).filter(Boolean))].sort();
  const semanas = [...new Set(semanalRows.map((r) => r.semana).filter(Boolean))].sort();
  const marcas = [...new Set(marcaRows.map((r) => r.marca).filter(Boolean))].sort();
  const conservaciones = [...new Set(marcaRows.map((r) => r.conservacion).filter(Boolean))].sort();

  res.json(
    GetFilterOptionsResponse.parse({
      proveedores,
      semanas,
      marcas,
      conservaciones,
    })
  );
});

export default router;
