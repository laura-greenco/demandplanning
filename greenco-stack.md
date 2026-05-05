# Green&Co — Stack Tecnológico

**Versión:** 1.1
**Fecha:** Marzo 2026
**Responsable:** Matias (CTO)

---

## 1. Principios

- **Un solo lenguaje:** TypeScript en todo el stack. Sin excepciones.
- **Containers portables:** Docker como unidad de deploy. Cloud Run como target default, pero sin lock-in. Si el costo lo justifica, cualquier servicio puede migrar a VPS con Docker Compose sin reescribir código.
- **Repos separados:** un repo por proyecto, con paquetes compartidos via npm workspaces.
- **BigQuery es analítica:** ninguna aplicación lee de BigQuery para funcionalidad operativa.
- **Lo que funciona no se toca:** Apps Script, Power BI y Excel siguen. Se integran, no se migran.

---

## 2. Stack por capa

### 2.1 Backend

| Aspecto | Decisión |
|---|---|
| Framework | NestJS |
| Runtime | Node.js (LTS) |
| Lenguaje | TypeScript (strict mode) |
| ORM | Prisma |
| Validación | class-validator + class-transformer |
| Autenticación | Firebase Auth o JWT Propio preferentemente (ver sección 2.7 para detalle por tipo de usuario) |
| Deploy | Docker container → Cloud Run (default). Migrable a VPS con Docker Compose si el costo lo justifica |
| Variables de entorno | Secret Manager |

**Estructura de un servicio NestJS:**

```
src/
├── modules/
│   ├── [dominio]/
│   │   ├── [dominio].module.ts
│   │   ├── [dominio].controller.ts
│   │   ├── [dominio].service.ts
│   │   ├── [dominio].repository.ts
│   │   ├── dto/
│   │   └── entities/
├── common/
│   ├── filters/
│   ├── guards/
│   ├── interceptors/
│   └── pipes/
├── config/
├── app.module.ts
└── main.ts
```

### 2.2 Frontend

| Aspecto | Decisión |
|---|---|
| Framework | React 19 |
| Build tool | Vite |
| Lenguaje | TypeScript (strict mode) |
| Estilos | Tailwind CSS |
| Componentes UI | shadcn/ui |
| State management | Zustand (global), React Query (server state) |
| Routing | React Router |
| Deploy | Cloud Run (contenedor estático con nginx) o Firebase Hosting |

**Para apps móviles (choferes, entregas):** PWA con React. No app nativa salvo que haya un requerimiento que lo justifique.

**¿Por qué shadcn/ui?** No es una dependencia npm — los componentes se copian al proyecto y son código propio modificable sin pelearse con overrides. Está basado en Radix (accesibilidad) + Tailwind (estilos), que es la combinación que los agentes de IA generan con mayor calidad y consistencia. Es el estándar de facto en el ecosistema React/TS actual.

### 2.3 Base de datos operacional

| Aspecto | Decisión |
|---|---|
| Motor | PostgreSQL 16 |
| Servicio | Cloud SQL |
| Esquema | Una instancia, un database por proyecto (o schemas separados) |
| Migraciones | Prisma Migrate |
| Backups | Automáticos de Cloud SQL |

**Regla:** toda aplicación que necesite leer/escribir datos en tiempo real usa PostgreSQL. BigQuery nunca se usa como base operacional.

### 2.4 Base de datos analítica

| Aspecto | Decisión |
|---|---|
| Motor | BigQuery |
| Proyecto GCP | greenco-db |
| Transformaciones | dbt Core (proyecto `gco`, arquitectura raw → processed → core → gco) |
| Deploy de dbt | GitHub Actions (scheduled workflow). Si se necesita más control, migrar a Cloud Run Jobs |
| Ingestión desde PostgreSQL | Datastream o scheduled exports |
| Ingestión desde ERP (Maer BF) | ETL custom (SQL Server → BigQuery) |
| Consumo | Power BI (DirectQuery / Import), Looker Studio, Streamlit (solo analytics) |

**dbt no necesita servidor.** Es un CLI que ejecuta, transforma datos en BigQuery, y termina. GitHub Actions lo corre en schedule (ej: cada 6 horas o diario) sin mantener infraestructura dedicada. El repo `gco-data` contiene el proyecto dbt y los workflows de GitHub Actions.

### 2.5 Mensajería y tareas async

| Aspecto | Decisión |
|---|---|
| Tareas programadas | Cloud Tasks |
| Eventos / pub-sub | Pub/Sub |
| Casos de uso | Procesamiento de documentos, llamadas a APIs de LLMs, notificaciones, forecasting |

### 2.6 Almacenamiento de archivos

| Aspecto | Decisión |
|---|---|
| Servicio | Cloud Storage |
| Casos de uso | Documentos de proveedores (EDIS), imágenes de productos, exports/reportes |

### 2.7 Autenticación y autorización

| Aspecto | Decisión |
|---|---|
| Servicio | Firebase Auth |
| Usuarios internos | Google Sign-In (cuentas Google Workspace) |
| Proveedores (~300) | Google Sign-In o email/password |
| Clientes (~2000) | Email/password (con opción de Google Sign-In) |
| Autorización | Guards de NestJS + CASL para permisos granulares |

**Escalabilidad:** Firebase Auth soporta hasta 50.000 usuarios activos mensuales en el tier gratuito. Con ~2.300 usuarios (clientes + proveedores + internos) estamos lejos de cualquier límite.

**Autorización por capas:** Firebase Auth maneja la autenticación (quién sos). La autorización (qué podés hacer) se resuelve en NestJS con CASL, que permite reglas granulares como "este proveedor puede ver datos del canal X pero no del Y". Firebase custom claims se usa solo para el rol base (interno / proveedor / cliente).

**Migración futura:** Firebase Auth emite JWTs estándar. Si se necesita algo más robusto (Auth0, Keycloak), se cambia el provider sin reescribir la lógica de autorización en NestJS.

---

## 3. Herramientas que se mantienen (no se migran)

| Herramienta | Rol | Integración con el stack |
|---|---|---|
| Apps Script | Automaciones livianas de Google Workspace (confirmaciones de pedido, procesamiento de recibos, formularios) | Llama a APIs de NestJS cuando necesita datos operativos |
| Power BI | Dashboards y reporting (P&L, ventas, métricas por canal) | Consume de BigQuery |
| Excel | Herramientas de usuario final (verificador de ubicaciones, listas de precios) | Lee datos exportados o via Power Query conectado a BigQuery |
| Google Sheets | Planillas colaborativas del negocio | Apps Script las conecta con APIs cuando es necesario |
| Maer BF (ERP) | Sistema core de gestión (facturación, stock, contabilidad) | Acceso read-only a SQL Server, ETL hacia BigQuery |

---

## 4. Proyectos activos y su mapeo al stack

### 4.1 Forecasting Compras

| Capa | Tecnología |
|---|---|
| Backend | NestJS en Cloud Run |
| Frontend | React + Vite |
| DB operacional | PostgreSQL (forecasts aprobados, parámetros, ajustes) |
| Datos históricos | BigQuery (ventas, compras, estacionalidad) — lectura analítica, acá sí corresponde |
| Async | Cloud Tasks para correr modelos de forecast |

### 4.2 Sistema de Entregas

| Capa | Tecnología |
|---|---|
| Backend | NestJS en Cloud Run |
| Frontend | React + Vite (PWA para choferes con QR scanning y offline) |
| DB operacional | PostgreSQL (entregas, rutas, estados) |
| Analytics | Datos de entregas fluyen a BigQuery para reporting |
| Integración | API del ERP para leer pedidos, Cloud Storage para fotos de entrega |

### 4.3 Brand Solutions (portal proveedores)

| Capa | Tecnología |
|---|---|
| Backend | NestJS en Cloud Run |
| Frontend | React + Vite |
| DB operacional | PostgreSQL (proveedores, acuerdos, métricas compartidas) |
| Analytics | BigQuery para datos de sell-out que se comparten con proveedores |
| Auth | Firebase Auth + CASL (roles: proveedor vs. interno, permisos por canal) |

### 4.4 Proceso de Errores

| Capa | Tecnología |
|---|---|
| Backend | NestJS en Cloud Run |
| Frontend | React + Vite |
| DB operacional | PostgreSQL (errores, workflow de resolución, responsables) |
| Async | Cloud Tasks para notificaciones y escalamiento automático |
| Integración | API del ERP para cruzar datos de pedidos/stock |

---

## 5. Organización del código

```
github.com/greenco-ar/
├── gco-forecasting/          # Forecasting Compras
├── gco-entregas/              # Sistema de Entregas
├── gco-brand-solutions/       # Portal de Proveedores
├── gco-errores/               # Proceso de Errores
├── gco-shared/                # Paquetes compartidos (types, API clients, utils)
│   ├── packages/
│   │   ├── types/             # Tipos compartidos (Product, Supplier, Order, etc.)
│   │   ├── api-client/        # Cliente HTTP tipado para consumir APIs internas
│   │   ├── auth/              # Helpers de Firebase Auth compartidos
│   │   └── utils/             # Funciones comunes (formateo, validación CUIT, etc.)
│   ├── package.json           # npm workspaces
│   └── tsconfig.base.json
├── gco-infra/                 # Terraform / IaC para GCP
└── gco-data/                  # dbt project + ETL scripts (BigQuery)
```

**Cada repo de proyecto** contiene backend y frontend juntos:

```
gco-forecasting/
├── apps/
│   ├── api/                   # NestJS backend
│   └── web/                   # React frontend
├── CLAUDE.md                  # Contexto para AI agents
├── .claude/
│   └── commands/              # Commands reutilizables
├── Dockerfile
├── docker-compose.yml         # Para desarrollo local
├── package.json
└── README.md
```

---

## 6. Convenciones de código

### Naming

- **Archivos:** kebab-case (`order-fulfillment.service.ts`)
- **Clases:** PascalCase (`OrderFulfillmentService`)
- **Variables/funciones:** camelCase (`calculateForecast()`)
- **Constantes:** UPPER_SNAKE_CASE (`MAX_RETRY_ATTEMPTS`)
- **Tablas DB:** snake_case (`purchase_orders`)
- **Endpoints API:** kebab-case (`/api/purchase-orders`)

### API REST

- Versionado: `/api/v1/...`
- Responses: `{ data: T, meta?: { pagination } }` para éxito, `{ error: { code, message, details? } }` para errores
- HTTP status codes estándar (200, 201, 400, 401, 403, 404, 500)
- Paginación: `?page=1&limit=20` con cursor-based para datasets grandes

### Testing

- Unit tests: Jest (incluido con NestJS)
- E2E tests: Supertest para APIs
- Convención: archivos `.spec.ts` junto al archivo que testean
- Mínimo: tests para servicios con lógica de negocio y endpoints críticos

### Git

- Branch naming: `feature/`, `fix/`, `refactor/`, `chore/`
- Commits: verbo en imperativo, máximo 72 chars (`fix: corregir cálculo de stock reservado`)
- PR obligatorio para main (incluso si es un equipo chico, el agente de IA puede hacer el review)

---

## 7. Entornos

| Entorno | Propósito | Infra |
|---|---|---|
| Local | Desarrollo | Docker Compose (PostgreSQL local, NestJS en hot reload) |
| Staging | Testing / QA | Cloud Run (revision tag), Cloud SQL (misma instancia, DB separada) |
| Producción | Live | Cloud Run, Cloud SQL, BigQuery |

---

## 8. Diagrama de arquitectura

```
┌─────────────────────────────────────────────────────────────────┐
│                        USUARIOS                                  │
│  Internos (web)    Choferes (PWA)    Proveedores (web)           │
└──────┬──────────────────┬───────────────────┬────────────────────┘
       │                  │                   │
       ▼                  ▼                   ▼
┌─────────────────────────────────────────────────────────────────┐
│                    CLOUD RUN (Frontend)                           │
│  React apps (cada proyecto tiene su propia app)                  │
└──────┬──────────────────┬───────────────────┬────────────────────┘
       │                  │                   │
       ▼                  ▼                   ▼
┌─────────────────────────────────────────────────────────────────┐
│                    CLOUD RUN (Backend)                            │
│  NestJS services (un servicio por proyecto)                      │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐           │
│  │Forecasting│ │ Entregas │ │  Brand   │ │ Errores  │           │
│  │          │ │          │ │Solutions │ │          │            │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘           │
└───────┼─────────────┼───────────┼─────────────┼─────────────────┘
        │             │           │             │
        ▼             ▼           ▼             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    CLOUD SQL (PostgreSQL)                         │
│  Una instancia, databases separados por proyecto                 │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                    Datastream / ETL
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BIGQUERY (Analytics)                           │
│  ┌─────────┐                                                     │
│  │  dbt    │  raw → processed → core → gco                      │
│  └─────────┘                                                     │
│         ▲                                                        │
│         │  ETL                                                   │
│  ┌──────┴──────┐                                                 │
│  │ Maer BF ERP │ (SQL Server, read-only)                        │
│  └─────────────┘                                                 │
└──────────────────────────┬──────────────────────────────────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         Power BI    Looker Studio   Streamlit
         (dashboards)  (self-service)  (analytics)

┌─────────────────────────────────────────────────────────────────┐
│                    SERVICIOS AUXILIARES                           │
│  Firebase Auth │ Cloud Storage │ Cloud Tasks │ Pub/Sub           │
│  Secret Manager │ Artifact Registry                              │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    SE MANTIENEN SIN CAMBIOS                      │
│  Apps Script (automaciones Workspace)                            │
│  Excel + Power Query (herramientas de usuario)                   │
│  Google Sheets (planillas operativas)                            │
└─────────────────────────────────────────────────────────────────┘
```

---

## 9. Decisiones explícitas y por qué

| Decisión | Alternativa descartada | Razón |
|---|---|---|
| NestJS sobre Express | Express puro, Fastify | NestJS da estructura (módulos, DI, guards) que los agentes de IA entienden bien. Express es demasiado libre para un equipo chico. |
| Prisma sobre TypeORM | TypeORM, Drizzle, Kysely | Prisma tiene el mejor DX en TypeScript, schema declarativo, migraciones simples. TypeORM es más maduro pero más verboso. |
| React sobre Next.js | Next.js, Remix | No hay necesidad de SSR ni SEO. React + Vite es más simple y rápido para herramientas internas. |
| Tailwind sobre CSS modules | CSS modules, styled-components | Tailwind es el estándar de facto, shadcn/ui lo usa, y los agentes de IA generan Tailwind con alta calidad. |
| shadcn/ui sobre Material UI | Material UI, Ant Design, Chakra UI | No es una dependencia — son componentes propios modificables. Radix + Tailwind es lo que los agentes generan con mayor consistencia. MUI es pesado y sus overrides son complicados. |
| Repos separados sobre monorepo | Nx, Turborepo | Con 1-2 devs y agentes de IA, contexto acotado por repo es más valioso que la conveniencia de monorepo. |
| Cloud Run (default) sobre VPS | VPS con Docker Compose | Cloud Run elimina gestión de infra. Pero el compromiso es con Docker containers, no con Cloud Run: si el costo no cierra, se migra a VPS sin reescribir código. |
| Cloud SQL sobre AlloyDB | AlloyDB, Neon, Supabase | Cloud SQL es el más predecible en costos para la escala de Green&Co. AlloyDB es overkill, Supabase agrega una capa innecesaria. |
| Firebase Auth sobre Auth0 | Auth0, Clerk, custom JWT | Soporta +50K MAUs gratis, cubre internos + proveedores + clientes. Emite JWTs estándar, migrable a Auth0/Keycloak si se necesita. |
| CASL sobre custom guards | Roles hardcoded, Firebase custom claims solo | CASL permite permisos granulares (proveedor X ve canal Y) sin llenar custom claims (límite 1000 bytes). |
| Zustand sobre Redux | Redux Toolkit, Jotai, MobX | Zustand es minimalista y funciona bien para apps internas. Redux es demasiado boilerplate para la escala de estos proyectos. |
| dbt en GitHub Actions sobre dbt Cloud | dbt Cloud, Cloud Run Jobs, VPS con cron | GitHub Actions es lo más simple (ya tenemos GitHub). dbt no necesita servidor — corre, transforma, termina. Si se necesita más frecuencia, se migra a Cloud Run Jobs. |

---

## 10. Lo que este stack NO cubre (decisiones futuras)

- **CI/CD:** GitHub Actions (ya definido para dbt, se extiende a build + deploy de servicios Cloud Run).
- **Observabilidad:** Cloud Logging + Cloud Monitoring como base. Evaluar si hace falta algo más.
- **Feature flags:** no hace falta ahora. Si se necesita, LaunchDarkly o Unleash.
- **API Gateway:** no se usa. Cloud Run maneja el routing directo. Si crece la cantidad de servicios, evaluar.
- **Cache:** no se implementa de entrada. Si aparece la necesidad, Memorystore (Redis).
