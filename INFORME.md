# Informe técnico — Resttek

> Informe generado a partir del código y de `docs/` del propio repositorio. Fecha: 10/12/2026.

---

## 1. De qué trata la aplicación

**Resttek** es una plataforma de gestión de restaurantes que cubre el ciclo completo de un pedido, desde la configuración del catálogo hasta la entrega, y está pensada como **base práctica de un curso de desarrollo con IA** (el banco de incidencias del curso vive en `scripts/issues.json` y `scripts/seed-issues.sh`).

El dominio se organiza en torno a **restaurantes**, cada uno con sus **platos** (con ingredientes), **empleados** y **pedidos**. Los pedidos se siguen **por unidad**: `quantity: 3` se guarda como 3 `order_items` con `quantity: 1`, cada uno con su propio estado `pendiente → preparando → listo → entregado`. Los clientes son filas de `employees` con `restaurantId = null`.

Cinco roles reales (`admin`, `manager`, `cocinero`, `camarero`, `cliente`; «gerente» es solo etiqueta de UI) se reparten entre tres aplicaciones:

| Rol | Una palabra | Qué hace |
| --- | --- | --- |
| `admin` | Gobierno | Crea restaurantes y controla platos, ingredientes y empleados de todos ellos |
| `manager` | Supervisión | Gestiona su restaurante y puede usar las vistas de empleados |
| `cocinero` | Preparación | En `/cocina` mueve ítems de `pendiente → preparando → listo` |
| `camarero` | Entrega | En `/barra` y `/salon` pasa los ítems listos a `entregado` |
| `cliente` | Pedido | Explora la carta, añade al carrito, pide y consulta **Mis Pedidos** |

**Recorrido de extremo a extremo:** pedido en `:4202` → aparece en `:4201/cocina` → se marca «Listo» → se entrega en `:4201/salon` → se consulta en `:4200`. No hay websockets: los cambios se reflejan por **polling** (30 s en `OrderStore` de empleados, 10 s en mis pedidos, 5 s en el detalle de pedido).

---

## 2. Tecnología utilizada

Monorepo con **npm workspaces** (5 paquetes bajo `packages/*`), Node 22+ y npm 10+. Un solo `npm install` desde la raíz instala todo.

### Backend — `@resttek/api`

| Tecnología | Uso |
| --- | --- |
| **Express 5** + **TypeScript 5.9** | Servidor HTTP (ESM, imports con extensión `.js`) |
| **tsx** (`tsx watch`) | Ejecución y hot-reload en desarrollo |
| **sqlite3** | Persistencia en `packages/api/resttek.db` (sin ORM ni migraciones) |
| **bcrypt** (10 rounds) | Hash de contraseñas |
| **jsonwebtoken** | JWT de 8 h con `id`, `role` y `restaurantId` |
| **cors**, **dotenv** | CORS y variables de entorno |
| **Vitest 3** + **vite-tsconfig-paths** | Tests unitarios (`globals: true`, aliases del tsconfig) |
| **supertest** | Instalado pero sin usar (no hay tests de integración HTTP) |

### Frontend — 3 apps Angular + 1 librería

| Tecnología | Uso |
| --- | --- |
| **Angular 21.1** (`web-admin`, `web-empleados`) y **21.2** (`web-clientes`) | Framework: standalone components, lazy loading, functional guards/interceptors |
| **Angular Signals** | Estado reactivo (stores con `loading` / `error` / datos) |
| **RxJS 7.8** | Solo HTTP: `firstValueFrom` en admin/empleados, `.subscribe()` directo en clientes |
| **@resttek/web-shared** | Librería interna consumida **desde el fuente** (`main: src/index.ts`): auth, interceptors, login/register, `API_URL` |
| **lucide-angular 0.577** | Iconos, con `LucideAngularModule.pick()` por app |
| **@angular/cli** + **@angular/build** | `ng serve` / `ng build` |
| **Prettier** | Solo en `web-clientes` |

Notas del stack: **ningún paquete instala `zone.js`** (zoneless; `web-clientes` no llama a `provideZonelessChangeDetection()` y funciona igual), el design system dark son **tres copias** de `src/styles.css` (el `base.css` de `web-shared` no se importa), y **no hay** lint, typecheck, CI ni pre-commit.

---

## 3. Arquitectura

### 3.1 Vista general

- **Monorepo**: 1 API + 3 frontends + 1 librería. Los frontends **no dependen entre sí**; la única dependencia compartida es `web-shared`, y la API no depende de los frontends.
- **Proxy de desarrollo**: cada app tiene un `proxy.conf.json` idéntico que envía `/api` a `http://localhost:3000`; `API_URL` vale `'/api/v1'`. Así se evita CORS y se simula un único dominio en producción.
- **Base de datos**: `Database.initialize()` solo ejecuta `CREATE TABLE IF NOT EXISTS` (sin framework de migraciones); con `NODE_ENV=test` usa SQLite `:memory:`. Cambiar el esquema exige borrar `resttek.db` y volver a `npm run seed`.
- **Autenticación**: `POST /api/v1/auth/login` devuelve `{ token, employee }`; el frontend guarda `auth_token` / `auth_user` en `localStorage`, `authInterceptor` añade `Bearer` y `errorInterceptor` redirige a `/login` en un 401. En la API, `authenticate` (JWT → `req.user`) y `authorize(roles)` responden por sí mismos; la autorización real es responsabilidad de la API, mientras que el rol en los frontends solo filtra menús.
- Ojo: al ser **tres orígenes distintos**, el `localStorage` no se comparte y **cada app exige su propio login**. No existe ningún enlace ni selector para saltar de una app a otra: se cambia escribiendo la URL del puerto.

### 3.2 API: dos estilos, no mezclarlos

```mermaid
flowchart LR
    subgraph HEX["Hexagonal + DDD — contexts/employee"]
        DOM["domain<br/>Employee, IEmployeeRepository<br/>Value Objects Email y Role"]
        APP["application<br/>Casos de uso con execute()"]
        INF["infrastructure<br/>SqliteEmployeeRepository<br/>BcryptAuthService, http/dependencies.ts"]
        DOM --> APP --> INF
    end

    subgraph CAP["Por capas — restaurant, dish, ingredient, order"]
        R["routes/<br/>cableado DI en el propio fichero"]
        C["controllers/"]
        S["services/<br/>lógica y validación"]
        REP["repositories/<br/>interfaz + SqliteXRepository"]
        M["models/<br/>interface plana"]
        R --> C --> S --> REP --> M
    end

    HTTP["app.ts → /api/v1<br/>errorHandler por nombre de clase"]
    HTTP --> INF
    HTTP --> R
    INF --> DBAPI[(SQLite)]
    REP --> DBAPI
```

Detalles característicos: en `employee` las interfaces llevan prefijo `I` y el DI se cablea en `infrastructure/http/dependencies.ts`; en el resto, la interfaz de repositorio va **sin** `I` junto a su implementación y el DI se cablea **en el fichero de rutas**. Los errores (`AppError`) se traducen a HTTP por **nombre de clase** en `errorHandler` (404 solo para los 4 `*NotFoundError`, 401 `InvalidCredentialsError`, 400 el resto). Todo se monta bajo `/api/v1`, salvo `GET /health` que no lleva prefijo.

### 3.3 Frontend

- `web-admin` y `web-empleados`: **feature-based** (`models/ pages/ services/ store/`), stores de signals que envuelven HTTP con `firstValueFrom`.
- `web-clientes`: excepción — modelos y servicios en `core/`, componentes con `.subscribe()` directo y único store `CartStore` (puramente local).
- `web-shared`: `AuthStore` (signals), `AuthService`, `authGuard` (solo comprueba sesión, **no roles**), `authInterceptor`, `errorInterceptor`, `LoginComponent`, `RegisterComponent`.
- Routing con `loadComponent` / `loadChildren` (con excepciones eager), y **sin guardas de rol**: el filtrado por rol son `computed()` en el `ShellComponent` que deciden qué enlaces se pintan.

### 3.4 Tests

Vitest, tests unitarios junto al código y dobles en `repositories/mocks/` y `contexts/employee/application/mocks/`. **No hay tests de integración HTTP**: rutas, middlewares y `errorHandler` están sin cubrir. `npm test` ejecuta solo los de la API.

---

## 4. Diagrama de aplicaciones, puertos y arranque

```mermaid
flowchart TB
    subgraph FRONT["Frontends · Angular 21 (npm workspaces)"]
        direction LR
        ADMIN["web-admin<br/>PUERTO :4200<br/>Arranque: npm run dev:admin<br/>Para: admin y manager<br/>Gestiona restaurantes, platos,<br/>ingredientes y empleados"]
        EMP["web-empleados<br/>PUERTO :4201<br/>Arranque: npm run dev:empleados<br/>Para: cocinero, camarero, manager<br/>Vistas de cocina, barra y salón<br/>para avanzar los pedidos"]
        CLI["web-clientes<br/>PUERTO :4202<br/>Arranque: npm run dev:clientes<br/>Para: cliente (y registro)<br/>Explora la carta, carrito,<br/>pedidos y su estado"]
        SHARED["@resttek/web-shared<br/>Sin puerto (librería de fuente)<br/>Arranque: ninguno<br/>Para: auth, guard, interceptores,<br/>login y registro compartidos"]
    end

    API["@resttek/api · Express 5 + TS<br/>PUERTO :3000<br/>Arranque: npm run dev:api<br/>Para: servir /api/v1 y /health,<br/>JWT, roles y lógica de negocio"]
    DB[("SQLite<br/>packages/api/resttek.db<br/>Datos: npm run seed<br/>Para: persistir restaurantes, platos,<br/>ingredientes, empleados y pedidos")]
    NAV["Navegación entre apps<br/>NO hay enlaces entre frontends<br/>Se cambia por URL :4200 / :4201 / :4202<br/>Cada app tiene su propio login"]

    ADMIN -.->|"importa desde src/index.ts"| SHARED
    EMP -.->|"importa desde src/index.ts"| SHARED
    CLI -.->|"importa desde src/index.ts"| SHARED

    ADMIN -->|"proxy /api → :3000"| API
    EMP -->|"proxy /api → :3000"| API
    CLI -->|"proxy /api → :3000"| API
    API --> DB

    ADMIN -.-> NAV
    EMP -.-> NAV
    CLI -.-> NAV
```

### Tabla equivalente

| Aplicación | Puerto / URL | Cómo arrancar | Para qué sirve |
| --- | --- | --- | --- |
| `@resttek/api` | `:3000` · http://localhost:3000/health | `npm run dev:api` | API REST bajo `/api/v1`: negocio, JWT, roles y acceso a SQLite |
| `@resttek/web-admin` | `:4200` · http://localhost:4200 | `npm run dev:admin` | Panel de administración de restaurantes, carta, ingredientes y empleados |
| `@resttek/web-empleados` | `:4201` · http://localhost:4201 | `npm run dev:empleados` | Operativa de cocina, barra y salón para avanzar los ítems de los pedidos |
| `@resttek/web-clientes` | `:4202` · http://localhost:4202 | `npm run dev:clientes` | Carta, carrito, realización de pedidos y seguimiento de su estado |
| `@resttek/web-shared` | Sin servidor | No se arranca | Librería compartida de autenticación, interceptores y componentes comunes |

---

## 5. Puesta en marcha y acceso

Orden recomendado (cada frontend en su propia terminal):

```bash
npm install          # desde la raíz; workspaces
npm run seed         # idempotente (INSERT OR IGNORE), puebla la BD
npm run dev:api      # :3000
npm run dev:admin    # :4200
npm run dev:empleados # :4201
npm run dev:clientes # :4202
```

Otros comandos útiles: `npm test` (Vitest de la API), `npm run test -w @resttek/api -- src/services/dish.service.test.ts` (un test suelto), `npm run build -w @resttek/web-admin` (salida en `dist/<app>/browser/`).

**Credenciales de prueba:** el usuario es el email y **la contraseña es el mismo email** (`admin@resttek.com` / `admin@resttek.com`). También `gerente1@resttek.com`, `cocinero1@resttek.com`, `camarero1@resttek.com` y `cliente1@resttek.com` (y sus variantes `...2`/`...3`). En `:4202` se puede registrar una cuenta nueva en `/register`.

> Si se toca `web-shared` o los estilos, hay que **reiniciar el dev server del frontend**; si se toca el esquema, borrar `packages/api/resttek.db` y volver a `npm run seed`.

---

## 6. Referencias

- `README.md` — setup, puertos, credenciales y primer recorrido
- `docs/arquitectura/arquitectura-general.md` — visión macro, monorepo, proxy, JWT
- `docs/arquitectura/arquitectura-api.md` — dos estilos arquitectónicos, endpoints y roles
- `docs/arquitectura/arquitectura-frontend.md` — stores, auth, routing y design system
- `docs/dominio/modelo-datos.md` y `docs/dominio/glosario.md` — esquema y vocabulario
- `scripts/README.md` — incidencias del curso
