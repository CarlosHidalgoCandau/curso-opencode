# Auditoría OWASP Top 10 — API Resttek (`packages/api`)

- **Fecha:** 16/12/2026
- **Alcance:** `packages/api/src`, `packages/api/package.json`, `package.json` raíz, `package-lock.json` y documentación (`docs/`, `README.md`).
- **Metodología:** revisión estática del código (rutas, middlewares, casos de uso, repositorios, configuración), más `npm audit` / `npm outdated` para las dependencias.
- **Nota:** auditoría de solo lectura; no se modificó ningún archivo del proyecto. Los hallazgos que afectan a varias categorías se documentan en la categoría principal y se referencian desde las demás.

## Resumen ejecutivo

| Categoría | Estado | Hallazgos |
|---|---|---|
| A01 – Broken Access Control | **Hallazgos** | 4 (1 crítica, 3 altas) |
| A02 – Cryptographic Failures | **Hallazgos** | 2 (1 crítica, 1 baja) |
| A03 – Injection | **Sin hallazgos evidentes** | 0 |
| A04 – Insecure Design | **Hallazgos** | 5 (1 alta, 2 medias, 2 bajas) |
| A05 – Security Misconfiguration | **Hallazgos** | 5 (3 medias, 2 bajas) |
| A06 – Vulnerable and Outdated Components | **Hallazgos** | 5 (2 altas, 1 media, 2 bajas) |
| A07 – Identification and Authentication Failures | **Hallazgos** | 6 (1 crítica, 1 alta, 2 medias, 2 bajas) |
| A08 – Software and Data Integrity Failures | **Hallazgos** | 3 (1 crítica —ref. A07-1—, 1 media, 1 baja) |
| A09 – Security Logging and Monitoring Failures | **Hallazgos** | 3 (1 media, 2 bajas) |
| A10 – SSRF | **Sin hallazgos evidentes** | 0 |

### Priorización recomendada

1. **Inmediata (crítica):**
   - Eliminar el fallback del secreto JWT hardcodeado y hacer obligatoria/validada `JWT_SECRET` (A02-1 / A07-1 / A08-3). Rotar el secreto.
   - Restringir y controlar el cambio de estado de ítems de pedido (A01-2).
2. **Alta:**
   - Control de acceso en `GET /orders/active` y `GET /orders/:id` (A01-3, A01-4).
   - Aislar platos e ingredientes por `restaurantId` del usuario (A01-1).
   - Validar y limitar la creación de pedidos, con transacción (A04-1 / A08-1).
   - Añadir rate limiting/lockout en autenticación (A07-2).
   - Actualizar `express`/lockfile y `sqlite3` (A06-1, A06-2).
3. **Media:**
   - CORS con allowlist, carga real de configuración/dotenv (A05-1, A05-3).
   - Política de contraseñas (A04-3 / A07-3), JWT más corto/revocable (A07-4).
   - Máquina de estados de pedidos (A04-2), transacciones en pedidos y platos (A08-1).
   - Logging de eventos de seguridad y errores 5xx (A09-1) y actualización de dependencias de desarrollo (A06-5).
4. **Baja / endurecimiento:**
   - Enumeración de usuarios (A04-4 / A07-5), cabeceras de seguridad y `X-Powered-By` (A05-2), errores controlados en `OrderController` (A05-5 / A09-2), validación de paginación (A04-5), credenciales y logs del seed (A05-4 / A07-6 / A09-3), CI/SCA (A08-2), endurecimiento de verificación JWT (A02-2) y validación preventiva de `logoUrl` (A10).

---

## A01:2021 – Broken Access Control

**Estado: Hallazgos**

### A01-1. Acceso horizontal entre restaurantes en platos e ingredientes (IDOR)
- **Severidad:** Alta
- **Archivos y líneas:**
  - `packages/api/src/routes/dish.routes.ts:12-18`
  - `packages/api/src/controllers/dish.controller.ts:9-70`
  - `packages/api/src/services/dish.service.ts:48-82`
  - `packages/api/src/routes/ingredient.routes.ts:14-18`
  - `packages/api/src/controllers/ingredient.controller.ts:9-64`
- **Evidencia:**
  ```ts
  // dish.routes.ts:14-18
  router.post('/', authenticate, authorize(['admin', 'manager']), dishController.create)
  router.get('/', authenticate, authorize(['admin', 'manager', 'camarero', 'cocinero']), dishController.getAll)
  router.get('/:id', authenticate, authorize(['admin', 'manager', 'camarero', 'cocinero']), dishController.getById)
  router.put('/:id', authenticate, authorize(['admin', 'manager']), dishController.update)
  router.delete('/:id', authenticate, authorize(['admin', 'manager']), dishController.delete)
  ```
  ```ts
  // dish.controller.ts:28 y dish.service.ts:48-52
  const dishes = await this.dishService.findByRestaurantId(req.params.restaurantId as string)
  ...
  async update(id: string, input: UpdateDishInput): Promise<Dish> {
      const existing = await this.dishRepository.findById(id)
  ```
  Lo mismo ocurre en `ingredient.controller.ts:25,34,46,59`: usan el `restaurantId` de la URL o el `id` del recurso, sin compararlos con `req.user.restaurantId`.
- **Riesgo:** Un `manager` de `rest-1` puede crear platos en `rest-2`, o modificar/borrar platos de `rest-2` llamando a `/api/v1/restaurants/rest-1/dishes/:idDeRest2` (el servicio actualiza por `id` y conserva el `restaurantId` original). Un `camarero`/`cocinero` de `rest-1` puede leer platos e ingredientes de `rest-2`. El `:restaurantId` de la ruta es decorativo en `getById`/`update`/`delete`.
- **Remediación:** Verificar en cada operación (o en un middleware de ámbito) que, para roles distintos de `admin`, `req.user.restaurantId === req.params.restaurantId` y que el recurso pertenece a ese restaurante. Filtrar las consultas de actualización/borrado por `restaurant_id = ?` además de `id = ?`.

### A01-2. Cualquier usuario autenticado puede cambiar el estado de cualquier ítem de pedido
- **Severidad:** Crítica
- **Archivos y líneas:**
  - `packages/api/src/routes/order.routes.ts:18`
  - `packages/api/src/controllers/order.controller.ts:70-85`
  - `packages/api/src/services/order.service.ts:69-84`
- **Evidencia:**
  ```ts
  // order.routes.ts:18
  router.patch('/:orderId/items/:itemId/status', authenticate, orderController.updateItemStatus.bind(orderController))
  ```
  ```ts
  // order.service.ts:80-83
  const normalizedStatus = normalizeOrderStatus(status)
  item.status = normalizedStatus
  await this.orderRepository.updateItemStatus(orderId, itemId, normalizedStatus)
  ```
- **Riesgo:** No hay `authorize(...)` ni comprobación de rol, pertenencia del pedido al restaurante del empleado, ni que el cliente sea dueño del pedido. Como `POST /api/v1/auth/register` es público y crea cuentas `cliente` inmediatamente, un atacante anónimo puede registrarse, descubrir pedidos con `GET /orders/active?restaurantId=rest-1` (A01-3) y alterar el estado de cualquier ítem de cualquier pedido (por ejemplo, marcarlo como `entregado` o revertirlo a `pendiente`).
- **Remediación:** Restringir el endpoint a roles de sala/cocina (`admin`, `manager`, `camarero`, `cocinero`) y comprobar que el pedido pertenece a `req.user.restaurantId` (salvo `admin`). Validar además la transición de estado permitida (A04-2). Un `cliente` no debería poder modificar estados.

### A01-3. `GET /orders/active` expone los pedidos activos de cualquier restaurante a cualquier autenticado
- **Severidad:** Alta
- **Archivos y líneas:**
  - `packages/api/src/routes/order.routes.ts:15`
  - `packages/api/src/controllers/order.controller.ts:28-41`
- **Evidencia:**
  ```ts
  // order.routes.ts:15
  router.get('/active', authenticate, orderController.getActiveOrders.bind(orderController))
  // order.controller.ts:30-36
  const { restaurantId } = req.query
  if (!restaurantId || typeof restaurantId !== 'string') { ... }
  const orders = await this.orderService.listActive(restaurantId)
  ```
- **Riesgo:** El `restaurantId` viene de la query sin compararse con `req.user.restaurantId` ni exigir rol de empleado. Cualquier autenticado (incluido un `cliente` autorregistrado) puede leer pedidos activos de cualquier restaurante, incluidos `clientId`, `tableId`, notas de ítems y datos de platos.
- **Remediación:** Exigir `authorize(['admin', 'manager', 'camarero', 'cocinero'])` y, para no-admin, forzar/validar `restaurantId === req.user.restaurantId` (o ignorar la query y usar el del token).

### A01-4. `GET /orders/:id` sin control de propiedad ni de restaurante (IDOR)
- **Severidad:** Alta
- **Archivos y líneas:**
  - `packages/api/src/routes/order.routes.ts:17`
  - `packages/api/src/controllers/order.controller.ts:57-68`
  - `packages/api/src/services/order.service.ts:57-63`
- **Evidencia:**
  ```ts
  // order.service.ts:57-62
  async getById(orderId: string): Promise<Order> {
      const order = await this.orderRepository.findById(orderId)
      if (!order) throw new OrderNotFoundError()
      return order
  }
  ```
- **Riesgo:** Cualquier usuario autenticado con el ID de un pedido puede leerlo completo (cliente, mesa, notas, platos). No se comprueba `order.clientId === req.user.id` para clientes ni `order.restaurantId === req.user.restaurantId` para empleados.
- **Remediación:** Control de acceso en servicio/controlador: un `cliente` solo accede a pedidos con `clientId === req.user.id`; un empleado solo a los de su restaurante (salvo `admin`). Devolver 404/403 según política para no filtrar existencia.

**Buena práctica observada:** `GET /restaurants` filtra por rol/`restaurantId` del token (`restaurant.controller.ts:34-52`); las rutas de empleados exigen `admin`; `POST /orders` toma `clientId` del JWT y no del body (`order.controller.ts:10-11`); `POST /auth/register` fuerza `role: 'cliente'` y `restaurantId: null` (`RegisterClientUseCase.ts:40-48`).

---

## A02:2021 – Cryptographic Failures

**Estado: Hallazgos**

### A02-1. Secreto JWT hardcodeado como valor por defecto
- **Severidad:** Crítica
- **Archivos y líneas:**
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`
- **Evidencia:**
  ```ts
  // middlewares.ts:4
  const JWT_SECRET: string = process.env.JWT_SECRET || 'super-secret-resttek-key'
  // BcryptAuthService.ts:5
  const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-resttek-key'
  ```
- **Riesgo:** Si `JWT_SECRET` no está exportado en el entorno, la API firma y verifica tokens con un secreto público y conocido (presente en el repositorio). Cualquiera puede forjar un JWT con `{ id, role: 'admin', restaurantId: null }` y obtener acceso total. Además, `dotenv` está en `package.json` pero nunca se importa en `server.ts`/`app.ts`, por lo que un `.env` con `JWT_SECRET` no se carga y se usaría igualmente el fallback. El secreto está duplicado en dos módulos, con riesgo de divergencia.
- **Remediación:** Eliminar el fallback y abortar el arranque si `JWT_SECRET` falta o es débil (`if (!secret) throw`); centralizar la configuración en un único módulo; cargar el entorno explícitamente (`import 'dotenv/config'` o variables del orquestador); usar un secreto aleatorio de al menos 32 bytes. Rotar el secreto actual.
- **Referencias cruzadas:** A07-1, A08-3, A05-3.

### A02-2. Tokens JWT sin restricciones de verificación ni revocación; claims obsoletos
- **Severidad:** Baja
- **Archivos y líneas:**
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:24-26`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:17-19`
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:40-44`
- **Evidencia:**
  ```ts
  // middlewares.ts:25-26
  const decoded = jwt.verify(token, JWT_SECRET)
  req.user = decoded
  // BcryptAuthService.ts:18
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' })
  ```
- **Riesgo:** No se fijan `algorithms` (por ejemplo `['HS256']`) ni `issuer`/`audience`; el payload se tipa como `any` y no se comprueba que el empleado siga existiendo ni que su rol/restaurante no haya cambiado. Un empleado degradado o eliminado conserva privilegios hasta 8 horas. Impacto menor si el secreto es robusto; `none` y la confusión de algoritmos están mitigados por `jsonwebtoken` v9 con secreto simétrico.
- **Remediación:** Verificar con `{ algorithms: ['HS256'], issuer, audience }`, tipar el payload, reducir la vigencia o incluir versión de token/consulta de estado del usuario, y contemplar revocación (lista de revocación o `tokenVersion`). Ver también A07-4.

**Buenas prácticas observadas:** contraseñas con `bcrypt` y 10 rounds (`BcryptAuthService.ts:6,9-15`); los `password_hash` no se serializan en respuestas HTTP (`EmployeeController.ts:23-30,43-50,62-69`, `LoginUseCase.ts:46-56`); login devuelve el mismo `InvalidCredentialsError` para usuario inexistente y contraseña incorrecta (`LoginUseCase.ts:31-38`).

---

## A03:2021 – Injection

**Estado: Sin hallazgos evidentes**

- Todas las consultas SQL usan parámetros `?` con arrays de valores (por ejemplo `order.repository.ts:45-55,58-65,82-87,89-97,115-123,143-149`; `dish.repository.ts:33-36,42-46,56-77,80-89`; `ingredient.repository.ts:25-39,42-59`; `restaurant.repository.ts:26-54`; `SqliteEmployeeRepository.ts:8-24,42-66`).
- La única consulta dinámica, `SqliteEmployeeRepository.findAll` (`SqliteEmployeeRepository.ts:26-38`), solo concatena fragmentos fijos (`' WHERE role = ?'`, `' LIMIT ? OFFSET ?'`) y enlaza `role`, `limit` y `offset` como parámetros; no hay interpolación de entrada del usuario.
- No hay uso de `child_process`, `exec`, `eval` ni plantillas HTML en la API; las respuestas son JSON. No se encontraron vectores de inyección SQL, de comandos ni de plantillas.
- `Database.initialize()` activa `PRAGMA foreign_keys = ON` (`database.ts:31`).

---

## A04:2021 – Insecure Design

**Estado: Hallazgos**

### A04-1. Creación de pedidos sin validación de ítems/cantidades ni transacción
- **Severidad:** Alta
- **Archivos y líneas:**
  - `packages/api/src/controllers/order.controller.ts:7-26`
  - `packages/api/src/services/order.service.ts:21-51`
  - `packages/api/src/repositories/order.repository.ts:44-55`
- **Evidencia:**
  ```ts
  // order.service.ts:26-37
  const items: OrderItem[] = []
  for (const item of request.items) {
      for (let i = 0; i < item.quantity; i++) {
          items.push({ id: randomUUID(), dishId: item.dishId, quantity: 1, notes: item.notes, status: 'pendiente' })
      }
  }
  ```
  ```ts
  // order.repository.ts:45-55
  await this.db.run('INSERT INTO orders ...', [...])
  for (const item of order.items) {
      await this.db.run('INSERT INTO order_items ...', [...])
  }
  ```
- **Riesgo:** No se valida que `request.items` sea array no vacío ni que `quantity` sea entero positivo con límite razonable; un `quantity` enorme (por ejemplo `1000000`) genera un bucle y millones de `INSERT` secuenciales con un usuario autorregistrado, causando agotamiento de recursos/DoS. `quantity` negativa o `NaN` crea un pedido sin ítems. No se verifica que el restaurante exista ni que los `dishId` pertenezcan a ese restaurante o estén disponibles; se pueden pedir platos de otro restaurante o dejar un pedido huérfano al fallar un ítem, porque no hay transacción y el fallo de FK devuelve 500 tras insertar la cabecera. Tampoco se valida `tableId`.
- **Remediación:** Validar y sanear el DTO (`items` no vacío, `quantity` entero `>= 1` con tope, `tableId` acotado); comprobar restaurante y que cada plato pertenezca al restaurante y esté `available`; envolver la inserción de cabecera e ítems en una transacción SQLite (`BEGIN`/`COMMIT`/`ROLLBACK`). Aplicar el mismo criterio transaccional a `SqliteDishRepository.save` (`dish.repository.ts:56-78`). Ver A08-1.

### A04-2. Ausencia de máquina de estados en el ciclo de vida de los ítems de pedido
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/src/models/order.model.ts:3,29-35`
  - `packages/api/src/services/order.service.ts:69-84`
- **Evidencia:**
  ```ts
  const VALID_ORDER_STATUSES = ['pendiente', 'preparando', 'listo', 'entregado'] as const
  // order.service.ts:80
  const normalizedStatus = normalizeOrderStatus(status)
  ```
- **Riesgo:** Solo se valida que el estado pertenezca al enum, sin reglas de transición: se puede saltar de `pendiente` a `entregado`, o volver de `entregado` a `pendiente`, sin control de quién lo hace (agravado por A01-2). Permite manipular el flujo operativo y la lógica de pedidos activos (`findActiveByRestaurant` excluye solo `entregado`) y dificulta la auditoría.
- **Remediación:** Definir en el dominio transiciones permitidas y el rol que puede ejecutarlas (por ejemplo, cocina: `pendiente→preparando→listo`; sala: `listo→entregado`), rechazando retrocesos no autorizados y registrando auditoría de cambios.

### A04-3. Sin política de contraseñas ni protección frente a fuerza bruta
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:32-50`
  - `packages/api/src/contexts/employee/application/CreateEmployeeUseCase.ts:22-41`
  - `packages/api/src/contexts/employee/domain/Employee.ts:43-52`
  - `packages/api/src/app.ts:19-27` (sin rate limiting)
- **Evidencia:**
  ```ts
  // RegisterClientUseCase.ts:38
  const passwordHash = await this.authService.hashPassword(dto.password)
  // Employee.ts:50
  if (!props.passwordHash || props.passwordHash.trim() === '') { ... }
  ```
- **Riesgo:** Se aceptan contraseñas vacías o de un carácter (solo se comprueba que el hash resultante no esté vacío) y `POST /auth/login` no tiene limitación de intentos, bloqueo temporal ni retardo, permitiendo fuerza bruta/credential stuffing contra cuentas débiles (el seed usa el propio email como contraseña). La ausencia de rate limiting se detalla en A07-2.
- **Remediación:** Exigir longitud mínima (12+) y rechazar contraseñas vacías o iguales al email; añadir rate limiting por IP/cuenta en login y registro (por ejemplo `express-rate-limit`), con bloqueo progresivo y registro de intentos fallidos. Ver A07-2 y A07-3.

### A04-4. Enumeración de cuentas de usuario
- **Severidad:** Baja
- **Archivos y líneas:**
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:33-36`
  - `packages/api/src/contexts/employee/application/CreateEmployeeUseCase.ts:23-26`
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:29-38`
- **Evidencia:**
  ```ts
  // RegisterClientUseCase.ts:33-36
  const existingEmployee = await this.employeeRepo.findByEmail(dto.email)
  if (existingEmployee) { throw new DuplicatedEmailError() }
  // LoginUseCase.ts:31-33
  if (!employee) { throw new InvalidCredentialsError() }
  // solo si existe se ejecuta bcrypt.compare
  ```
- **Riesgo:** El registro devuelve un error explícito cuando el email ya existe, permitiendo comprobar si una cuenta está registrada; en login, el camino de usuario inexistente responde sin ejecutar `bcrypt.compare`, produciendo una diferencia de tiempos observable (enumeración por timing).
- **Remediación:** En registro, responder de forma genérica o con verificación por email sin revelar existencia; en login, ejecutar un hash ficticio equivalente cuando el usuario no exista para igualar tiempos, manteniendo el mismo mensaje de error. Ver A07-5.

### A04-5. Paginación de empleados sin validación de `limit`/`offset`
- **Severidad:** Baja
- **Archivos y líneas:**
  - `packages/api/src/controllers/employee/infrastructure/http/EmployeeController.ts:38-42`
- **Evidencia:**
  ```ts
  const limit = parseInt(req.query.limit as string) || 10
  const offset = parseInt(req.query.offset as string) || 0
  const employees = await this.employeeRepository.findAll(limit, offset, role)
  ```
- **Riesgo:** `?limit=-1` es un entero válido y truthy; en SQLite `LIMIT -1` significa sin límite, permitiendo extraer todo el listado saltándose la paginación. `?limit=999999999` también se acepta. Solo afecta a `admin`, por lo que el impacto es bajo.
- **Remediación:** Validar enteros positivos con rango máximo (por ejemplo 1–100) y devolver 400 si no son válidos.

---

## A05:2021 – Security Misconfiguration

**Estado: Hallazgos**

### A05-1. CORS completamente abierto
- **Severidad:** Media
- **Archivos y líneas:** `packages/api/src/app.ts:16`
- **Evidencia:**
  ```ts
  app.use(cors())
  ```
- **Riesgo:** `cors()` sin opciones emite `Access-Control-Allow-Origin: *` para cualquier origen, permitiendo que cualquier sitio web llame a la API y lea respuestas. Como la autenticación es `Authorization: Bearer` (el navegador no envía credenciales automáticamente), el riesgo es menor que con cookies, pero facilita el abuso desde páginas de terceros y la exfiltración si un token queda accesible en el cliente.
- **Remediación:** Configurar una lista blanca de orígenes por entorno (`origin: [...]`), limitar métodos/cabeceras necesarios y no usar `*` en producción.

### A05-2. Falta de cabeceras de seguridad y `X-Powered-By` expuesto
- **Severidad:** Baja
- **Archivos y líneas:** `packages/api/src/app.ts:14-17`
- **Evidencia:** No se usa `helmet` ni `app.disable('x-powered-by')`; el stack solo registra `cors()` y `express.json()`.
- **Riesgo:** Se expone `X-Powered-By: Express` y faltan cabeceras como `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy` (poco relevantes en una API JSON, pero parte del endurecimiento básico). No hay configuración TLS/HSTS en el servidor; en desarrollo queda detrás del proxy, pero debería documentarse/forzarse en producción.
- **Remediación:** Añadir `helmet()` y `app.disable('x-powered-by')`, y terminar TLS en el proxy con HSTS en producción.

### A05-3. `dotenv` presente pero no cargado; configuración dependiente de valores por defecto
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/package.json` (dependencia `dotenv`)
  - `packages/api/src/server.ts:1-20`
  - `packages/api/src/app.ts:1-35`
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`
- **Evidencia:** No existe ningún `import 'dotenv/config'` ni `dotenv.config()` en `packages/api/src`; `server.ts` lee `process.env.PORT || 3000` y los servicios usan el fallback de `JWT_SECRET`.
- **Riesgo:** Un `.env` con `JWT_SECRET` o `PORT` se ignora silenciosamente y la API arranca con la configuración insegura por defecto (enlazado con A02-1). Además, `app.listen(PORT)` escucha en todas las interfaces por defecto sin advertencia.
- **Remediación:** Cargar la configuración al inicio (`import 'dotenv/config'` lo antes posible en `server.ts`) o validar variables de entorno obligatorias con un esquema y fallar el arranque si faltan; documentar las variables necesarias.

### A05-4. Credenciales por defecto predecibles en el seed y documentadas
- **Severidad:** Media (en contexto de curso/demo; Crítica si se despliega tal cual en producción)
- **Archivos y líneas:**
  - `packages/api/src/scripts/seed.ts:54-99,186-197`
  - `README.md` (sección de credenciales de prueba)
- **Evidencia:**
  ```ts
  // seed.ts:61
  passwordHash: await authService.hashPassword('admin@resttek.com'),
  // seed.ts:90
  passwordHash: await authService.hashPassword(emp.email),
  ```
  Admin `admin@resttek.com / admin@resttek.com`; el resto de cuentas usan su email como contraseña.
- **Riesgo:** Si el seed se ejecuta en un entorno accesible, cualquiera con acceso al repositorio/README obtiene credenciales de `admin`. En el contexto del curso es intencionado y `resttek.db` está ignorado por git (no versionado), pero debe aislarse de producción.
- **Remediación:** Restringir el seed a entornos de desarrollo/test, usar contraseñas generadas o variables de entorno para el admin, y forzar cambio de contraseña en el primer acceso si se usa fuera del curso. Documentar que nunca debe ejecutarse en producción. Ver A07-6 y A09-3.

### A05-5. Fuga de mensajes de error internos en `OrderController`
- **Severidad:** Baja
- **Archivos y líneas:** `packages/api/src/controllers/order.controller.ts:19-24`
- **Evidencia:**
  ```ts
  } catch (error) {
      if (error instanceof Error) {
          res.status(400).json({ error: error.message })
      } else {
          res.status(500).json({ error: 'Internal Server Error' })
      }
  }
  ```
- **Riesgo:** En `createOrder` se devuelve `error.message` de cualquier excepción como 400, lo que puede exponer detalles internos de SQLite (errores de restricción, SQL), de `bcrypt` o de validaciones internas, además de clasificar erróneamente fallos del servidor como 400. El `errorHandler` general sí devuelve un 500 genérico sin stack (`errorHandler.ts:32`).
- **Remediación:** Delegar en `errorHandler` (`next(error)`) o mapear solo errores de dominio conocidos a 400 con mensajes controlados, registrando el detalle en el servidor. Unificar el tratamiento de `OrderNotFoundError` entre `GET /orders/:id` (404) y `PATCH` (400). Ver A09-2.

---

## A06:2021 – Vulnerable and Outdated Components

**Estado: Hallazgos**

> Consulta `npm audit` / `npm outdated` realizada el 16/12/2026 con acceso a red (datos de npm/OSV).

### A06-1. `sqlite3@5.1.7` con dependencias transitivas críticas/altas en instalación y build
- **Severidad:** Alta *(criticidad nominal de los advisories; explotación limitada al proceso de instalación/compilación, no directamente por peticiones HTTP)*.
- **Archivos y líneas:**
  - `packages/api/package.json:17` (`"sqlite3": "^5.1.7"`)
  - `package-lock.json:10455` (`sqlite3@5.1.7`)
  - `package-lock.json:10629` (`tar@6.2.1`)
  - `package-lock.json:8548` (`node-gyp@8.4.1`, dependencia opcional)
  - `package-lock.json:5629` y siguientes de la cadena transitiva de `node-gyp`
- **Evidencia:**
  ```json
  // package.json
  "sqlite3": "^5.1.7"

  // package-lock.json
  "node_modules/sqlite3": { "version": "5.1.7", "hasInstallScript": true }
  "node_modules/tar": { "version": "6.2.1", "deprecated": "Old versions of tar are not supported, and contain widely publicized security vulnerabilities..." }
  ```
  `npm audit --omit=dev -w @resttek/api` reporta 16 vulnerabilidades en el árbol de producción (2 críticas, 6 altas, 6 moderadas, 2 bajas), incluyendo:
  - `tar@6.2.1`: path traversal, symlink/hardlink escape, DoS de descompresión y escritura arbitraria (`GHSA-23hp-3jrh-7fpw`, `GHSA-34x7-hfp2-rc4v`, etc.).
  - `node-gyp@8.4.1` (alto), `cacache@15.3.0` (alto), `glob@7.2.3` (moderado), `brace-expansion@1.1.13` (alto), `semver@7.7.4` (moderado), etc.
- **Riesgo:** Los advisories de `tar`/`node-gyp` se explotan manipulando archivos comprimidos o el proceso de descarga/compilación de dependencias. En este proyecto `tar` no se invoca en tiempo de ejecución, pero sí durante `npm install`/`npm ci` y en cualquier pipeline que construya la imagen: riesgo real de cadena de suministro e integridad del entorno de build.
- **Remediación:** Actualizar `sqlite3` a `6.0.1` o superior (major; `npm outdated` indica `5.1.7` → `6.0.1`) y regenerar el lockfile. Si no se puede migrar de major, evaluar `better-sqlite3` o actualizar/override de la cadena `tar`/`node-gyp` a versiones parcheadas. Revisar `npm audit --omit=dev` en CI y usar `npm ci` con lockfile íntegro.

### A06-2. `express@5.2.1` y `body-parser@2.2.2` con vulnerabilidad de DoS alcanzable desde HTTP
- **Severidad:** Alta
- **Archivos y líneas:**
  - `packages/api/package.json:15` (`"express": "^5.2.1"`)
  - `package-lock.json:6796` (`express@5.2.1`)
  - `package-lock.json:5629` (`body-parser@2.2.2`)
  - `packages/api/src/app.ts:17` (`app.use(express.json())`)
- **Evidencia:**
  ```ts
  // app.ts
  app.use(express.json())
  ```
  `npm outdated` indica `express` `5.2.1` → `5.3.0`. `npm audit` reporta para `body-parser@2.2.2`:
  - **Alta:** `GHSA-27r3-jxmh-p828`, DoS por trailing bytes tras un cuerpo comprimido (`body-parser >=2.0.0 <2.4.0`).
  - **Baja:** `GHSA-v422-hmwv-36x6`, `limit` inválido que desactiva la aplicación del límite.
- **Riesgo:** `express.json()` usa `body-parser` por defecto y admite cuerpos comprimidos (`Content-Encoding: gzip/deflate/br`). Las rutas públicas (`/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/public/...`) no requieren autenticación, por lo que un atacante puede intentar agotar CPU/memoria con peticiones malformadas o comprimidas. El advisory alto está corregido en `body-parser` 2.4.0 y `express` 5.3.0 ya permite resolver versiones superiores de sus dependencias.
- **Remediación:** Actualizar a `express@5.3.0` y regenerar el lockfile para resolver `body-parser >=2.4.0`, `qs` y `proxy-addr` parcheados. Añadir además `limit` explícito a `express.json()` y, si no se necesitan cuerpos comprimidos, restringir/validar `Content-Encoding`.

### A06-3. `qs@6.15.0` desactualizado y vulnerable, aunque con baja alcanzabilidad actual
- **Severidad:** Baja en este contexto *(el advisory de npm es moderado)*
- **Archivos y líneas:**
  - `package-lock.json:9721` (`qs@6.15.0`)
  - `packages/api/src/app.ts:17` (solo se usa `express.json()`)
  - `node_modules/express/lib/application.js:97` (query parser por defecto `simple`)
- **Evidencia:**
  ```text
  qs@6.15.0 — advisories:
  - GHSA-4mjr-xmp4-gh2g (DoS via Attacker Controlled isBuffer)
  - GHSA-x5fp-wj9c-mxmx (array-limit bypass)
  - GHSA-q8mj-m7cp-5q26 / GHSA-6pq8-jhm2-2vcw (stringify)
  ```
- **Riesgo:** Express 5 usa por defecto el parser de query `simple` (no `qs`) y la app no monta `express.urlencoded()`, por lo que la superficie de exposición actual es muy limitada. El problema se materializaría si se habilita `query parser: 'extended'` o se usa `urlencoded`. Se recomienda actualizar igualmente de forma preventiva.
- **Remediación:** Actualizar `express`/lockfile para resolver `qs >=6.16.1` (según el rango corregido indicado por npm audit) o añadir un override en el `package.json` raíz si es necesario.

### A06-4. `proxy-addr@2.0.7` con advisory crítica de suplantación de IP, no explotable con la configuración actual
- **Severidad:** Baja en este contexto *(advisory crítica `GHSA-jqcg-44mw-7w3h`)*
- **Archivos y líneas:**
  - `package-lock.json:9698` (`proxy-addr@2.0.7`)
  - `packages/api/src/app.ts` (no se configura `trust proxy`)
  - Código de la API: no se usa `req.ip` ni `req.ips` para decisiones de seguridad
- **Evidencia:**
  ```json
  "node_modules/proxy-addr": { "version": "2.0.7" }
  ```
  Advisory: `proxy-addr` vulnerable a IP spoofing vía trust subnet IPv4-mapped IPv6 (`>=1.1.0 <2.0.8`).
- **Riesgo:** Aunque el componente sea vulnerable, actualmente la API no confía en proxies (`trust proxy` por defecto es `false`) ni usa la IP del cliente para autorización, rate limiting o auditoría. El riesgo sería alto si se introdujeran esas funcionalidades sin actualizar.
- **Remediación:** Actualizar `express`/lockfile para resolver `proxy-addr >=2.0.8` y, cuando se configure `trust proxy`, hacerlo solo con proxies explícitamente confiables.

### A06-5. Dependencias de desarrollo vulnerables (`vitest@3.2.4`, `vite@7.3.1`, `tinypool@1.1.1`, `form-data@4.0.5`, `esbuild@0.27.4`)
- **Severidad:** Media *(afecta al entorno de desarrollo/CI, no al runtime de producción si los devDependencies no se despliegan)*
- **Archivos y líneas:**
  - `packages/api/package.json:19-30`
  - `package-lock.json:11314` (`vitest@3.2.4`)
  - `package-lock.json:11196` (`vite@7.3.1`)
  - `package-lock.json:10721` (`tinypool@1.1.1`)
  - `package-lock.json:6934` (`form-data@4.0.5`, vía `supertest@7.2.2` → `superagent@10.3.0`)
  - `package-lock.json:6663` (`esbuild@0.27.4`, vía `tsx` y `vite`)
- **Evidencia:** `npm audit` reporta para la API:
  - `vitest@3.2.4` crítico: `GHSA-5xrq-8626-4rwp` (UI server: lectura/ejecución arbitraria de archivos si está escuchando), `@vitest/mocker` moderado (`GHSA-82fw-gwwq-j7c9`, `GHSA-qxg6-89mg-rqv8`).
  - `tinypool@1.1.1` crítico: prototype pollution → RCE (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`).
  - `vite@7.3.1` alto: path traversal / arbitrary file read en dev server (`GHSA-p9ff-h696-f583`, `GHSA-v2wj-q39q-566r`, etc.).
  - `form-data@4.0.5` alto: CRLF injection (`GHSA-hmw2-7cc7-3qxx`).
  - `esbuild@0.27.4` bajo: lectura arbitraria en dev server Windows (`GHSA-g7r4-m6w7-qqqr`).
- **Riesgo:** Si se ejecutan tests con UI/dev server expuestos en red, o si un atacante controla entradas procesadas por estas herramientas en CI, puede haber lectura de archivos o ejecución de código en el entorno de desarrollo/CI. No afecta a la API desplegada si no se despliegan `node_modules` de desarrollo.
- **Remediación:** Actualizar `vitest` (el rango actual `^3.1.1` no soluciona todas las advisories; se requiere al menos `>=4.1.11`, o la versión estable actual), `tsx`, `supertest` y regenerar lockfile. Ejecutar `npm audit --include=dev` en CI y no exponer servidores de desarrollo/UI de tests fuera de localhost.

**Buenas prácticas observadas:** `package-lock.json` versión 3 con hashes `integrity`; workspaces y `npm ci` permiten instalación reproducible; `resttek.db` y `.env*` están en `.gitignore` y no versionados; `jsonwebtoken@9.0.3` y `bcrypt@6.0.0` sin advisories conocidas en la consulta.

---

## A07:2021 – Identification and Authentication Failures

**Estado: Hallazgos**

### A07-1. Secreto JWT por defecto hardcodeado y `dotenv` nunca cargado
- **Severidad:** Crítica
- **Archivos y líneas:**
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`
  - `packages/api/package.json:14` (`dotenv` declarado pero no importado en ningún archivo)
  - `packages/api/src/server.ts:1-20` (no hay carga de `.env` ni validación de configuración)
- **Evidencia:** El fallback `process.env.JWT_SECRET || 'super-secret-resttek-key'` aparece en ambos módulos; no existe ninguna importación de `dotenv` en `packages/api/src`;
  ```ts
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' })
  ```
- **Riesgo:** Si `JWT_SECRET` no está definido en el entorno, la API usa silenciosamente una clave pública conocida. Cualquier atacante puede firmar un JWT válido con `role: "admin"`, `id` y `restaurantId` arbitrarios y acceder a todos los endpoints protegidos, incluida la creación de empleados/restaurantes. El fallback no falla al arrancar, por lo que el despliegue puede quedar vulnerable sin aviso. Que `dotenv` no se importe aumenta la probabilidad de que `.env` no se aplique.
- **Remediación:** Eliminar el valor por defecto y abortar el arranque si `JWT_SECRET` no existe, está vacío o tiene longitud insuficiente (p. ej. >=32 bytes aleatorios). Cargar la configuración explícitamente (`import 'dotenv/config'` o `node --env-file`) en un único módulo compartido. Rotar el secreto actual y fijar `jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience })`.
- **Referencias cruzadas:** A02-1, A05-3, A08-3.

### A07-2. Ausencia de rate limiting, bloqueo por intentos fallidos o protección contra fuerza bruta
- **Severidad:** Alta
- **Archivos y líneas:**
  - `packages/api/src/app.ts:16-27` (no hay middleware de rate limiting)
  - `packages/api/src/contexts/employee/infrastructure/http/auth.routes.ts:6-7`
  - `packages/api/src/contexts/employee/infrastructure/http/AuthController.ts:11-38`
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:28-38`
- **Evidencia:**
  ```ts
  // auth.routes.ts
  router.post('/login', authController.login)
  router.post('/register', authController.register)
  ```
  No existe `express-rate-limit`, contador de intentos fallidos, lockout temporal, retardo progresivo ni CAPTCHA en ningún punto del código.
- **Riesgo:** Fuerza bruta o credential stuffing ilimitado contra `/api/v1/auth/login` y abuso de `/register`. Además cada intento con email existente ejecuta `bcrypt.compare` con coste 10, lo que permite agotar CPU con peticiones concurrentes. No hay mecanismo que detecte o frene estos ataques.
- **Remediación:** Aplicar rate limiting específico por IP y por cuenta/email en `/auth/login` y `/auth/register` (p. ej. `express-rate-limit`), con límites más estrictos para fallos; añadir backoff/lockout progresivo y alertas. Valorar CAPTCHA o verificación por email si el registro es público. Configurar `trust proxy` solo con proxies confiables si se despliega detrás de uno.

### A07-3. Política de contraseñas inexistente; se aceptan contraseñas vacías o muy débiles
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/src/contexts/employee/infrastructure/http/AuthController.ts:28-33`
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:32-48`
  - `packages/api/src/contexts/employee/application/CreateEmployeeUseCase.ts:22-38`
  - `packages/api/src/contexts/employee/domain/Employee.ts:50-52`
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:6-10`
- **Evidencia:**
  ```ts
  // RegisterClientUseCase.ts:38
  const passwordHash = await this.authService.hashPassword(dto.password)
  // Employee.ts:50-52
  if (!props.passwordHash || props.passwordHash.trim() === '') {
      throw new PasswordHashRequiredError()
  }
  ```
  No se valida tipo, longitud mínima, complejidad ni lista de contraseñas comunes antes de hashear. Verificado en ejecución: `bcrypt.hash('', 10)` se completa correctamente y `bcrypt.compare('', hash)` devuelve `true`; si `password` es `undefined` o no es string, bcrypt lanza un error que acaba en 500.
- **Riesgo:** Los usuarios pueden registrarse con contraseña vacía o de un carácter, facilitando compromiso de cuentas. La validación solo se hace sobre el hash resultante, no sobre la contraseña original. `CreateEmployeeUseCase` también permite contraseñas débiles al crear empleados.
- **Remediación:** Validar en los casos de uso (o en un value object `Password`) que la contraseña sea string, tenga longitud mínima razonable (p. ej. 8–12 caracteres), no supere 72 bytes por la limitación de bcrypt y no esté en listas de contraseñas comunes; devolver 400 con error de dominio en lugar de 500. Aplicar la misma política en registro de cliente y alta de empleados.

### A07-4. JWT de 8 horas sin revocación ni revalidación de rol/estado del usuario
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:17-19`
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:40-44`
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:52-56`
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:24-27`
- **Evidencia:**
  ```ts
  // BcryptAuthService.ts:17-19
  generateToken(payload: any): string {
      return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' })
  }
  // middlewares.ts:24-27
  const decoded = jwt.verify(token, JWT_SECRET)
  req.user = decoded
  next()
  ```
  El token incluye `id`, `role` y `restaurantId`; `authenticate` no consulta la base de datos ni comprueba `tokenVersion`/`jti`. No existe endpoint de logout/revocación.
- **Riesgo:** Un token robado sigue siendo válido hasta 8 horas, incluso si el usuario cambia de contraseña, es eliminado o cambia de rol/restaurante. El middleware confía en el rol y `restaurantId` congelados en el token, pudiendo conservar privilegios antiguos.
- **Remediación:** Reducir la vida del access token (p. ej. 15–30 min) e introducir refresh tokens rotativos; o implementar `tokenVersion`/lista de revocación en BD y comprobarla en `authenticate`. Revalidar rol/estado del usuario en operaciones sensibles y soportar invalidación en logout/cambio de contraseña.

### A07-5. Enumeración de usuarios mediante mensaje de registro y diferencia de tiempos en login
- **Severidad:** Baja
- **Archivos y líneas:**
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:29-37`
  - `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:33-36`
  - `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts:25-28`
  - `packages/api/src/errors/DomainErrors.ts:39-43`
- **Evidencia:**
  ```ts
  // LoginUseCase.ts:29-37
  const employee = await this.employeeRepository.findByEmail(dto.email)
  if (!employee) {
      throw new InvalidCredentialsError()
  }
  const isValid = await this.authService.comparePasswords(dto.passwordRaw, employee.passwordHash)
  ```
  ```ts
  // RegisterClientUseCase.ts:33-36
  const existingEmployee = await this.employeeRepo.findByEmail(dto.email)
  if (existingEmployee) {
      throw new DuplicatedEmailError() // "El email ya está en uso"
  }
  ```
- **Riesgo:** El registro devuelve un error explícito cuando el email ya existe, confirmando cuentas registradas. En login el mensaje es genérico (buena práctica), pero si el email no existe se responde inmediatamente sin ejecutar bcrypt, mientras que si existe se ejecuta `bcrypt.compare`; la diferencia temporal permite distinguir emails válidos.
- **Remediación:** En registro, devolver una respuesta genérica uniforme (o requerir verificación por email sin revelar existencia). En login, ejecutar una comparación bcrypt ficticia contra un hash dummy cuando el usuario no exista para homogeneizar tiempos, y aplicar rate limiting.

### A07-6. Credenciales predecibles en el script de seed (contraseña = email, incluido admin)
- **Severidad:** Baja *(contexto de curso/demo; riesgo alto si el seed se usa en producción)*
- **Archivos y líneas:**
  - `packages/api/src/scripts/seed.ts:54-66`
  - `packages/api/src/scripts/seed.ts:83-98`
  - `packages/api/src/scripts/seed.ts:185-197`
- **Evidencia:**
  ```ts
  // seed.ts:56-66
  const adminEmployee = Employee.create({
      ...
      email: 'admin@resttek.com',
      passwordHash: await authService.hashPassword('admin@resttek.com'),
      role: 'admin',
      ...
  })
  console.log('Admin created: admin@resttek.com / admin@resttek.com')

  // seed.ts:90
  passwordHash: await authService.hashPassword(emp.email)
  ```
- **Riesgo:** Cualquiera que conozca el repositorio conoce las credenciales de administrador. Aunque el proyecto lo documenta como dato de prueba del curso, desplegar una BD sembrada así permitiría compromiso inmediato de la cuenta admin. Además las credenciales se imprimen en claro.
- **Remediación:** Mantener el seed solo para desarrollo local; para entornos no locales generar contraseñas aleatorias o exigir variable de entorno y forzar cambio en el primer login. No imprimir contraseñas en logs (ver A09-3).

**Buenas prácticas observadas:** contraseñas con `bcrypt` y salt aleatorio (10 rounds); auto-registro fuerza `role: 'cliente'` y `restaurantId: null` (`RegisterClientUseCase.ts:46-47`); el value object `Role` valida roles permitidos (`Role.ts:5-19`); fallos de login devuelven el mismo mensaje `InvalidCredentialsError` (`DomainErrors.ts:33-37`); JWT con expiración explícita (`expiresIn: '8h'`) y rutas sensibles con `authenticate` + `authorize`.

---

## A08:2021 – Software and Data Integrity Failures

**Estado: Hallazgos**

### A08-1. Escrituras multirregistro sin transacción en pedidos y platos
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/src/repositories/order.repository.ts:44-56`
  - `packages/api/src/repositories/dish.repository.ts:56-78`
  - `packages/api/src/config/database.ts:31` (`PRAGMA foreign_keys = ON`)
  - `packages/api/src/services/order.service.ts:26-48`
- **Evidencia:**
  ```ts
  // order.repository.ts:44-55
  async create(order: Order): Promise<void> {
      await this.db.run(
          'INSERT INTO orders (id, restaurant_id, table_id, client_id, created_at) VALUES (?, ?, ?, ?, ?)',
          [order.id, order.restaurantId, order.tableId, order.clientId, order.createdAt.toISOString()]
      )

      for (const item of order.items) {
          await this.db.run(
              'INSERT INTO order_items (id, order_id, dish_id, quantity, notes, status) VALUES (?, ?, ?, ?, ?, ?)',
              [item.id, order.id, item.dishId, item.quantity, item.notes, item.status]
          )
      }
  }
  ```
  ```ts
  // dish.repository.ts:71-77
  await this.db.run('DELETE FROM dish_ingredients WHERE dish_id = ?', [dish.id])
  for (const ingredient of dish.ingredients) {
      await this.db.run(
          'INSERT INTO dish_ingredients (dish_id, ingredient_id, quantity) VALUES (?, ?, ?, ?)',
          [dish.id, ingredient.ingredientId, ingredient.quantity]
      )
  }
  ```
- **Riesgo:** Cada escritura es un `db.run` independiente y no hay `BEGIN`/`COMMIT`/`ROLLBACK`. En pedidos, un usuario autenticado puede enviar un `dishId` inexistente en uno de los ítems: el `INSERT INTO orders` ya ha quedado persistido y, al fallar la FK de `order_items`, se devuelve error pero queda una orden huérfana (y posibles ítems previos ya insertados). En platos, un fallo de FK en `dish_ingredients` deja el plato modificado con ingredientes parcialmente borrados/insertados. Degrada la integridad de los datos y permite acumular registros inconsistentes.
- **Remediación:** Envolver las operaciones multirregistro en una transacción SQLite (`BEGIN IMMEDIATE`/`COMMIT` con `ROLLBACK` en `catch`), o exponer métodos transaccionales en `Database`. Validar previamente la existencia de `dishId`/`ingredientId` y su pertenencia al restaurante antes de insertar. Ver A04-1.

### A08-2. Ausencia de controles automatizados de integridad/SCA en CI y de verificación de dependencias
- **Severidad:** Baja *(debilidad de proceso; contribuye directamente a A06)*
- **Archivos y líneas:**
  - Repositorio: no existe `.github/workflows` ni configuración de CI (verificado)
  - `package.json:8-20`: scripts solo `dev:*`, `test`, `seed`, `format`; sin lint/typecheck/audit
  - `AGENTS.md`: indica explícitamente que no hay scripts de lint, typecheck, CI ni pre-commit
- **Evidencia:**
  ```json
  // package.json raíz
  "scripts": {
    "dev:api": "npm run dev -w @resttek/api",
    ...
    "test": "npm run test -w @resttek/api",
    "seed": "npm run seed -w @resttek/api",
    "format": "prettier --write .",
    "format:check": "prettier --check ."
  }
  ```
- **Riesgo:** Las vulnerabilidades de A06 no se detectan automáticamente antes de integrar ni se verifica de forma sistemática la integridad del lockfile, la ejecución de tests o el tipado en un pipeline. Facilita la introducción de dependencias vulnerables o cambios que rompan garantías de seguridad.
- **Remediación:** Añadir CI que ejecute `npm ci`, `npm audit --omit=dev`, tests y typecheck/lint; usar Dependabot/Renovate para actualizaciones; evitar scripts de instalación no auditados y proteger ramas/artefactos de build.

### A08-3. Referencia cruzada: secreto JWT hardcodeado afecta a la integridad de tokens firmados
- **Severidad:** Crítica *(ya detallado en A02-1 / A07-1; se referencia aquí porque compromete la integridad de los datos de autenticación/tokens firmados)*
- **Archivos y líneas:** `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:4`, `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:5`
- **Evidencia:** `process.env.JWT_SECRET || 'super-secret-resttek-key'`
- **Riesgo:** Con el secreto por defecto, la firma del JWT no garantiza integridad ni autenticidad: cualquiera puede fabricar payloads con rol/ID arbitrarios.
- **Remediación:** La indicada en A07-1 (secreto obligatorio, aleatorio, único y validado al arranque).

**Buenas prácticas observadas:** no hay deserialización insegura (no se usa `JSON.parse` sobre datos no confiables fuera del parser JSON de Express, ni `eval`, `new Function`, `child_process`, `vm` ni carga dinámica de módulos); `clientId` en pedidos se toma de `req.user.id` (JWT) y no del body (`order.controller.ts:9-15`); el registro de clientes ignora cualquier `role` enviado por el cliente y fija `cliente`; `package-lock.json` versionado con hashes `integrity`; `resttek.db` y `.env*` fuera de git; identificadores generados con `crypto.randomUUID()`.

---

## A09:2021 – Security Logging and Monitoring Failures

**Estado: Hallazgos**

### A09-1. Ausencia total de logging de eventos de seguridad y de errores 5xx
- **Severidad:** Media
- **Archivos y líneas:**
  - `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts:10-41` (401/403 sin log)
  - `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts:15-32` (no registra errores, ni siquiera 500)
  - `packages/api/src/contexts/employee/application/LoginUseCase.ts:29-38` (fallos de login sin log)
  - `packages/api/src/contexts/employee/infrastructure/http/AuthController.ts:11-20`
  - `packages/api/src/server.ts:9-15` (solo `console.log` de arranque)
  - `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts` (sin eventos de autenticación)
- **Evidencia:**
  ```ts
  // middlewares.ts:12-14
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Unauthorized: No token provided' })
      return
  }
  // middlewares.ts:35-37
  if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient permissions' })
      return
  }
  // errorHandler.ts:32
  res.status(500).json({ error: 'InternalServerError', message: 'Something went wrong' })
  ```
  No hay librería de logging (`morgan`, `pino`, `winston`, etc.), ni registro de `req`, usuario, IP, ruta, timestamp o `correlationId`; no hay alertas ni auditoría de accesos/cambios de rol/creación de empleados.
- **Riesgo:** Es imposible detectar o investigar fuerza bruta (combinado con A07-2), intentos con tokens inválidos, accesos denegados, creación de empleados/restaurantes, errores internos repetidos o abuso de endpoints. Los 500 se silencian y desaparecen sin rastro, dificultando la respuesta a incidentes y el monitoreo.
- **Remediación:** Integrar un logger estructurado (pino/winston) con niveles y correlación de peticiones. Registrar eventos de seguridad: login exitoso/fallido (sin contraseña, con email enmascarado/IP), registro, 401/403, cambios de rol/estado, accesos a datos sensibles y todos los 5xx con stack en servidor. Enviar a un sistema centralizado con alertas (SIEM) y nunca registrar secretos, tokens ni contraseñas.

### A09-2. `OrderController` devuelve `error.message` interno y silencia errores sin pasar por el manejador central
- **Severidad:** Baja
- **Archivos y líneas:**
  - `packages/api/src/controllers/order.controller.ts:19-25`
  - `packages/api/src/controllers/order.controller.ts:38-40,52-54,61-66,78-83`
- **Evidencia:**
  ```ts
  // order.controller.ts:19-24
  } catch (error) {
      if (error instanceof Error) {
          res.status(400).json({ error: error.message })
      } else {
          res.status(500).json({ error: 'Internal Server Error' })
      }
  }
  ```
  En `getActiveOrders`, `getMyOrders`, `getById` y `updateItemStatus` también se captura `error` y se responde 500/400 sin `next(error)` y sin registrar el fallo.
- **Riesgo:** Cualquier `Error` (incluidos errores de SQLite como violaciones de FK o TypeError de validación) se devuelve al cliente como 400 con el mensaje interno, pudiendo filtrar detalles de implementación/esquema. Además, al no delegar en `errorHandler` ni registrar, los errores quedan invisibles para monitoreo.
- **Remediación:** Centralizar todos los errores con `next(error)` en el `errorHandler`, traducir errores de infraestructura a errores de dominio/HTTP genéricos (400/409/500) y registrar siempre el error completo solo en servidor. No exponer `error.message` de errores no controlados. Ver A05-5.

### A09-3. Credenciales en claro en los logs del script de seed
- **Severidad:** Baja *(script de desarrollo; riesgo si sus logs se capturan en CI/máquinas compartidas)*
- **Archivos y líneas:**
  - `packages/api/src/scripts/seed.ts:66`
  - `packages/api/src/scripts/seed.ts:95`
  - `packages/api/src/scripts/seed.ts:185-197`
- **Evidencia:**
  ```ts
  console.log('Admin created: admin@resttek.com / admin@resttek.com')
  console.log(`${emp.role} created: ${emp.email} / ${emp.email}`)
  ...
  console.log('  Admin: admin@resttek.com / admin@resttek.com')
  ```
- **Riesgo:** Las contraseñas del admin y empleados se escriben en stdout, quedando almacenables en logs de terminal, CI, contenedores o ficheros de histórico. Combinado con credenciales predecibles (A07-6), amplía la exposición.
- **Remediación:** No imprimir contraseñas en logs; mostrar solo emails/roles y, si se necesita, indicar que la contraseña es la definida por configuración o el fixture documentado.

**Buenas prácticas observadas:** `errorHandler` responde con un mensaje genérico (`Something went wrong`) para errores no controlados y no devuelve stack traces al cliente (`errorHandler.ts:32`), aunque debería registrarlo en servidor; el login devuelve un mensaje genérico de credenciales inválidas, evitando fuga por mensaje (la fuga por tiempo se reporta en A07-5); los errores de dominio se traducen a códigos HTTP coherentes mediante `AppError`.

---

## A10:2021 – Server-Side Request Forgery (SSRF)

**Estado: Sin hallazgos evidentes**

### Evidencia revisada
- No existe ninguna llamada saliente HTTP en `packages/api/src`: búsqueda de `fetch`, `axios`, `http.request`, `https.request`, `http.get`, `https.get`, `node-fetch`, `got`, `request` sin resultados en código fuente.
- La API solo usa Express para rutas entrantes, SQLite local (`sqlite3`) para persistencia, y `bcrypt`, `jsonwebtoken` y `crypto` para autenticación/identificadores.
- El único campo tipo URL es `logoUrl`, recibido desde el body en `restaurant.controller.ts:17` y `:72`, almacenado en `restaurant.service.ts:131` y persistido/consultado desde `restaurant.repository.ts`. **No se realiza ninguna petición ni validación/resolución de esa URL en el servidor**; se devuelve tal cual al cliente. Por tanto, no hay un flujo SSRF actual.
- Los advisories de `ip-address` que aparecen en `npm audit` pertenecen a dependencias de desarrollo de Angular CLI (`express-rate-limit`/`@modelcontextprotocol/sdk` vía `@angular/cli`), no al runtime de `@resttek/api`, y no existe código de peticiones salientes en la API que pudiera verse afectado.

### Riesgo residual / recomendación preventiva
Aunque hoy no es explotable como SSRF, `logoUrl` se acepta sin validar esquema, host ni IP. Si en el futuro se añade una funcionalidad que descargue logos, genere miniaturas, haga webhooks o proxy de imágenes, podría convertirse en SSRF. Recomendación: validar `logoUrl` como URL `https://` (o data URI controlada), rechazar esquemas no permitidos, resolver y bloquear rangos privados/loopback/link-local/metadata, deshabilitar redirecciones automáticas y usar listas de hosts permitidos si se implementa cualquier petición saliente.

---

## Notas de consolidación

- **Secreto JWT hardcodeado:** presente en A02-1, A07-1 y A08-3 (mismo hallazgo crítico; remediación única en A07-1/A02-1).
- **Política de contraseñas y fuerza bruta:** A04-3 y A07-2/A07-3 (diseño de autenticación; ambas perspectivas).
- **Enumeración de usuarios:** A04-4 y A07-5.
- **Credenciales de seed y logs en claro:** A05-4, A07-6 y A09-3.
- **Transacciones ausentes en pedidos/platos:** A04-1 y A08-1.
- **Fuga de `error.message` y falta de delegación en `errorHandler`:** A05-5 y A09-2.
- **JWT sin restricciones de verificación/revocación:** A02-2 y A07-4.
