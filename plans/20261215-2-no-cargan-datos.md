---
fecha: 2026-12-15
issue: 2
tipo: bug
titulo: "No cargan los datos"
proyectos: [web-admin]
estado: aprobado
origen: "índice en scripts/issues.json (título 'No cargan los datos')"
plantilla: .opencode/skills/plan-feature/assets/template.md
---

# No cargan los datos

## Objetivo

Hacer que las vistas de ingredientes y platos de `web-admin` recarguen sus datos cada vez que cambia el `:restaurantId` de la URL, de modo que al navegar de un restaurante a otro se muestre la información del restaurante seleccionado y nunca la del anterior.

**Síntoma actual:** estando en la pestaña de ingredientes del restaurante 1 y pulsando en ingredientes del restaurante 2 en la barra lateral, la URL cambia a `/restaurants/2/ingredients`, pero la pantalla sigue mostrando los ingredientes del restaurante 1. Ocurre lo mismo con los platos.

**Pasos de reproducción:**

1. Arrancar API y `web-admin` y entrar como `admin@resttek.com` / `admin@resttek.com`.
2. Ir a `/restaurants/1/ingredients` (restaurante 1) y comprobar que se listan sus ingredientes.
3. En la barra lateral, desplegar el restaurante 2 y pulsar **Ingredientes**.
4. Observar que la URL es `/restaurants/2/ingredients` pero la tabla sigue mostrando los ingredientes del restaurante 1 y no se lanza la petición a la API del restaurante 2.
5. Repetir el mismo flujo con **Platos** (`/restaurants/1/dishes` → `/restaurants/2/dishes`).

## Alcance de la implementación

**Dentro:**

- `packages/web-admin/src/app/features/ingredients/pages/ingredient-list/ingredient-list.component.ts`: dejar de leer el parámetro con `snapshot` y reaccionar a los cambios del parámetro padre.
- `packages/web-admin/src/app/features/dishes/pages/dish-list/dish-list.component.ts`: mismo cambio que en ingredientes.
- `packages/web-admin/src/app/features/ingredients/store/ingredient.store.ts`: usar `_currentRestaurantId` para descartar respuestas obsoletas de un restaurante anterior y limpiar la lista al cambiar de restaurante.
- `packages/web-admin/src/app/features/dishes/store/dish.store.ts`: añadir control del restaurante activo y la misma protección frente a respuestas obsoletas.
- Aplicar el mismo patrón en:
  - `packages/web-admin/src/app/features/employees/pages/employee-list/employee-list.component.ts`
  - `packages/web-admin/src/app/features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.ts`
  - `packages/web-admin/src/app/features/ingredients/pages/ingredient-form/ingredient-form.component.ts`
  - `packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.ts`
  - `packages/web-admin/src/app/features/employees/pages/employee-form/employee-form.component.ts`

**Fuera:**

- No se modifica la API ni ningún endpoint.
- No se tocan `web-empleados`, `web-clientes` ni `web-shared`.
- No se cambia la configuración global del router (`withComponentInputBinding`, `paramsInheritanceStrategy`, etc.).
- No se implementa una `RouteReuseStrategy` personalizada.
- No se añade infraestructura de tests unitarios para `web-admin` (no existe actualmente).
- No se refactoriza el patrón general de stores ni se cambian los modelos/servicios.

## Contexto

- **Código implicado:**
  - Rutas: `packages/web-admin/src/app/app.routes.ts` (líneas 23-44). `restaurants/:restaurantId` es una ruta padre sin componente con hijas `dashboard`, `dishes`, `ingredients`, `employees`.
  - Navegación lateral: `packages/web-admin/src/app/core/layout/shell.component.html` (líneas 18-50). Los enlaces son `['/restaurants', r.id, 'ingredients']`, etc., y solo cambia el parámetro `:restaurantId`.
  - Lista de ingredientes: `packages/web-admin/src/app/features/ingredients/pages/ingredient-list/ingredient-list.component.ts` (líneas 19-24). Lee `this.route.parent?.snapshot.params['restaurantId']` en `ngOnInit`.
  - Lista de platos: `packages/web-admin/src/app/features/dishes/pages/dish-list/dish-list.component.ts` (líneas 19-24). Mismo patrón.
  - Lista de empleados: `packages/web-admin/src/app/features/employees/pages/employee-list/employee-list.component.ts` (líneas 18-23). Mismo patrón.
  - Dashboard de restaurante: `packages/web-admin/src/app/features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.ts` (líneas 20-24). Mismo patrón con `restaurantStore.getById`.
  - Formularios: `ingredient-form.component.ts` (líneas 45-54), `dish-form.component.ts` (líneas 63-76), `employee-form.component.ts` (líneas 39-42). Leen el parámetro en `ngOnInit` y no reaccionan a cambios.
  - Stores: `ingredient.store.ts` (líneas 10-31; `_currentRestaurantId` se asigna en la línea 20 pero no se usa), `dish.store.ts` (líneas 10-29; no tiene id de restaurante activo), `employee.store.ts` (líneas 31-42).
  - `BaseRouteReuseStrategy` de Angular reutiliza la instancia del componente cuando las rutas configuradas son idénticas y solo cambian parámetros, por lo que `ngOnInit` no se vuelve a ejecutar. El patrón recomendado por Angular es suscribirse a `ActivatedRoute.paramMap` (o al `paramMap` de la ruta padre) y limpiar con `takeUntilDestroyed`.
- **Convenciones aplicables:**
  - `AGENTS.md`: `web-admin` es feature-based con stores de signals que envuelven HTTP con `firstValueFrom`; Angular 21.2/21.1; sin `zone.js`; sin scripts de lint, typecheck, CI ni pre-commit.
  - `docs/arquitectura/arquitectura-frontend.md`: patrón Store con `loading`/`error`/datos; tras crear/actualizar se actualiza la lista en memoria; el enrutado usa lazy loading; `web-admin` usa `provideZonelessChangeDetection()`.
  - `web-shared` se consume desde el fuente; no se toca en este plan, así que no hace falta reiniciar por cambios en la librería.
- **Tests existentes:** no hay tests en `web-admin`. `npm test` ejecuta solo los tests Vitest de `@resttek/api` (listados en `packages/api/src/**/*.test.ts`); se usa como comprobación de no regresión.
- **Comandos y datos útiles:**
  - `npm run dev:api` (API en `http://localhost:3000`, health en `/health`).
  - `npm run dev:admin` (`http://localhost:4200`).
  - `npm run seed` (idempotente; datos de ejemplo de restaurantes 1 y 2).
  - Credencial admin: `admin@resttek.com` / `admin@resttek.com` (la contraseña es el email).
  - Verificación de compilación: `npm run build -w @resttek/web-admin` (salida en `dist/web-admin/browser/`).
  - Verificación de tests: `npm test`.
  - Reproducción manual: en `/restaurants/1/ingredients` pulsar ingredientes del restaurante 2 en la barra lateral y revisar la pestaña Network del navegador.

## Tareas

<!-- Cada checkbox debe poder completarse en 5-10 min, en orden de ejecución y con verbo en imperativo. -->

- [x] Actualizar `ingredient-list.component.ts` para suscribirse a `route.parent?.paramMap` con `takeUntilDestroyed(this.destroyRef)`, actualizar `restaurantId` y llamar a `store.loadByRestaurant(id)` en cada emisión, eliminando la lectura con `snapshot` en `ngOnInit`; importar `DestroyRef` y `takeUntilDestroyed` desde `@angular/core/rxjs-interop`. `[~10 min]`
- [x] Actualizar `dish-list.component.ts` con el mismo patrón de suscripción a `route.parent?.paramMap` y recarga de `DishStore`. `[~10 min]`
- [x] Proteger `IngredientStore.loadByRestaurant`: al iniciar la carga guardar `_currentRestaurantId`, limpiar `_ingredients` y `_error`, y aplicar `data`, `error` y `loading` solo si la respuesta corresponde al restaurante activo (descartar respuestas de peticiones anteriores). `[~10 min]`
- [x] Añadir la misma protección a `DishStore.loadByRestaurant` con un campo `_currentRestaurantId` y limpieza de `_dishes` al cambiar de restaurante. `[~10 min]`
- [x] Actualizar `employee-list.component.ts` para reaccionar a `route.parent?.paramMap` y recargar empleados al cambiar de restaurante. `[~10 min]`
- [x] Actualizar `restaurant-dashboard.component.ts` para reaccionar a `route.parent?.paramMap` y recalcular `restaurantName` cada vez que cambia el restaurante. `[~10 min]`
- [x] Actualizar `ingredient-form.component.ts` y `dish-form.component.ts` para reaccionar a cambios de `restaurantId` (recargar ingredientes/plato según corresponda y actualizar `listUrl`). `[~10 min]`
- [x] Actualizar `employee-form.component.ts` para reaccionar a cambios de `restaurantId` y actualizar `form.restaurantId` y `listUrl`. `[~5 min]`
- [x] Revisar manualmente que no queden lecturas con `snapshot.params['restaurantId']` en los componentes de `web-admin` incluidos en el alcance. `[~5 min]`
- [x] Verificación: `npm test`, `npm run build -w @resttek/web-admin` y prueba manual del flujo de reproducción. `[~10 min]`

## Criterios de aceptación

<!-- Objetivos comprobables: un comando o un paso manual concreto debe poder marcar cada checkbox. -->

- [x] Navegando de `/restaurants/1/ingredients` a `/restaurants/2/ingredients` desde la barra lateral se muestran los ingredientes del restaurante 2 (distintos de los del 1) y en Network aparece la petición `GET /api/v1/restaurants/2/ingredients` con respuesta 200.
- [x] Navegando de `/restaurants/1/dishes` a `/restaurants/2/dishes` desde la barra lateral se muestran los platos del restaurante 2 y en Network aparece `GET /api/v1/restaurants/2/dishes` con respuesta 200.
- [x] Volviendo del restaurante 2 al restaurante 1 en ambas pestañas se recargan de nuevo los datos correspondientes al restaurante 1.
- [x] Con la red ralentizada en DevTools, cambiar rápidamente de restaurante 1 a 2 en ingredientes/platos no deja finalmente datos del restaurante 1 en pantalla (las respuestas obsoletas se descartan).
- [x] Al cambiar de restaurante se actualizan también el título del dashboard, la lista de empleados y los formularios sin reutilizar el `restaurantId` anterior.
- [x] `npm run build -w @resttek/web-admin` termina sin errores.
- [x] `npm test` pasa sin regresiones.

## Decisiones y dudas abiertas

### Decisiones tomadas por el agente

- **Reaccionar a `route.parent?.paramMap` en vez de usar `snapshot`**: es el patrón idiomático de Angular cuando un componente se reutiliza al cambiar solo el parámetro de la ruta padre. Se descartó una `RouteReuseStrategy` personalizada porque afecta globalmente a la app y no resuelve componentes que asumen parámetros estáticos. También se descartó `withComponentInputBinding()` para no introducir un cambio global de configuración del router en un bug acotado.
- **Leer explícitamente `route.parent?.paramMap`**: aunque Angular 21 hereda parámetros de padres por defecto (`paramsInheritanceStrategy: 'always'`), usar la ruta padre explícita mantiene la intención actual del código (`route.parent?.snapshot.params`) y es más legible y robusto.
- **Proteger los stores frente a respuestas obsoletas**: además de recargar en el componente, se guarda el restaurante activo para no sobrescribir la lista con una respuesta lenta de un restaurante anterior. `IngredientStore` ya tenía `_currentRestaurantId` sin usar; se reutiliza. Alternativa descartada: confiar solo en el orden de las peticiones.
- **Verificación sin tests unitarios de frontend**: `web-admin` no tiene infraestructura de tests y el repositorio no tiene scripts de lint/typecheck/CI; se valida con build, `npm test` de la API y prueba manual descrita. Añadir Vitest al frontend queda fuera del alcance del bug.
- **Ampliar el arreglo a todas las vistas afectadas** (confirmado por el usuario): además de ingredientes y platos, se corrigen empleados, dashboard y los tres formularios, porque comparten la misma lectura estática del parámetro y el mismo fallo al cambiar de restaurante.
- **Limpiar la lista al iniciar la carga** (confirmado por el usuario): al cambiar de restaurante se vacía la lista anterior y se muestra el spinner, evitando que se vean datos de otro restaurante mientras llega la respuesta.

### Dudas abiertas

Ninguna.
