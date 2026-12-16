---
name: Plan Feature
description: Busca y lee la issue con GitHub CLI (gh), genera el plan en plans/ siguiendo assets/template.md, lo publica como comentario en la issue y separa las tareas por aplicación para poder implementarlas en paralelo
---

# plan-feature

Tu salida es **un fichero de plan** en `plans/` **publicado como comentario en la issue de GitHub que lo origina**. Analizas lo que se pide (feature nueva, arreglo de un bug, refactor acotado...) y lo conviertes en un plan ejecutable y revisable. **No implementes código**: no edites, crees ni borres ficheros del proyecto salvo el propio plan, la carpeta `plans/` si no existe y el comentario de la issue. Tampoco crees, cierres, etiquetes ni asignes issues.

## 1. Localizar y leer la issue con gh

La issue es obligatoria: sin issue no hay plan. Comprueba primero que GitHub CLI está disponible y autenticado, y resuelve el repositorio actual:

```bash
gh auth status
REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
```

Si `gh` no está instalado, no está autenticado o el checkout no apunta a un repositorio de GitHub, **para y avisa al usuario**: no inventes un número de issue ni caigas a `scripts/issues.json` u otras fuentes.

Obtén el número de issue por este orden:

1. Número explícito en la petición (`#12`, `issue 12`) o URL de GitHub.
2. Búsqueda por texto: `gh issue list --state open --search "<términos de la petición>" --json number,title,state,url --limit 20`. Contrasta título y cuerpo; no te quedes con la primera coincidencia si no encaja.
3. Si hay varias candidatas o ninguna, pregunta con la tool `question` (una opción por issue, con su URL) y espera respuesta. Nunca elijas la issue por tu cuenta.

Cuando tengas el número, léela entera:

```bash
gh issue view <n> --json number,title,body,state,url,labels,comments
```

- El **título y el cuerpo** son la fuente principal de la petición. Los comentarios pueden contener aclaraciones y decisiones: respétalos.
- Si un comentario ya contiene un plan (`<!-- resttek:plan`), avisa al usuario y pregunta si debe regenerarlo; al publicar se actualizará ese mismo comentario en vez de duplicarlo.
- Si la issue está cerrada, pregunta antes de continuar.
- Anota `state`, `url` y las etiquetas: condicionan el tipo (`feature` / `bug` / `refactor`) y el campo `origen` del plan.

## 2. Leer la plantilla

Antes de escribir nada, lee **`assets/template.md`** (ruta relativa al directorio de esta skill: `.opencode/skills/plan-feature/assets/template.md`). Es la fuente de verdad de la estructura: respeta sus secciones, su orden y sus placeholders, sin añadir ni quitar apartados.

## 3. Analizar la petición

Extrae y contrasta:

- **Incidencia**: número, título, tipo (`feature` / `bug` / `refactor`), URL y proyectos afectados (`api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`).
- **Comportamiento esperado** y **síntoma actual** (en bugs: cómo reproducirlo, según la issue).
- **Contexto del repositorio**: lee `AGENTS.md` y los docs que apliquen (`docs/arquitectura/*.md`, `docs/dominio/*.md`). Ten presentes las convenciones que condicionan el plan: dos estilos arquitectónicos en la API (hexagonal/DDD solo en `employee`, capas en el resto), `import type` e imports ESM con `.js`, `AppError`/`errorHandler` por nombre de clase, `Router({ mergeParams: true })` en rutas anidadas, `npm test` como verificación, `npm run seed` si se toca el esquema, y las tres copias de `src/styles.css`.
- **Código real afectado**: usa `glob`/`grep`/`read` (o un subagente `explore`) para localizar ficheros, rutas, stores, servicios y tests existentes. El apartado de contexto debe citar **rutas concretas**, no descripciones genéricas.
- **Aplicaciones implicadas**: decide la lista cerrada de proyectos tocados. Es la que usará `implement-plan` para repartir el trabajo y la que debe aparecer en `proyectos`.

## 4. Nombre del fichero

```
plans/<yyyyMMdd>-<num_issue>-<breve_descripcion>.md
```

- `<yyyyMMdd>`: fecha del día en que se genera el plan (`date +%Y%m%d`).
- `<num_issue>`: el número leído de GitHub, sin `#` ni ceros a la izquierda.
- `<breve_descripcion>`: slug en minúsculas, kebab-case, sin acentos ni caracteres especiales, 2-5 palabras que resuman el cambio (ej. `proteger-paginas-empleados`, `gestion-mesas`).
- Ejemplo: `plans/20261210-1-proteger-paginas-empleados.md`.
- Si ya existe un fichero para la misma issue y fecha, crea uno nuevo añadiendo un sufijo corto (`-v2`) en vez de sobreescribir un plan ajeno.
- Crea `plans/` con `mkdir -p plans` si no existe.

## 5. Redactar el plan

Rellena **todos** los campos de la plantilla, en español:

- **Metadatos** (frontmatter YAML): fecha, issue, tipo, título, proyectos, estado `borrador`, origen (URL de la issue) y ruta de la plantilla. Se muestra como tabla al renderizar el MD.
- **Objetivo**: 1-3 frases en modo imperativo con el resultado observable; en bugs, añade el síntoma actual y cómo reproducirlo.
- **Alcance de la implementación**: lista «Dentro» (ficheros/capas concretos a tocar) y «Fuera» (lo que explícitamente no se hará), para evitar que el plan se disperse.
- **Contexto**: rutas de ficheros, convenciones aplicables, comandos y datos de prueba relevantes. Debe permitir ejecutar el plan sin redescubrir el proyecto.
- **Criterios de aceptación**: checkboxes `- [ ]` comprobables de forma objetiva (comportamiento, roles, endpoints, tests, ausencia de regresiones). Nada de «funciona bien»: tiene que poder verificarse con un comando o un paso manual concreto.
- **Decisiones tomadas por el agente**: cada decisión con su justificación (por qué se eligió ese enfoque y qué alternativa se descartó). Nunca presentes una suposición como un dato del usuario.
- **Dudas abiertas**: preguntas numeradas, concretas y contestables, con las opciones que manejas y el valor por defecto que aplicarás si no hay respuesta. Si no quedan dudas, escribe explícitamente «Ninguna».

### Tareas separadas por aplicación

Las tareas se agrupan por aplicación **siempre que el plan afecte a más de un proyecto**, para que `implement-plan` pueda repartirlas entre agentes que trabajen en paralelo, cada uno en su propio worktree:

- Usa una sección `### <proyecto>` por cada aplicación afectada (`### api`, `### web-admin`, `### web-empleados`, `### web-clientes`, `### web-shared`), en el orden de ejecución que tenga sentido.
- Cada grupo debe ser **autónomo**: sus tareas solo tocan ficheros de esa aplicación y no dependen de que otro grupo esté terminado para poder compilar y pasar sus propios tests.
- Si hay dependencias entre aplicaciones (un tipo compartido, un endpoint nuevo que consume el frontend, un cambio en `web-shared`), decláralas antes en `### Contratos compartidos` y considera ese bloque **bloqueante**: el resto de grupos puede implementarse en paralelo solo si respeta el contrato descrito (firma, ruta, formato). Deja escrito el contrato exacto en el plan.
- Cada grupo termina con su propia verificación (`npm test` para `api`, `npm run build -w @resttek/<app>` para los frontends, etcétera).
- Añade un grupo final `### Integración` con la verificación global (`npm test`, builds de las apps afectadas, `npm run seed` si se tocó el esquema) y lo que solo tenga sentido comprobar con todo junto.
- Si el plan afecta a una sola aplicación, deja una única sección con la lista plana de tareas y elimina las demás.
- Cada checkbox debe completarse en 5-10 min, ser atómico, llevar verbo en imperativo y el tiempo estimado entre corchetes (`[~N min]`). Divide cualquier paso más largo en varias tareas.

## 6. Publicar el plan como comentario en la issue

El comentario es la fuente de verdad para `implement-plan`, así que publícalo íntegro y sin recortes:

1. La **primera línea** del comentario debe ser el marcador, con la ruta del fichero relativa a la raíz del repo:

   ```
   <!-- resttek:plan file=plans/20261210-1-proteger-paginas-empleados.md -->
   ```

2. Debajo va el **contenido completo del fichero**, frontmatter incluido, para que `implement-plan` pueda reconstruirlo sin pérdidas.
3. Monta el cuerpo del comentario en un temporal para no ensuciar el plan:

   ```bash
   PLAN="plans/20261210-1-proteger-paginas-empleados.md"
   COMMENT=/tmp/resttek-issue-<n>-plan-comment.md
   { echo "<!-- resttek:plan file=$PLAN -->"; cat "$PLAN"; } > "$COMMENT"
   ```

4. Publica o actualiza con `gh`:

   ```bash
   ME=$(gh api user --jq .login)
   COMMENT_ID=$(ME="$ME" gh api "repos/$REPO/issues/<n>/comments" --paginate \
     --jq '[.[] | select(.user.login == env.ME and (.body | contains("resttek:plan file=")))] | last | .id // empty')
   if [ -n "$COMMENT_ID" ]; then
     gh api "repos/$REPO/issues/comments/$COMMENT_ID" -X PATCH -F body=@"$COMMENT"
   else
     gh issue comment <n> --body-file "$COMMENT"
   fi
   ```

   - Solo se actualiza el comentario si lo escribió la cuenta autenticada (filtro `env.ME`). Si el comentario con marcador es de otra persona, publica uno nuevo y no lo edites.
   - Si `gh` falla (permisos, red), **no des el plan por publicado**: conserva el fichero, explica el error y termina indicándolo.

5. Verifica el resultado:

   ```bash
   gh issue view <n> --json url,comments --jq '{issue: .url, publicado: ([.comments[] | select(.body | contains("resttek:plan file="))] | length)}'
   ```

## 7. Cierre

1. Comprueba que el fichero existe, que todas las secciones de la plantilla están presentes, que no quedan placeholders `{{...}}` sin rellenar y que el comentario de la issue contiene el plan con su marcador.
2. Responde al usuario con: la **ruta del plan**, el **enlace a la issue** con el comentario publicado, un resumen de una línea del objetivo, el número de tareas **por aplicación** (y si se pueden paralelizar) y el **listado de dudas abiertas** para que las conteste.
3. No ejecutes la implementación ni marques checkboxes: eso corresponde a la skill `implement-plan`.
