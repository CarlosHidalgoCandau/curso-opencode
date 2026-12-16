---
fecha: 2026-12-16
issue: 5
tipo: feature
titulo: "Gestión de mesas"
proyectos: [api, web-clientes]
estado: borrador
origen: "https://github.com/CarlosHidalgoCandau/curso-opencode/issues/5"
plantilla: .opencode/skills/plan-feature/assets/template.md
---

# Gestión de mesas

## Objetivo

Implementar en la API la gestión completa de mesas por restaurante (CRUD para administración, consulta y cambio de estado para empleados y selección/ocupación por parte del cliente) y en `web-clientes` el flujo por el que un cliente indica el número de personas, elige una mesa libre con capacidad suficiente, la ocupa y pasa a la carta con esa mesa asociada a su pedido. La gestión visual de mesas en `web-admin` y `web-empleados` queda fuera de este plan, aunque la API deja los endpoints listos para esas apps.

## Alcance de la implementación

**Dentro:**

- `packages/api/src/config/database.ts`: nueva tabla `restaurant_tables` (y datos de mesas en el seed).
- Capa por capas de la API para el dominio `table` (estilo de `dish`/`ingredient`/`order`, no hexagonal): `models/table.model.ts`, `repositories/table.repository.ts`, `repositories/mocks/MockTableRepository.ts`, `services/table.service.ts`, `controllers/table.controller.ts`, `routes/table.routes.ts`, `routes/table.public.routes.ts`.
- `packages/api/src/errors/DomainErrors.ts`, `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts` y `packages/api/src/app.ts`.
- Tests unitarios de `TableService` y de integración de `SqliteTableRepository`.
- `packages/web-clientes`: modelo y servicio de mesas, nueva pantalla de selección de mesa, almacenamiento de la mesa seleccionada en `CartStore`, envío de `tableId` al crear el pedido y ajuste de rutas/enlaces.
- `packages/api/src/scripts/seed.ts`: mesas de prueba idempotentes para `rest-1` y `rest-2` (y pedido de ejemplo asociado a una mesa sembrada).

**Fuera:**

- CRUD visual de mesas en `web-admin` y pantalla de estados/pedidos por mesa en `web-empleados` (la API sí expone los endpoints que necesitarán; sus interfaces se planificarán aparte).
- Liberación automática de la mesa cuando un pedido se entrega o se cancela: el cambio de estado lo gestionan los empleados manualmente.
- Reservas con fecha/hora, asignación de clientes a mesas ocupadas o unión de mesas.
- Cambios en `web-shared` o en las tres copias de `src/styles.css`.
- Tests de integración HTTP con `supertest` o tests unitarios de Angular (no existen en el proyecto; la verificación de `web-clientes` es el build).

## Contexto

- **Código implicado (API):**
  - Esquema y conexión: `packages/api/src/config/database.ts` (`runInitialMigrations()` crea las tablas con `CREATE TABLE IF NOT EXISTS`; sin framework de migraciones).
  - Patrón de referencia por capas: `packages/api/src/models/ingredient.model.ts` (`normalizeIngredientUnit`), `packages/api/src/repositories/ingredient.repository.ts` (`IngredientRepository` + `SqliteIngredientRepository`), `packages/api/src/services/ingredient.service.ts`, `packages/api/src/controllers/ingredient.controller.ts`, `packages/api/src/routes/ingredient.routes.ts` y `packages/api/src/routes/dish.public.routes.ts`.
  - Rutas anidadas bajo `/restaurants/:restaurantId/...`: usar `Router({ mergeParams: true })` y cablear repository/service/controller en el propio fichero de rutas (ver `routes/dish.routes.ts` e `routes/ingredient.routes.ts`).
  - Montaje en `packages/api/src/app.ts`; los routers públicos ya existentes cuelgan de `/api/v1/public/restaurants` y `/api/v1/public/restaurants/:restaurantId/dishes`.
  - Errores: `packages/api/src/errors/AppError.ts` y `DomainErrors.ts`; `errorHandler` responde 404 solo a los nombres de `NOT_FOUND_ERRORS`, 400 al resto de `AppError` y 401 a `InvalidCredentialsError`.
  - Pedidos existentes: `packages/api/src/models/order.model.ts` ya tiene `tableId: string | null`; `packages/api/src/services/order.service.ts` (`CreateOrderRequest.tableId`), `packages/api/src/repositories/order.repository.ts` persiste `table_id` y `GET /api/v1/orders/active?restaurantId=` devuelve los pedidos activos con su `tableId`. No se añade FK en `orders.table_id` para no romper el pedido de ejemplo actual ni exigir migración de datos.
  - Seed actual: `packages/api/src/scripts/seed.ts` usa `INSERT OR IGNORE` y crea un pedido de ejemplo con `table_id = '5'`; hay que hacerlo idempotente con las nuevas mesas.
  - Tests de referencia: `packages/api/src/services/ingredient.service.test.ts` y `packages/api/src/repositories/ingredient.repository.test.ts` (SQLite `:memory:` con `NODE_ENV=test`).
- **Código implicado (web-clientes):**
  - Rutas: `packages/web-clientes/src/app/app.routes.ts` (hoy `/restaurants/:id` abre directamente la carta).
  - Modelos/servicios en `core/`: `core/models/restaurant.model.ts`, `core/models/order.model.ts`, `core/services/restaurant.service.ts`, `core/services/dish.service.ts`, `core/services/order.service.ts` (hoy `createOrder()` envía siempre `tableId: null`).
  - Estado local: `core/store/cart.store.ts` (`CartStore` es el único store de la app; guarda `restaurantId` y los items).
  - Listado de restaurantes: `features/restaurants/restaurant-list.component.ts` (cada tarjeta enlaza a `/restaurants/:id`).
  - Carta: `features/menu/restaurant-menu.component.ts`; carrito y envío de pedido: `features/cart/cart.component.ts` (`confirmOrder()` llama a `OrderService.createOrder` y navega a `/orders/:id`).
  - Iconos: `packages/web-clientes/src/app/app.config.ts` usa `LucideAngularModule.pick()`; si se usan iconos nuevos hay que declararlos ahí.
- **Convenciones aplicables:**
  - API: imports ESM con `.js`, `import type` obligatorio (`verbatimModuleSyntax`), aliases `@models/*`, `@repositories/*`, `@services/*`, `@controllers/*`, `@routes/*` de `packages/api/tsconfig.json`; `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes` activos.
  - API: los dominios distintos de `employee` no usan entidades de dominio ni casos de uso con `execute()`: modelos son `interface` planas, la interfaz del repositorio va sin prefijo `I` junto a `SqliteXRepository`, validación en el servicio y en funciones `normalizeX()` del modelo.
  - API: roles reales `admin`, `manager`, `cocinero`, `camarero`, `cliente`; `authenticate` y `authorize(roles)` responden ellos mismos (401/403). `GET /health` no lleva `/api/v1`.
  - `web-clientes`: sin store para HTTP salvo `CartStore`; los componentes inyectan servicios y usan `.subscribe({ next, error })`. Modelos y servicios viven en `core/`, componentes en `features/`. Usar las clases utilitarias existentes de `styles.css` (`.container`, `.card`, `.btn`, `.btn-primary`, `.form-control`, `.alert-error`, `.spinner`, `.badge`, `.empty-state`).
  - Cambios de esquema: no hay migraciones; tras modificar `runInitialMigrations()` hay que borrar `packages/api/resttek.db` y ejecutar `npm run seed`.
  - Datos de prueba: `admin@resttek.com`, `gerente1@resttek.com`, `camarero1@resttek.com`, `cocinero1@resttek.com`, `cliente1@resttek.com`; en todos la contraseña es su email. Restaurantes `rest-1` (El Gourmet) y `rest-2` (Pizzería Napoli).
- **Tests existentes:** `npm test` ejecuta solo Vitest de `@resttek/api`. No hay tests en `web-clientes`.
- **Comandos y datos útiles:** `npm install` desde la raíz si no existe `node_modules`; `npm test`; `npm run test -w @resttek/api -- src/services/table.service.test.ts`; `npm run dev:api` (:3000) y `npm run dev:clientes` (:4202); `npm run build -w @resttek/web-clientes` (salida en `dist/web-clientes/browser/`).

### Contrato de la API para `web-clientes`

Respuesta JSON de mesa (`RestaurantTable`):

```json
{
  "id": "uuid",
  "restaurantId": "rest-1",
  "number": 5,
  "description": "Terraza",
  "capacity": 4,
  "status": "libre",
  "createdAt": "2026-12-16T10:00:00.000Z",
  "updatedAt": "2026-12-16T10:00:00.000Z"
}
```

`status` es uno de `'libre' | 'ocupada' | 'reservada'`. `description` es `string | null`. `number` y `capacity` son enteros positivos.

Endpoints nuevos (todos bajo `/api/v1`, los errores de dominio devuelven `{ error: '<NombreError>', message: '<mensaje>' }`):

| Método | Ruta | Auth / roles | Comportamiento |
| --- | --- | --- | --- |
| `POST` | `/restaurants/:restaurantId/tables` | `authenticate` + `authorize(['admin'])` | Crea una mesa. Body: `{ number, description?, capacity, status? }` (`status` por defecto `'libre'`). Responde 201 con la mesa. |
| `GET` | `/restaurants/:restaurantId/tables` | `authenticate` + `authorize(['admin', 'manager', 'camarero', 'cocinero'])` | Lista todas las mesas del restaurante (200). |
| `GET` | `/restaurants/:restaurantId/tables/:id` | `authenticate` + `authorize(['admin', 'manager', 'camarero', 'cocinero'])` | Devuelve una mesa del restaurante (200) o 404 `TableNotFoundError`. |
| `PUT` | `/restaurants/:restaurantId/tables/:id` | `authenticate` + `authorize(['admin'])` | Actualiza `{ number, description?, capacity, status }`. Responde 200 con la mesa. |
| `DELETE` | `/restaurants/:restaurantId/tables/:id` | `authenticate` + `authorize(['admin'])` | Borra la mesa (204) o 404 `TableNotFoundError`. |
| `PATCH` | `/restaurants/:restaurantId/tables/:id/status` | `authenticate` + `authorize(['admin', 'manager', 'camarero'])` | Cambia solo el estado. Body: `{ status: 'libre' \| 'ocupada' \| 'reservada' }`. Responde 200 con la mesa; 400 si el estado es inválido (`InvalidTableStatusError`). |
| `GET` | `/public/restaurants/:restaurantId/tables?people=N` | pública | Devuelve solo mesas con `status = 'libre'`; si se pasa `people`, además `capacity >= N`. Ordena por `capacity` ascendente y `number` ascendente. `people` inválido (no entero positivo) → 400 `InvalidPeopleCountError`. Responde 200 con `RestaurantTable[]`. |
| `POST` | `/restaurants/:restaurantId/tables/:id/occupy` | `authenticate` + `authorize(['cliente'])` | Ocupa una mesa libre: cambia su estado a `'ocupada'` y responde 200 con la mesa. Si la mesa no existe o no pertenece al restaurante → 404 `TableNotFoundError`; si no está `libre` → 400 `TableNotAvailableError`. |

Reglas de validación (400 con `AppError`): `number` obligatorio entero positivo (`TableNumberRequiredError` si falta o no es entero positivo); `number` duplicado dentro del mismo restaurante (`DuplicatedTableNumberError`); `capacity` entero positivo (`InvalidTableCapacityError`); `description` opcional, se guarda `null` si no se envía; `status` se normaliza con `trim().toLowerCase()` (`libre`, `ocupada`, `reservada`) y lanza `InvalidTableStatusError` si no es válido. Todas las operaciones con `:restaurantId` exigen que la mesa pertenezca a ese restaurante (404 si no).

Pedido: `POST /api/v1/orders` acepta `tableId: string | null` como hasta ahora; `web-clientes` enviará el `id` de la mesa seleccionada en lugar de `null`. `GET /api/v1/orders/active?restaurantId=` ya expone `tableId` para que los empleados relacionen pedidos y mesas ocupadas.

## Tareas

### Contratos compartidos

- [x] Fijar el contrato descrito arriba (rutas, roles, JSON de `RestaurantTable`, códigos de error) como bloqueante: `api` y `web-clientes` deben implementarlo sin desviarse; cualquier cambio exige actualizar primero este plan. `[~2 min]`

### api

- [x] Añadir en `packages/api/src/config/database.ts` la tabla `restaurant_tables` (`id TEXT PRIMARY KEY`, `restaurant_id TEXT NOT NULL` FK a `restaurants(id)`, `number INTEGER NOT NULL`, `description TEXT`, `capacity INTEGER NOT NULL`, `status TEXT NOT NULL DEFAULT 'libre'`, `created_at`, `updated_at`, `UNIQUE(restaurant_id, number)`). `[~8 min]`
- [x] Crear `packages/api/src/models/table.model.ts` con `TableStatusType`, `VALID_TABLE_STATUSES`, `RestaurantTable` y `normalizeTableStatus()`. `[~5 min]`
- [x] Añadir en `packages/api/src/errors/DomainErrors.ts` los errores `TableNotFoundError`, `TableNumberRequiredError`, `DuplicatedTableNumberError`, `InvalidTableCapacityError`, `InvalidTableStatusError`, `InvalidPeopleCountError` y `TableNotAvailableError`; incluir `TableNotFoundError` en `NOT_FOUND_ERRORS` de `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts`. `[~5 min]`
- [x] Crear `packages/api/src/repositories/table.repository.ts` con la interfaz `TableRepository` (`findById`, `findByRestaurantId`, `findByRestaurantIdAndNumber`, `findAvailableByRestaurant(restaurantId, people?)`, `save`, `delete`) y `SqliteTableRepository` con alias `snake_case → camelCase` en SQL y `mapToTable()`. `[~10 min]`
- [x] Crear `packages/api/src/repositories/mocks/MockTableRepository.ts` implementando `TableRepository` en memoria como el resto de mocks. `[~5 min]`
- [x] Crear `packages/api/src/services/table.service.ts` con `create`, `update`, `delete`, `findById(restaurantId, id)`, `findByRestaurantId`, `findAvailableByRestaurant(restaurantId, people?)`, `updateStatus(restaurantId, id, status)` y `occupy(restaurantId, id)`, concentrando validaciones en `buildTable()` y comprobando pertenencia al restaurante y unicidad de `number`. `[~10 min]`
- [x] Crear `packages/api/src/controllers/table.controller.ts` con métodos para CRUD, cambio de estado, ocupación y listado público disponible, delegando errores con `next(error)` y exponiendo `toJSON()` con los campos del contrato. `[~8 min]`
- [x] Crear `packages/api/src/routes/table.routes.ts` (`Router({ mergeParams: true })`, cableado DI en el fichero y middlewares `authenticate`/`authorize` según contrato) y `packages/api/src/routes/table.public.routes.ts` (solo `GET /`), y montarlos en `packages/api/src/app.ts` bajo `/api/v1/restaurants/:restaurantId/tables` y `/api/v1/public/restaurants/:restaurantId/tables`. `[~8 min]`
- [x] Añadir `ensureTable()` idempotente en `packages/api/src/scripts/seed.ts` y sembrar mesas variadas (libres, ocupada y reservada, con capacidades distintas) en `rest-1` y `rest-2`; asociar el pedido de ejemplo de `rest-1` a una mesa sembrada de esa lista. `[~8 min]`
- [x] Crear `packages/api/src/services/table.service.test.ts` cubriendo validaciones de creación, número duplicado, actualización/borrado inexistente, cambio de estado válido/inválido, `occupy` sobre mesa libre y sobre mesa no libre, filtrado por capacidad y `people` inválido. `[~10 min]`
- [x] Crear `packages/api/src/repositories/table.repository.test.ts` contra SQLite `:memory:` cubriendo guardar/leer/actualizar/borrar, filtrado por restaurante y estado/capacidad, y unicidad `(restaurant_id, number)`. `[~8 min]`
- [x] Verificación de `api`: `npm test` `[~5 min]`

### web-clientes

- [ ] Crear `packages/web-clientes/src/app/core/models/table.model.ts` con `RestaurantTable` (`id`, `restaurantId`, `number`, `description`, `capacity`, `status` y fechas) y `TableStatus = 'libre' | 'ocupada' | 'reservada'`. `[~3 min]`
- [ ] Crear `packages/web-clientes/src/app/core/services/table.service.ts` inyectando `HttpClient` y `API_URL`, con `getAvailable(restaurantId, people)` (`GET /public/restaurants/:restaurantId/tables?people=`) y `occupy(restaurantId, tableId)` (`POST /restaurants/:restaurantId/tables/:id/occupy`). `[~5 min]`
- [ ] Ampliar `packages/web-clientes/src/app/core/store/cart.store.ts` con `tableId` (signal de solo lectura `tableId`, método `setTableId(id)` y `selectedTableId` en el resultado de `createOrder`), limpiando `tableId` en `clear()` y cuando cambia de restaurante al añadir un plato. `[~5 min]`
- [ ] Crear `packages/web-clientes/src/app/features/tables/table-selection.component.ts` con dos pasos: formulario de número de personas (entero ≥ 1) que carga mesas libres mediante `TableService.getAvailable`, y listado de mesas disponibles (número, descripción y capacidad) con selección y botón «Continuar»; al continuar llama a `occupy()`, guarda la mesa en `CartStore.setTableId()` y navega a `/restaurants/:id`. Mostrar errores con `.alert-error` y el caso de mesas no disponibles con mensaje claro y opción de volver a buscar. `[~10 min]`
- [ ] Registrar en `packages/web-clientes/src/app/app.routes.ts` la ruta `restaurants/:id/tables` (antes de `restaurants/:id`) apuntando a `TableSelectionComponent` y cambiar en `features/restaurants/restaurant-list.component.ts` el enlace de cada tarjeta a `/restaurants/:id/tables`; añadir a `app.config.ts` los iconos nuevos de Lucide si el componente los usa. `[~5 min]`
- [ ] Actualizar `packages/web-clientes/src/app/core/services/order.service.ts` para que `createOrder()` acepte el `tableId` seleccionado (pasándolo en el body en vez de `null`) y `features/cart/cart.component.ts` para enviar `cartStore.tableId()`; si no hay `tableId`, redirigir a la pantalla de selección de mesa del restaurante del carrito. `[~5 min]`
- [ ] Mostrar en `features/menu/restaurant-menu.component.ts` la mesa seleccionada si existe (indicador y enlace para cambiarla volviendo a `/restaurants/:id/tables`) y mantener el flujo de añadir platos sin cambios. `[~5 min]`
- [ ] Verificación de `web-clientes`: `npm run build -w @resttek/web-clientes` `[~5 min]`

### Integración

- [ ] Verificación global: `npm test` y `npm run build -w @resttek/web-clientes` `[~5 min]`
- [ ] Con el esquema cambiado, borrar `packages/api/resttek.db` y ejecutar `npm run seed`; comprobar que crea las mesas y se puede repetir sin errores ni duplicados. `[~5 min]`
- [ ] Arrancar `npm run dev:api` y `npm run dev:clientes` y hacer el flujo manual completo con `cliente1@resttek.com`: elegir restaurante, indicar personas, ver solo mesas libres con capacidad suficiente, seleccionar una, continuar (la mesa pasa a `ocupada`), añadir plato, confirmar pedido y verificar en `GET /api/v1/orders/:id` que `tableId` es el de la mesa y en `GET /api/v1/orders/active?restaurantId=rest-1` que el pedido aparece con esa mesa. `[~10 min]`

## Criterios de aceptación

- [ ] `POST /api/v1/restaurants/rest-1/tables` con token de `admin@resttek.com` crea una mesa y devuelve 201 con `{ id, restaurantId, number, description, capacity, status, createdAt, updatedAt }`; repetir `number` en el mismo restaurante devuelve 400 `DuplicatedTableNumberError`.
- [ ] `POST`, `PUT`, `DELETE` de `/api/v1/restaurants/:restaurantId/tables` devuelven 403 con un token de rol `cliente` o `camarero`, y funcionan con `admin`; `GET` de la misma ruta devuelve 200 con roles `admin`, `manager`, `camarero` y `cocinero`.
- [ ] `PUT` o `DELETE` sobre una mesa inexistente o de otro restaurante devuelve 404 `TableNotFoundError`; un estado fuera de `libre`, `ocupada`, `reservada` devuelve 400 `InvalidTableStatusError`.
- [ ] `PATCH /api/v1/restaurants/rest-1/tables/:id/status` con token de `camarero1@resttek.com` cambia el estado y devuelve 200; con rol `cocinero` o `cliente` devuelve 403.
- [ ] `GET /api/v1/public/restaurants/rest-1/tables?people=4` devuelve solo mesas con `status: "libre"` y `capacity >= 4`, ordenadas por capacidad y número ascendentes; `?people=0` o `?people=abc` devuelve 400 `InvalidPeopleCountError`.
- [ ] `POST /api/v1/restaurants/rest-1/tables/:id/occupy` con token de `cliente1@resttek.com` sobre una mesa libre devuelve 200 con `status: "ocupada"`; repetirlo sobre una mesa ya ocupada devuelve 400 `TableNotAvailableError`.
- [ ] Desde `web-clientes`, al pulsar un restaurante se abre la pantalla de selección de mesa; tras indicar personas y elegir una mesa libre válida, «Continuar» ocupa la mesa, navega a la carta y el pedido confirmado se guarda con ese `tableId` (comprobable en `GET /api/v1/orders/:id`).
- [ ] Si la mesa deja de estar libre entre la consulta y «Continuar», la pantalla muestra el error y permite recargar mesas disponibles sin romper la navegación.
- [ ] `npm run build -w @resttek/web-clientes` termina sin errores.
- [ ] `npm run seed` tras borrar `packages/api/resttek.db` crea las mesas de prueba y puede ejecutarse dos veces seguidas sin duplicarlas.
- [ ] `npm test` pasa sin regresiones.

## Decisiones y dudas abiertas

### Decisiones tomadas por el agente

- **Estilo por capas y no hexagonal**: el dominio de mesas sigue el patrón de `restaurant`/`dish`/`ingredient`/`order` (`models`, `repositories`, `services`, `controllers`, `routes`) con cableado DI en las rutas; descartado el estilo de `employee` porque el proyecto lo reserva solo para el contexto `employee`.
- **Tabla `restaurant_tables` y `number` entero único por restaurante**: se evita el nombre `tables` por su cercanía a la palabra reservada SQL `TABLE`, y se garantiza que no haya dos mesas con el mismo número en un restaurante con `UNIQUE(restaurant_id, number)`. Descartado permitir números de texto o duplicados.
- **Sin FK en `orders.table_id`**: el esquema actual y el pedido de ejemplo del seed usan `table_id` libre; añadir una FK obligaría a cambiar el contrato de pedidos existente y a migrar datos. Se mantiene `tableId` como texto opcional y `web-clientes` pasa a rellenarlo con el id real de la mesa.
- **Endpoint específico `POST .../tables/:id/occupy` para el cliente**: evita dar al rol `cliente` permiso para poner cualquier estado (`reservada`, `libre`) y garantiza la transición solo desde `libre` a `ocupada`. Descartado usar `PATCH status` desde `web-clientes` o un endpoint público sin autenticación.
- **`GET /public/.../tables` filtra por `capacity >= people`**: si hay 4 personas, cualquier mesa de 4 o más plazas es válida; se ordena de menor a mayor capacidad para ofrecer primero la opción más ajustada. Descartado exigir capacidad exacta.
- **Selección de mesa en ruta nueva `/restaurants/:id/tables` y mesa guardada en `CartStore`**: `CartStore` ya concentra el estado del pedido (restaurante e items) y es el lugar natural para el `tableId` hasta `confirmOrder()`; la carta mantiene su URL `/restaurants/:id` y el enlace del listado apunta a la selección. Descartado crear otro store o pasar el `tableId` solo por query param.
- **`web-admin` y `web-empleados` fuera del plan**: la petición acota la planificación a `api` y `web-clientes`; la API sí incluye la lectura de mesas y el cambio de estado para empleados y el CRUD completo para administración, de modo que las apps de gestión puedan consumirlo después.
- **Sin tests de Angular ni de integración HTTP**: no existen en el repositorio y añadirlos excede el alcance; el build de `web-clientes` y la prueba manual de integración son la verificación del frontend.

### Decisiones sobre las dudas planteadas

1. **Estado de mesas (`PATCH .../status`)**: solo `admin`, `manager` y `camarero`; `cocinero` no cambia estados de mesa.
2. **Liberación de la mesa**: manual. La mesa se queda libre cuando un empleado cambia su estado a `libre`; al entregar o cancelar un pedido no se libera automáticamente.
3. **CRUD de mesas**: solo `admin`, tal como indica la issue.
4. **`tableId` en pedidos**: opcional en la API; obligatorio en el flujo de `web-clientes` (el carrito redirige a seleccionar mesa si falta).

