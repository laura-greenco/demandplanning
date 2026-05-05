# Demand Planning Dashboard — Greenco

Dashboard interno de gestión de compras e inventario.

**Stack:** React + Vite · NestJS · PostgreSQL · pnpm workspaces

---

## Requisitos

- Node.js 20+
- pnpm 9+
- Docker Desktop

---

## Setup inicial

### 1. Clonar el repo

```bash
git clone https://github.com/laura-greenco/demandplanning.git
cd demandplanning
pnpm install
```

### 2. Variables de entorno

Copiar el archivo de ejemplo y completar los valores (pedirle a Laura):

```bash
cp apps/api/.env.example apps/api/.env
```

Variables requeridas en `apps/api/.env`:

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/greenco_demand

OC_SEGUIMIENTO_CSV_URL=
OC_PENDIENTES_VENCIDAS_CSV_URL=
FACT_PLAN_ACCION_CSV_URL=
FACT_CATALOGO_CSV_URL=

STOCK_BREAK_API_URL=
STOCK_BREAK_API_KEY=
```

### 3. Base de datos

```bash
# Levantar PostgreSQL con Docker
docker compose up -d

# Crear tablas
cd apps/api
pnpm exec prisma migrate dev
cd ../..
```

### 4. Levantar el proyecto

```bash
pnpm dev
```

Esto levanta en paralelo:
- API: http://localhost:3000
- Frontend: http://localhost:5173

---

## Sincronizar datos

Una vez configuradas las URLs en `.env`, presionar el botón **Sincronizar** en el dashboard para cargar los datos desde Google Sheets.

---

## Módulos

| Módulo | Variable de entorno | Descripción |
|---|---|---|
| Seguimiento de OCs | `OC_SEGUIMIENTO_CSV_URL` | OCs por período, proveedor, marca, cod_modelo |
| OCs Pendientes | `OC_PENDIENTES_VENCIDAS_CSV_URL` | OCs vencidas sin recepción completa |
| Quiebres | `FACT_PLAN_ACCION_CSV_URL` + `FACT_CATALOGO_CSV_URL` | Artículos sin stock por proveedor y categoría |

---

## Estructura

```
apps/
  api/          # NestJS backend (puerto 3000)
    prisma/     # Schema y migraciones
    src/
      modules/  # oc, oc-pendientes, quiebres, dashboard, sync...
artifacts/
  greenco-dashboard/  # React + Vite frontend (puerto 5173)
lib/
  api-client-react/   # Hooks generados (React Query)
  api-zod/            # Tipos y schemas
```

---

## Trabajo en equipo

- Crear una branch por feature/fix: `feature/nombre` o `fix/nombre`
- Abrir PR hacia `main`
- No commitear el archivo `.env`
