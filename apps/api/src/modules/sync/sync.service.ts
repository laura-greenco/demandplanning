import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

// ---------------------------------------------------------------------------
// CSV parsing
// ---------------------------------------------------------------------------

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (char === ',' && !inQuotes) {
      result.push(current); current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split('\n');
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().replace(/^﻿/, ''));
  return lines
    .slice(1)
    .filter((l) => l.trim().length > 0)
    .map((line) => {
      const values = parseCsvLine(line);
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => { obj[h] = (values[i] ?? '').trim(); });
      return obj;
    });
}

async function fetchCsv(url: string): Promise<string> {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`CSV fetch failed: ${res.status} ${res.statusText}`);
  return res.text();
}

// ---------------------------------------------------------------------------
// Value normalizers
// ---------------------------------------------------------------------------

function toInt(val: string | undefined): number {
  if (!val || val.trim() === '') return 0;
  const n = parseInt(val.replace(/[^\d.-]/g, ''), 10);
  return isNaN(n) ? 0 : n;
}

function toFloat(val: string | undefined): number {
  if (!val || val.trim() === '') return 0;
  const n = parseFloat(val.replace(/[^\d.-]/g, ''));
  return isNaN(n) ? 0 : n;
}

function toFillRate(val: string | undefined): number {
  if (!val || val.trim() === '') return 0;
  const n = parseFloat(val.replace(/[^\d.-]/g, ''));
  if (isNaN(n)) return 0;
  return n > 1 ? n / 100 : n;
}

function clean(val: string | undefined): string {
  return (val ?? '').trim();
}

function normalizarEtiqueta(val: string): string {
  if (!val) return '';
  const trimmed = val.trim();
  const idx = trimmed.indexOf(' - ');
  return idx === -1 ? trimmed : trimmed.slice(0, idx).trim();
}

function semanaToMesAnio(semana: string): { mesOc: string; anioOc: string } {
  const match = semana.match(/^(\d{4})-W(\d{2})$/);
  if (!match) return { mesOc: '', anioOc: semana.slice(0, 4) || '' };
  const isoYear = parseInt(match[1]);
  const isoWeek = parseInt(match[2]);
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const dayOfWeek = jan4.getUTCDay() || 7;
  const weekMonday = new Date(jan4);
  weekMonday.setUTCDate(jan4.getUTCDate() - (dayOfWeek - 1) + (isoWeek - 1) * 7);
  const month = (weekMonday.getUTCMonth() + 1).toString().padStart(2, '0');
  const year = weekMonday.getUTCFullYear().toString();
  return { mesOc: `${year}-${month}`, anioOc: year };
}

function parseDate(val: string | undefined): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const parts = trimmed.split('/');
  if (parts.length === 3 && parts[2].length === 4)
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  return trimmed;
}

function dateToSemanaOc(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00Z');
  if (isNaN(d.getTime())) return '';
  const dayOfWeek = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayOfWeek);
  const jan1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - jan1.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
}

function normalizeOcNumber(v: unknown): string {
  const s = String(v ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (/^\d+$/.test(s)) return s.replace(/^0+/, '') || '0';
  const match = s.match(/^([A-Za-z][A-Za-z0-9-]*)(\d+)$/);
  if (match) return match[1].toUpperCase() + (match[2].replace(/^0+/, '') || '0');
  return s.toUpperCase();
}

const BATCH = 200;

const SHEETS_BASE =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vSrisseTukDexFLg-wYyhgjJU13BOmiU5eQEpi1ZCIQs1rPNp35HUECSTgxcSTBVlsbmXC7wN6BNvc5/pub?single=true&output=csv&gid=';

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

@Injectable()
export class SyncService {
  private lastSyncAt: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private url(key: string): string {
    return this.config.get<string>(key) ?? '';
  }

  private async syncSemanalProveedor(): Promise<{ inserted: number }> {
    const text = await fetchCsv(`${SHEETS_BASE}1144322720`);
    const rows = parseCsv(text);
    const records = rows
      .filter((r) => r.proveedor && r.semana)
      .map((r) => {
        const semana = clean(r.semana);
        const { mesOc, anioOc } = semanaToMesAnio(semana);
        return {
          semana, mesOc, anioOc,
          proveedor: clean(r.proveedor),
          unidadesPedidas: toInt(r.unidades_pedidas),
          unidadesRecibidas: toInt(r.unidades_recibidas),
          unidadesRechazadas: toInt(r.unidades_rechazadas),
          fillRate: toFillRate(r.fill_rate),
        };
      });
    if (records.length === 0) return { inserted: 0 };
    await this.prisma.dashSemanalProveedor.deleteMany();
    for (let i = 0; i < records.length; i += BATCH)
      await this.prisma.dashSemanalProveedor.createMany({ data: records.slice(i, i + BATCH) });
    return { inserted: records.length };
  }

  private async syncMarcaConserva(): Promise<{ inserted: number }> {
    const text = await fetchCsv(`${SHEETS_BASE}982792890`);
    const rows = parseCsv(text);
    const records = rows
      .filter((r) => r.proveedor)
      .map((r) => {
        const marca = clean(r.marca);
        const conservacion = clean(r.conservacion);
        return {
          proveedor: clean(r.proveedor),
          marca, marcaNormalizada: normalizarEtiqueta(marca),
          conservacion, conservacionNormalizada: normalizarEtiqueta(conservacion),
          unidadesPedidas: toInt(r.unidades_pedidas),
          unidadesRecibidas: toInt(r.unidades_recibidas),
          fillRate: toFillRate(r.fill_rate),
        };
      });
    if (records.length === 0) return { inserted: 0 };
    await this.prisma.dashMarcaConserva.deleteMany();
    for (let i = 0; i < records.length; i += BATCH)
      await this.prisma.dashMarcaConserva.createMany({ data: records.slice(i, i + BATCH) });
    return { inserted: records.length };
  }

  private async syncSku(): Promise<{ inserted: number }> {
    const text = await fetchCsv(`${SHEETS_BASE}862488656`);
    const rows = parseCsv(text);
    const records = rows
      .filter((r) => r.proveedor && r.sku)
      .map((r) => {
        const marca = clean(r.marca);
        const conservacion = clean(r.conservacion);
        return {
          proveedor: clean(r.proveedor),
          sku: clean(r.sku),
          descripcion: clean(r.descripcion),
          marca, marcaNormalizada: normalizarEtiqueta(marca),
          conservacion, conservacionNormalizada: normalizarEtiqueta(conservacion),
          unidadesPedidas: toInt(r.unidades_pedidas),
          unidadesRecibidas: toInt(r.unidades_recibidas),
          fillRate: toFillRate(r.fill_rate),
        };
      });
    if (records.length === 0) return { inserted: 0 };
    await this.prisma.dashSku.deleteMany();
    for (let i = 0; i < records.length; i += BATCH)
      await this.prisma.dashSku.createMany({ data: records.slice(i, i + BATCH) });
    return { inserted: records.length };
  }

  private async syncOcSeguimiento(): Promise<{ inserted: number; skipped: boolean }> {
    const url = this.url('OC_SEGUIMIENTO_CSV_URL');
    if (!url) return { inserted: 0, skipped: true };

    const rows = parseCsv(await fetchCsv(url));
    if (rows.length === 0) return { inserted: 0, skipped: false };

    const detalleRecords = rows
      .filter((r) => r.oc || r.cod_modelo || r.proveedor)
      .map((r) => {
        const codModelo = clean(r.cod_modelo ?? '');
        const codModeloBase = codModelo.split('.')[0] || codModelo;
        const fechaOcRaw = r.fecha_oc ?? r.fecha ?? '';
        const fechaOc = /^\d{4}-\d{2}-\d{2}$/.test(fechaOcRaw) ? fechaOcRaw : parseDate(fechaOcRaw);
        const semanaOc = r.semana_oc?.trim() || dateToSemanaOc(fechaOc);
        const mesOc = r.mes_oc?.trim() || fechaOc.slice(0, 7);
        const anioOc = r.anio_oc?.trim() || fechaOc.slice(0, 4);
        const cantidadPedida = toInt(r.cantidad_pedida ?? '');
        const precioUnitario = toFloat(r.precio_unitario ?? '');
        const montoEstimadoDetalle = r.monto_estimado_detalle?.trim()
          ? toFloat(r.monto_estimado_detalle) : cantidadPedida * precioUnitario;
        return {
          fechaOc, semanaOc, mesOc, anioOc,
          oc: normalizeOcNumber(r.oc ?? ''),
          ocRaw: clean(r.oc ?? ''),
          proveedor: clean(r.proveedor ?? ''),
          marcaNormalizada: clean(r.marca_normalizada ?? r.marca ?? ''),
          conservacionNormalizada: clean(r.conservacion ?? ''),
          descripcion: clean(r.descripcion ?? ''),
          codModelo, codModeloBase,
          cantidadPedida,
          cantidadRecibida: r.cantidad_recibida?.trim() ? toInt(r.cantidad_recibida) : null,
          precioUnitario, montoEstimadoDetalle,
          montoOcCabecera: r.monto_total_cabecera?.trim() ? toFloat(r.monto_total_cabecera) : null,
          estadoMatch: clean(r.estado_match ?? 'matched'),
        };
      });

    const cabeceraMap = new Map<string, {
      oc: string; ocRaw: string; fechaOc: string; semanaOc: string;
      mesOc: string; anioOc: string; proveedor: string;
      totalCabecera: number; lineas: number; estadoMatch: string;
    }>();

    for (const r of detalleRecords) {
      if (!r.oc) continue;
      if (!cabeceraMap.has(r.oc)) {
        cabeceraMap.set(r.oc, {
          oc: r.oc, ocRaw: r.ocRaw,
          fechaOc: r.fechaOc, semanaOc: r.semanaOc, mesOc: r.mesOc, anioOc: r.anioOc,
          proveedor: r.proveedor,
          totalCabecera: r.montoOcCabecera ?? 0,
          lineas: 0,
          estadoMatch: r.estadoMatch === 'matched' ? 'matched' : 'sin_detalle',
        });
      }
      cabeceraMap.get(r.oc)!.lineas += 1;
    }

    const cabeceraRecords = [...cabeceraMap.values()].map((c) => ({
      oc: c.oc, ocRaw: c.ocRaw,
      fechaOc: c.fechaOc, semanaOc: c.semanaOc, mesOc: c.mesOc, anioOc: c.anioOc,
      proveedor: c.proveedor,
      totalCabecera: c.totalCabecera,
      lineasMatcheadas: c.lineas,
      estadoMatch: c.estadoMatch,
    }));

    await Promise.all([
      this.prisma.dashOcDetalle.deleteMany(),
      this.prisma.dashOcCabecera.deleteMany(),
    ]);
    for (let i = 0; i < detalleRecords.length; i += BATCH)
      await this.prisma.dashOcDetalle.createMany({ data: detalleRecords.slice(i, i + BATCH) });
    for (let i = 0; i < cabeceraRecords.length; i += BATCH)
      await this.prisma.dashOcCabecera.createMany({ data: cabeceraRecords.slice(i, i + BATCH) });

    return { inserted: detalleRecords.length, skipped: false };
  }

  private async syncOcPendientesVencidas(): Promise<{ inserted: number; skipped: boolean }> {
    const url = this.url('OC_PENDIENTES_VENCIDAS_CSV_URL');
    if (!url) return { inserted: 0, skipped: true };
    const rows = parseCsv(await fetchCsv(url));
    if (rows.length === 0) return { inserted: 0, skipped: false };
    const records = rows.map((r) => ({
      oc: clean(r['oc']), proveedor: clean(r['proveedor']), marca: clean(r['marca']),
      fechaOc: clean(r['fecha_oc']), fechaEntrega: clean(r['fecha_entrega']),
      diasVencida: toInt(r['dias_vencida']),
      cantidadPedidaTotal: toFloat(r['cantidad_pedida_total']),
      cantidadRecibidaTotal: toFloat(r['cantidad_recibida_total']),
      pendienteUnidades: toFloat(r['pendiente_unidades']),
      estadoPendiente: clean(r['estado_pendiente']),
      flagVencida: clean(r['flag_vencida']),
      montoTotalCabecera: toFloat(r['monto_total_cabecera']),
    }));
    await this.prisma.dashOcPendientesVencidas.deleteMany();
    for (let i = 0; i < records.length; i += BATCH)
      await this.prisma.dashOcPendientesVencidas.createMany({ data: records.slice(i, i + BATCH) });
    return { inserted: records.length, skipped: false };
  }

  private async syncFactPlanAccion(): Promise<{ inserted: number; skipped: boolean }> {
    const url = this.url('FACT_PLAN_ACCION_CSV_URL');
    if (!url) return { inserted: 0, skipped: true };
    const rows = parseCsv(await fetchCsv(url));
    if (rows.length === 0) return { inserted: 0, skipped: false };
    const records = rows.map((r) => ({
      proveedor: clean(r['proveedor']), codModelo: clean(r['cod_modelo']),
      descripcion: clean(r['descripcion']), categoria: clean(r['categoria']),
      ventaSemanal: toFloat(r['venta_semanal']), leadTimeDias: toInt(r['lead_time_dias']),
      stockSeguridad: toFloat(r['stock_seguridad']), stockMaximo: toFloat(r['stock_maximo']),
      cantidadPendienteOc: toFloat(r['cantidad_pendiente_oc']),
      cantidadAPedir: toFloat(r['cantidad_a_pedir']),
      accionSugerida: clean(r['accion_sugerida']),
      diasDemora: r['dias_demora']?.trim() ? toInt(r['dias_demora']) : null,
    }));
    await this.prisma.factPlanAccion.deleteMany();
    for (let i = 0; i < records.length; i += BATCH)
      await this.prisma.factPlanAccion.createMany({ data: records.slice(i, i + BATCH) });
    return { inserted: records.length, skipped: false };
  }

  private async syncFactCatalogo(): Promise<{ inserted: number; skipped: boolean }> {
    const url = this.url('FACT_CATALOGO_CSV_URL');
    if (!url) return { inserted: 0, skipped: true };
    const rows = parseCsv(await fetchCsv(url));
    if (rows.length === 0) return { inserted: 0, skipped: false };
    const records = rows
      .filter((r) => r['articulos_activos'] !== undefined)
      .map((r) => ({
        proveedor: clean(r['proveedor'] ?? ''),
        categoria: clean(r['categoria'] ?? ''),
        articulosActivos: toInt(r['articulos_activos']),
      }));
    if (records.length === 0) return { inserted: 0, skipped: false };
    await this.prisma.factCatalogo.deleteMany();
    for (let i = 0; i < records.length; i += BATCH)
      await this.prisma.factCatalogo.createMany({ data: records.slice(i, i + BATCH) });
    return { inserted: records.length, skipped: false };
  }

  async syncAll() {
    const [semanalProveedor, marcaConserva, sku, ocSeguimiento, ocPendientesVencidas, factPlanAccion, factCatalogo] =
      await Promise.all([
        this.syncSemanalProveedor(),
        this.syncMarcaConserva(),
        this.syncSku(),
        this.syncOcSeguimiento(),
        this.syncOcPendientesVencidas(),
        this.syncFactPlanAccion(),
        this.syncFactCatalogo(),
      ]);

    this.lastSyncAt = new Date().toISOString();
    return { semanalProveedor, marcaConserva, sku, ocSeguimiento, ocPendientesVencidas, factPlanAccion, factCatalogo, syncedAt: this.lastSyncAt };
  }

  getLastSyncAt(): string | null {
    return this.lastSyncAt;
  }
}
