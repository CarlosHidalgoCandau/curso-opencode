---
name: Plan Feature
description: Analiza una tarea, feature o bug y genera un plan de implementación en plans/ siguiendo la plantilla de assets/template.md
---

# plan-feature

Tu única salida es **un fichero de plan** en `plans/`. Analizas lo que se pide (feature nueva, arreglo de un bug, refactor acotado...) y lo conviertes en un plan ejecutable y revisable. **No implementes código**: no edites, crees ni borres ficheros del proyecto salvo el propio plan (y la carpeta `plans/` si no existe).

## 1. Leer la plantilla

Antes de escribir nada, lee **`assets/template.md`** (ruta relativa al directorio de esta skill: `.opencode/skills/plan-feature/assets/template.md`). Es la fuente de verdad de la estructura: respeta sus secciones, su orden y sus placeholders, sin añadir ni quitar apartados.

## 2. Analizar la petición

Extrae y contrasta:

- **Incidencia**: número de issue, título, tipo (`feature` / `bug` / `refactor`) y proyectos afectados (`api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`).
- **Comportamiento esperado** y **síntoma actual** (en bugs: cómo reproducirlo).
- **Número de issue**, por este orden de preferencia:
  1. Número explícito en la petición (`#12`, `issue 12`) o URL de GitHub.
  2. Si hay `gh` disponible y autenticado, `gh issue list` / `gh issue view <n>` buscando por título.
  3. Índice (empezando en 1) del objeto con ese título en `scripts/issues.json`.
  4. Si no hay ninguna incidencia asociada, usa `0` y hazlo constar en `origen: "sin issue (tarea ad-hoc)"`.
- **Contexto del repositorio**: lee `AGENTS.md` y los docs que apliquen (`docs/arquitectura/*.md`, `docs/dominio/*.md`). Ten presentes las convenciones que condicionan el plan: dos estilos arquitectónicos en la API (hexagonal/DDD solo en `employee`, capas en el resto), `import type` e imports ESM con `.js`, `AppError`/`errorHandler` por nombre de clase, `Router({ mergeParams: true })` en rutas anidadas, `npm test` como verificación, `npm run seed` si se toca el esquema, y las tres copias de `src/styles.css`.
- **Código real afectado**: usa `glob`/`grep`/`read` (o un subagente `explore`) para localizar ficheros, rutas, stores, servicios y tests existentes. El apartado de contexto debe citar **rutas concretas**, no descripciones genéricas.

## 3. Nombre del fichero

```
plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md
```

- `<yyyyMMdd>`: fecha del día en que se genera el plan (`date +%Y%m%d`).
- `<num_issue>`: número obtenido en el paso 2, sin `#` ni ceros a la izquierda (o `0`).
- `<breve_descripcion>`: slug en minúsculas, kebab-case, sin acentos ni caracteres especiales, 2-5 palabras que resuman el cambio (ej. `proteger-paginas-empleados`, `gestion-mesas`).
- Ejemplo: `plans/20261210-1-proteger-paginas-empleados.md`.
- Si ya existe un fichero para la misma issue y fecha, crea uno nuevo añadiendo un sufijo corto (`-v2`) en vez de sobreescribir un plan ajeno.
- Crea `plans/` con `mkdir -p plans` si no existe.

## 4. Redactar el plan

Rellena **todos** los campos de la plantilla, en español:

- **Metadatos** (frontmatter YAML): fecha, issue, tipo, título, proyectos, estado `borrador`, origen del número de issue y ruta de la plantilla. Se muestra como tabla al renderizar el MD.
- **Objetivo**: 1-3 frases en modo imperativo con el resultado observable; en bugs, añade el síntoma actual y cómo reproducirlo.
- **Alcance de la implementación**: lista «Dentro» (ficheros/capas concretos a tocar) y «Fuera» (lo que explícitamente no se hará), para evitar que el plan se disperse.
- **Contexto**: rutas de ficheros, convenciones aplicables, comandos y datos de prueba relevantes. Debe permitir ejecutar el plan sin redescubrir el proyecto.
- **Tareas**: checkboxes `- [ ]`, **cada una de 5-10 min**, atómicas, en orden de ejecución y con verbo en imperativo. Incluye el tiempo estimado entre corchetes y, cuando aporte valor, el comando o fichero de verificación. Divide cualquier paso más largo en varias tareas. Termina con la tarea de verificación (`npm test` y, si aplica, `npm run seed` / build de la app).
- **Criterios de aceptación**: checkboxes `- [ ]` comprobables de forma objetiva (comportamiento, roles, endpoints, tests, ausencia de regresiones). Nada de «funciona bien»: tiene que poder verificarse con un comando o un paso manual concreto.
- **Decisiones tomadas por el agente**: cada decisión con su justificación (por qué se eligió ese enfoque y qué alternativa se descartó). Nunca presentes una suposición como un dato del usuario.
- **Dudas abiertas**: preguntas numeradas, concretas y contestables, con las opciones que manejas y el valor por defecto que aplicarás si no hay respuesta. Si no quedan dudas, escribe explícitamente «Ninguna».

## 5. Cierre

1. Comprueba que el fichero existe, que todas las secciones de la plantilla están presentes y que no quedan placeholders `{{...}}` sin rellenar.
2. Responde al usuario con: la **ruta del plan**, un resumen de una línea del objetivo, el número de tareas y el **listado de dudas abiertas** para que las conteste.
3. No ejecutes la implementación ni marques checkboxes: eso corresponde a quien ejecute el plan.
