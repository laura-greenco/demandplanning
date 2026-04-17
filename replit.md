# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Hosts the Green&Co Fill Rate Dashboard — an executive-grade internal BI tool for monitoring supplier fill rates.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec v0.2.0)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS + Recharts + Wouter

## Green&Co Fill Rate Dashboard

### What it does
Executive dashboard for monitoring supplier fill rate performance at Green&Co. Tracks how reliably suppliers deliver ordered units. Full Spanish UI, green color palette, semaphore system.

### Pages
- `/` — Resumen Ejecutivo: KPIs, insights strip, trend chart (with granularity: semana/mes/año), top-10 worst provider ranking
- `/proveedores` — Análisis por Proveedor: sortable table aggregated over selected period, 242 providers
- `/marca-conserva` — Marca y Conservación: color-coded conservation badges (Refrigerado=blue, Congelado=indigo, Seco=amber, Chocolates=orange), 382 records
- `/sku` — Detalle SKU: granular view with cod_modelo for supplier negotiations, 3,470 SKU records

### Global Filter Bar (two rows)
**Row 1 — Period:**
- Presets: L4S (last 4 semanas), L3M (last 13 semanas ≈3 months), YTD, Todo
- From/To week dropdowns (semana_from / semana_to)
- Granularity selector (Semana / Mes / Año) — affects trend chart
- Sync button (triggers `/api/dashboard/sync`, invalidates all React Query cache)

**Row 2 — Dimension filters:**
- Proveedor, Marca, Conservación dropdowns
- Comparar selector (Sin comparación / Período anterior)
- Clear filters button (appears when any dimension filter is active)

### API v0.2.0 Endpoints
- `GET /api/dashboard/summary` — KPIs with optional period range, comparison mode, delta fields
- `GET /api/dashboard/trend` — time-series aggregated by granularity (week/month/year)
- `GET /api/dashboard/weekly` — all rows in period range, aggregated in frontend per page
- `GET /api/dashboard/marca-conserva` — brand+conservation data with normalized fields
- `GET /api/dashboard/sku` — SKU data with codModelo, marcaNormalizada, conservacionNormalizada
- `GET /api/dashboard/filters` — all filter options (proveedores, semanas, meses, anios, marcas, conservaciones)
- `POST /api/dashboard/sync` — imports from Google Sheets CSVs, normalizes data

### Data Architecture
PostgreSQL with 3 tables:
- `dash_semanal_proveedor` — weekly fill rate by provider (semana, proveedor, unidades, mes_oc, anio_oc)
- `dash_marca_conserva` — fill rate by brand (marca_normalizada, conservacion_normalizada)
- `dash_sku` — fill rate by SKU (sku=cod_modelo, marca_normalizada, conservacion_normalizada)

### Data Sources (Google Sheets CSV)
Configured in `artifacts/api-server/src/config/dataSources.ts`:
- Semanal Proveedor: 14 weeks of data (2026-W01 to 2026-W14), 2,061 rows
- Marca Conserva: 382 rows
- SKU: 3,470 rows

### Semaphore Rules
- fill_rate >= 0.90 → green
- fill_rate >= 0.75 < 0.90 → amber
- fill_rate < 0.75 → red

### Normalization
- `MARCA - MARCA` duplicated format → `MARCA` (done in sheetsSync.ts)
- `mes_oc` and `anio_oc` derived from ISO week string (YYYY-Www) during sync
- Filter dropdowns filter out empty strings with `.filter(Boolean)`

### Extended Sections
- **Gestión de OCs**: `/oc` (Seguimiento), `/oc-pendientes` (Pendientes Vencidas) — data from Google Sheets CSV, no GlobalFilters
- **Quiebres**: `/quiebres`, `/plan-de-accion` (Abastecimiento tab), `/alerta-servicio` (4 tabs: Resumen General, Faltantes Operativos, Fallas Fill Rate, Reclamos Clientes)
- **Sobrestock**: `/sobrestock`, `/sobrestock-plan` — no GlobalFilters

### Reclamos Integration (Stock-Break Reporter)
External Replit: `https://8c3b699c-2e35-46dc-8cbd-ef68cb7baef2-00-32o80ooz5mjob.worf.replit.dev`
- API endpoint: `/api/reportes-greenco` (header: `x-api-key`)
- Credentials stored as env vars: `STOCK_BREAK_API_URL`, `STOCK_BREAK_API_KEY`
- Backend proxy route: `GET /api/reclamos/list` and `GET /api/reclamos/summary`
- Frontend: `useReclamos()` hook in `alerta-servicio.tsx` → maps `ApiReclamo` → `ReclamoRow`
- Schema: id, reportDate, vendedor, zona, channel, clientName, marcaNombre, productoNombre, codModelo, quantityMissing, status, priority, managementStatus

### API Endpoints (beyond dashboard)
- `GET /api/oc` — OC Seguimiento from CSV
- `GET /api/oc-pendientes` — OC Pendientes Vencidas from CSV
- `GET /api/quiebres` — Quiebres from CSV (FACT_PLAN_ACCION_CSV_URL / FACT_CATALOGO_CSV_URL)
- `GET /api/reclamos/list` — Real reclamos from Stock-Break Reporter (proxied)
- `GET /api/reclamos/summary` — Aggregated reclamos summary

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run generate` — regenerate Zod schemas and React Query hooks from OpenAPI spec
- `pnpm --filter @workspace/db run db:push` — push schema changes to PostgreSQL
