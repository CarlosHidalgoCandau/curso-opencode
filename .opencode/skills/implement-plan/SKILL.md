---
name: Implement Plan
description: Lee con gh el plan publicado como comentario en la issue, lo implementa en un git worktree (uno por agente si se pide en paralelo) con TDD, integra y verifica todo en un worktree común y deja una PR lista para revisión. Sin plan en la issue no se implementa
---

# implement-plan

Implementas **el plan publicado como comentario en una issue de GitHub**. El plan es la fuente de verdad: respeta su Alcance y no implementes nada de su apartado «Fuera» ni cambies su alcance por tu cuenta. Si no hay plan en la issue, **no implementas nada**: avisas al usuario y terminas.

Todo el trabajo ocurre en **git worktrees**, nunca en el checkout principal.

## 1. Identificar la issue

1. Comprueba `gh`:
   ```bash
   gh auth status
   REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
   ```
   Si no está instalado o autenticado, para y avisa.
2. Número de issue: de la petición (`#12`, `issue 12`, URL). Si no lo indica, pregunta con la tool `question`; puedes listar issues abiertas con `gh issue list --state open --json number,title,url --limit 50` (las más recientes primero) y dejar que el usuario elija. Hasta tener el número, no crees ramas ni worktrees.
3. Si el usuario nombra un fichero `plans/*.md`, extrae de su nombre el número de issue y confirma que coincide con la issue. El fichero local no sustituye al comentario: manda el comentario.

## 2. Leer el plan desde la issue

Lee la issue y sus comentarios:

```bash
gh issue view <n> --json number,title,body,state,url,comments
```

- Busca el comentario que contiene el marcador `<!-- resttek:plan file=... -->` y quédate con el **último**.
- **Si no hay ningún comentario con ese marcador, no hay plan: no implementes.** Díselo al usuario, indícale que debe generarlo con la skill `plan-feature` y termina sin tocar ramas ni código.
- Extrae el cuerpo y la ruta del plan:

  ```bash
  gh issue view <n> --json comments \
    --jq '[.comments[] | select(.body | contains("resttek:plan file="))] | last | .body' \
    > /tmp/resttek-issue-<n>-plan.md
  PLAN_PATH=$(grep -m1 'resttek:plan file=' /tmp/resttek-issue-<n>-plan.md \
    | sed -E 's/.*file=([^ ]+) -->.*/\1/')
  ```

- Comprueba que el temporal extraído contiene el plan (no está vacío) antes de continuar; si está vacío, no hay plan válido y terminas.
- Si el marcador no tiene `file=`, o el plan no trae Objetivo, Alcance, Tareas y Criterios de aceptación, considera el plan inválido: avisa y no empieces.
- Lee el plan entero (objetivo, alcance, contexto, tareas por aplicación, criterios, decisiones y dudas).
- **Dudas abiertas:** aplica las respuestas dadas en la conversación; en las demás usa el valor por defecto del plan sin preguntar, y di en tu primer mensaje qué valor tomas en cada una.
- **Implementación interrumpida:** si ya existen ramas, worktrees o una PR para esa issue (`git worktree list`, `git branch --list 'issue-<n>-*'`, `gh pr list --state open --json headRefName,url --jq '.[] | select(.headRefName | startswith("issue-<n>-"))'`), retómala desde la primera tarea sin marcar en vez de crear otra. No borres ni fuerces ramas.

## 3. Preparar los worktrees

Antes de crear nada, comprueba la base y el estado del repo:

1. Revisa cambios sin commitear con `git status --short`. No los metas en tus commits ni uses `stash`; si el plan toca un fichero ya modificado, avisa y espera.
2. Localiza `development`: si existe en local, es la base; si solo en remoto, créala con `git branch development origin/development`; si no existe, créala desde `main` (o `master`). Si no hay ninguna base, pregunta.
3. Fija un directorio de worktrees fuera del checkout principal, por ejemplo:

   ```bash
   ROOT=$(git rev-parse --show-toplevel)
   WT_BASE="$(dirname "$ROOT")/$(basename "$ROOT")-wt"
   mkdir -p "$WT_BASE"
   ```

4. Crea los worktrees que correspondan, siempre desde `development`:

   - **Implementación con un solo agente** (lo normal): un worktree y una rama para todo el plan.
     ```bash
     git worktree add "$WT_BASE/issue-<n>" -b issue-<n>-<slug> development
     ```
     `<slug>` sale del nombre del plan sin fecha ni extensión.
   - **Implementación con varios subagentes** (solo si el usuario lo pide explícitamente): un worktree y una rama **por grupo de aplicación** del plan, más uno de integración.
     ```bash
     git worktree add "$WT_BASE/issue-<n>-api"          -b issue-<n>-api          development
     git worktree add "$WT_BASE/issue-<n>-web-admin"    -b issue-<n>-web-admin    development
     git worktree add "$WT_BASE/issue-<n>-integration"  -b issue-<n>-integration  development
     ```
     Usa exactamente los grupos de aplicación que tenga el plan; no inventes divisiones.

5. En **cada** worktree: copia el plan a `$PLAN_PATH` (crea `plans/` si hace falta) quitando la línea del marcador, y ejecuta `npm install` desde la raíz de ese worktree (los `node_modules` no se comparten entre worktrees). El plan copiado es el que se irá marcando y commiteando.
6. Verifica con `git worktree list` y `git -C <worktree> branch --show-current`. Si una rama ya existía (implementación interrumpida), cámbiate a ella en su worktree; no la borres.

## 4. Implementar con TDD

Dentro del worktree que te corresponda, recorre las tareas en el orden del plan. En modo multiaplicación, cada subagente se limita a su grupo de aplicación. Repite este ciclo por tarea:

1. **Test primero.** Escribe el test del comportamiento antes que el código de producción, con las convenciones de `AGENTS.md` (Vitest en la API).
2. **Rojo.** Ejecuta solo ese test y comprueba que falla por la razón correcta. Si pasa o falla por otra causa, corrige el test y repite.
3. **Verde.** Escribe el mínimo código que lo haga pasar.
4. **Refactoriza** sin cambiar comportamiento y vuelve a ejecutar los tests.
5. **Suite completa** con `npm test` y, si el plan lo pide, el build de la app (`npm run build -w @resttek/<app>`). Todo en verde antes de seguir.
6. **Marca la tarea** en el plan (`- [ ]` → `- [x]`) **solo en modo de un agente**. En modo multiaplicación no toques el plan: lo marcará el paso de integración para evitar conflictos entre ramas.
7. **Commit por tarea.** Añade solo sus ficheros con `git add <rutas>` (nunca `git add -A` ni `git add .`), en Conventional Commits y en español, sin `--amend`, sin `--no-verify` y sin push. Comprueba con `git log -1 --format=%B` y `git status --short`.

Casos especiales:

- **Tareas sin test posible** (dependencias, documentación, verificación): usa como comprobación el comando de la tarea o del Contexto, antes y después. Indica en el informe final cuáles se verificaron así.
- **Tareas bloqueadas** (el plan contradice el código, necesita algo de «Fuera» o depende de otro grupo): no la marques ni commitees; explica el problema y espera decisión.
- **Desviaciones menores** (nombre de un helper, ubicación de un test): haz el mínimo cambio y menciónalo en el cuerpo del commit.

## 5. Ejecución en paralelo con subagentes

Solo si el usuario pide explícitamente varios subagentes o implementación en paralelo:

1. Lanza **un subagente por grupo de aplicación**, todos a la vez. Cada prompt debe incluir: ruta absoluta de su worktree, rama, ruta del plan, tareas asignadas (y solo esas), convenciones de `AGENTS.md`, el ciclo TDD de la sección 4 y estas prohibiciones: no tocar el plan, no push, no merge, no crear ramas, no salir de su worktree.
2. Espera a que terminen todos. Si alguno falla, se bloquea o deja tests en rojo, **no integres**: informa de qué grupo falló y por qué.
3. Con todo en verde, trabaja en el worktree de integración:
   - Fusiona cada rama con `git merge --no-ff issue-<n>-<app>`; resuelve los conflictos respetando el plan y los commits ya hechos.
   - Ejecuta `npm install` si cambió alguna dependencia, `npm test`, los builds de las apps afectadas, `npm run seed` si se tocó el esquema y `npm run format:check` si existe.
   - Marca en el plan las tareas superadas y haz el commit final del plan. Los criterios de aceptación se marcan después, en la sección 6.
4. Si la integración falla, no crees la PR: deja los worktrees, explica el fallo con su salida y espera decisión.

## 6. Comprobar los criterios de aceptación

Cuando no queden tareas sin marcar:

1. Ejecuta de verdad cada criterio en el worktree final (el de integración o el único). No los des por buenos porque las tareas estén marcadas.
2. Marca `- [x]` solo los criterios comprobados.
3. Si un criterio no se cumple, no lo marques, no retoques código para forzarlo: muestra el criterio, el comando y la salida, y espera decisión. Sin criterios superados no hay PR.
4. Commit final con el plan actualizado si hay cambios.

## 7. Dejar la PR lista para revisión

1. Sube la rama final (la de integración o la única) al remoto y asegúrate de que la base existe allí; si `git ls-remote --heads origin development` no devuelve nada, súbela antes:
   ```bash
   git push -u origin <rama>
   git ls-remote --exit-code --heads origin development >/dev/null || git push -u origin development
   ```
2. Si ya existe PR para esa rama (`gh pr list --head <rama> --json url,state`), no crees otra: reutilízala, actualízala si hace falta y pasa al paso 4.
3. Crea la PR contra `development` con un cuerpo en español que incluya: resumen del cambio, `Closes #<n>`, aplicaciones afectadas, tareas completadas, tests y builds ejecutados, y las decisiones tomadas en las dudas abiertas. Escribe ese cuerpo en `/tmp/resttek-issue-<n>-pr.md` y lanza:
   ```bash
   gh pr create --base development --head <rama> \
     --title "<tipo>(<scope>): <resumen>" \
     --body-file /tmp/resttek-issue-<n>-pr.md
   ```
4. La PR debe quedar **lista para revisión**, no en borrador. Si se creó como draft, ejecuta `gh pr ready <rama>`.
5. Verifica y guarda el enlace:
   ```bash
   gh pr view <rama> --json url,isDraft,state,baseRefName
   ```
6. **No fusiones la PR** ni hagas `gh pr merge`. El merge lo decide quien revise.
7. Los worktrees se dejan en pie hasta que la PR se mergee o se descarte; no los borres por tu cuenta. Al terminar, indica al usuario las rutas y que puede limpiarlos con `git worktree remove <ruta>`.

## 8. Cierre

Responde al usuario con:

- La issue y el **enlace a la PR**.
- La rama final, los worktrees usados (uno por agente si fue en paralelo) y el número de commits.
- Las tareas completadas, cuáles se verificaron con un comando en lugar de un test y los criterios de aceptación superados o fallidos.
- El valor tomado en cada duda abierta y las desviaciones respecto al plan.
- Si algo falló o quedó bloqueado, qué falta y qué opciones hay.

**Aviso opcional en Slack:** si la integración está cerrada, publica un resumen breve (3-6 líneas) en el canal `curso-oc2` con la issue, la rama, las tareas/criterios y el enlace a la PR. Localiza el canal con `slack_list_channels` (no inventes el id). Si Slack falla, no bloquees el cierre: dilo y termina.
