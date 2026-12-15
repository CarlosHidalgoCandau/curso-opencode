# AGENTS.md — Resttek

Plataforma de gestión de restaurantes y **base práctica de un curso de desarrollo con IA**: `scripts/issues.json` + `scripts/seed-issues.sh` (gh + jq) son el banco de incidencias del curso. No las modifiques ni las resuelvas salvo que se te pida.

## Comandos

- `npm install` **desde la raíz** (npm workspaces, `packages/*`). Este checkout viene sin `node_modules`: sin ese paso, `npm test` falla con `vitest: command not found`. Node 22+, npm 10+.
- Orden: `npm run seed` → `npm run dev:api` (:3000) → `npm run dev:admin` (:4200) / `dev:empleados` (:4201) / `dev:clientes` (:4202). El seed usa `INSERT OR IGNORE` y es idempotente.
- `npm test` = solo Vitest de la API. Un test suelto: `npm run test -w @resttek/api -- src/services/dish.service.test.ts`. Watch: `npm run test:watch -w @resttek/api`.
- Build por app: `npm run build -w @resttek/web-admin` (y equivalentes); salida en `dist/<app>/browser/`.
- **No hay** scripts de lint, typecheck, CI ni pre-commit. Prettier es común a todo el repo (`.prettierrc` en la raíz: `singleQuote` y `semi: false`; `npm run format` / `format:check`); el `package-lock.json` anidado de `web-clientes` no manda, el autoritativo es el de la raíz.
- `GET /health` **no** lleva el prefijo `/api/v1`. En los datos de prueba la contraseña de cada usuario es su email (ej. `admin@resttek.com`).

## Límites y cableado

- 5 workspaces: `@resttek/api` (Express 5 + TS + sqlite3), `web-admin`, `web-empleados`, `web-clientes` (Angular 21.2; los otros dos en 21.1) y `@resttek/web-shared`.
- `packages/api/src/server.ts` inicializa la BD antes de escuchar; `app.ts` monta todo bajo `/api/v1`. Los tres frontends llegan a la API por `proxy.conf.json` (`/api` → :3000) y `API_URL` vale `'/api/v1'`.
- `web-shared` se consume **desde el fuente** (`main: src/index.ts`, sin compilación; lo público sale solo del barrel `src/index.ts`). Cambios ahí ⇒ reiniciar el dev server del frontend.
- `web-shared/src/lib/styles/base.css` no se importa en ningún sitio: el design system real son las **tres copias** de `src/styles.css` (una por app). Un cambio común hay que replicarlo en las tres.
- `web-admin`/`web-empleados` son feature-based (`models/ pages/ services/ store/`) con stores de signals que envuelven HTTP en `firstValueFrom`. `web-clientes` es la excepción: modelos/servicios en `core/`, `.subscribe()` directo en componentes y único store `CartStore`. No hay websockets: polling de 30 s / 10 s / 5 s.
- Ningún paquete instala `zone.js`; `web-clientes` no llama a `provideZonelessChangeDetection()` y funciona igual. `LucideAngularModule.pick()` declara solo los iconos de cada app.

## API: dos estilos, no los mezcles

- `employee` → hexagonal/DDD en `contexts/employee/{domain,application,infrastructure}/`: interfaces con prefijo `I`, casos de uso con `execute()`, cableado DI en `infrastructure/http/dependencies.ts`. `contexts/shared/` guarda `Email`, middlewares y `errorHandler`.
- `restaurant` / `dish` / `ingredient` / `order` → capas `models/ repositories/ services/ controllers/ routes/`: modelos `interface` planos, interfaz de repositorio **sin** `I` junto a `SqliteXRepository`, y **cableado DI en el propio fichero de rutas**.
- Imports ESM con extensión `.js` aunque el fichero sea `.ts`, aliases (`@models/*`, `@services/*`, ...) de `packages/api/tsconfig.json` resueltos por `tsx` / `vite-tsconfig-paths`, y `import type` obligatorio (`verbatimModuleSyntax`). El tsconfig además tiene `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`.
- Errores: `AppError` → `errorHandler` decide el HTTP por **nombre de clase** (404 solo para 4 `*NotFoundError`, 401 `InvalidCredentialsError`, 400 el resto). `OrderController` es el único que no delega con `next(error)`, y `OrderNotFoundError` acaba en 400.
- `authenticate` (JWT → `req.user`) y `authorize(roles)` responden por sí mismos, sin pasar por `errorHandler`. Los routers bajo `/restaurants/:restaurantId/...` necesitan `Router({ mergeParams: true })`.
- Sin framework de migraciones: `Database.initialize()` solo ejecuta `CREATE TABLE IF NOT EXISTS`. Cambiar el esquema ⇒ borrar `packages/api/resttek.db` y volver a `npm run seed`. Con `NODE_ENV=test` se usa SQLite `:memory:`.
- Roles reales: `admin`, `manager`, `cocinero`, `camarero`, `cliente` ("gerente" es solo etiqueta de UI). Los clientes son filas de `employees` con `restaurantId=null`; login y registro devuelven `employee` para todos. JWT de 8 h y bcrypt con 10 rounds.
- Pedidos: `clientId` sale del JWT, nunca del body; `quantity: 3` se guarda como 3 `order_items` con `quantity: 1` para seguir el estado por unidad (`pendiente → preparando → listo → entregado`).

## Tests y cierre

- Vitest (`vitest.config.ts` con `globals: true` + `vite-tsconfig-paths`), tests unitarios junto al código y dobles en `repositories/mocks/` y `contexts/employee/application/mocks/`. **No hay tests de integración HTTP**: rutas, middlewares y `errorHandler` están sin cubrir; `supertest` está instalado pero sin usar. Nombres de tests y mensajes de error en inglés.
- Antes de terminar: `npm test`; si tocaste el esquema, borrar `resttek.db` + `npm run seed`; si tocaste `web-shared` o estilos, reiniciar el dev server.
- Endpoints y roles: `docs/arquitectura/arquitectura-api.md`; frontend: `arquitectura-frontend.md`; esquema: `docs/dominio/modelo-datos.md`. Setup y credenciales: `README.md`. Issues del curso: `scripts/README.md`.
