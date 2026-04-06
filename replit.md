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
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS + Recharts + Wouter

## Green&Co Fill Rate Dashboard

### What it does
Executive dashboard for monitoring supplier fill rate performance at Green&Co. Tracks how reliably suppliers deliver ordered units.

### Pages
- `/` — Executive Overview: KPIs (total fill rate, units ordered, active/critical providers), weekly trend chart, supplier ranking bar chart
- `/proveedores` — Provider Analysis: sortable table with semaphore fill rate badges, WoW variation
- `/marca-conserva` — Brand & Conservation: grouped analysis by brand and conservation type
- `/sku` — SKU Detail: granular view for supplier negotiations

### Data Architecture
Data is stored in PostgreSQL in 3 tables:
- `dash_semanal_proveedor` — weekly fill rate by provider
- `dash_marca_conserva` — fill rate by brand and conservation type
- `dash_sku` — fill rate by SKU

### Connecting Real Google Sheets Data
The backend reads from PostgreSQL. To connect your real Google Sheets data:
1. Export sheets as CSV or use a Google Apps Script Web App endpoint
2. Parse and insert rows into the 3 tables (matching column names above)
3. Or add a sync route in `artifacts/api-server/src/routes/` that fetches from your Sheets URL and upserts

### Semaphore Rules
- fill_rate >= 0.90 → green
- fill_rate >= 0.75 < 0.90 → amber
- fill_rate < 0.75 → red

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
