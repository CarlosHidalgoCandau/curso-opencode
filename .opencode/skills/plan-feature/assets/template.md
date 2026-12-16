---
fecha: {{YYYY-MM-DD}}
issue: {{NUM_ISSUE}}
tipo: {{feature|bug|refactor}}
titulo: "{{TITULO}}"
proyectos: [{{PROYECTOS}}]
estado: borrador
origen: "{{ORIGEN_ISSUE}}"
plantilla: .opencode/skills/plan-feature/assets/template.md
---

# {{TITULO}}

## Objetivo

{{OBJETIVO_EN_1_3_FRASES_EN_IMPERATIVO}}

{{SI_ES_BUG_SINTOMA_ACTUAL_Y_PASOS_DE_REPRODUCCION; SI_NO_ES_BUG_ELIMINA_ESTA_LINEA}}

## Alcance de la implementación

**Dentro:**

- {{FICHERO_O_CAPA_1}}
- {{FICHERO_O_CAPA_2}}

**Fuera:**

- {{LO_QUE_EXPLICITAMENTE_NO_SE_HARA_1}}
- {{LO_QUE_EXPLICITAMENTE_NO_SE_HARA_2}}

## Contexto

- **Código implicado:** {{RUTAS_CONCRETAS_DE_FICHEROS}}
- **Convenciones aplicables:** {{CONVENCIONES_DE_AGENTS_MD_Y_DOCS}}
- **Tests existentes:** {{TESTS_O_DOUBLES_RELACIONADOS}}
- **Comandos y datos útiles:** {{COMANDOS_DE_VERIFICACION_Y_CREDENCIALES_DE_PRUEBA}}

{{NOTAS_ADICIONALES_DE_CONTEXTO; ELIMINA_ESTA_LINEA_SI_NO_APORTA}}

## Tareas

<!--
Agrupa por aplicación si el plan toca más de una (`api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`).
Cada grupo debe poder implementarse en un worktree distinto y en paralelo: sin dependencias cruzadas salvo el bloque «Contratos compartidos».
Cada checkbox debe poder completarse en 5-10 min, en orden de ejecución y con verbo en imperativo.
Si el plan afecta a una sola aplicación, deja una única sección con la lista plana y elimina las demás.
-->

### Contratos compartidos (solo si hay dependencias entre aplicaciones; elimina esta sección si no las hay)

- [ ] {{TAREA_DE_CONTRATO_O_TIPO_COMPARTIDO}} `[~{{N}} min]`

### api

- [ ] {{TAREA_API_1}} `[~{{N}} min]`
- [ ] {{TAREA_API_2}} `[~{{N}} min]`
- [ ] Verificación de `api`: `npm test` `[~{{N}} min]`

### web-admin

- [ ] {{TAREA_WEB_ADMIN_1}} `[~{{N}} min]`
- [ ] Verificación de `web-admin`: `npm run build -w @resttek/web-admin` `[~{{N}} min]`

### Integración

- [ ] Verificación global: `npm test` {{Y_BUILDS_DE_LAS_APPS_AFECTADAS}} `[~{{N}} min]`

## Criterios de aceptación

<!-- Objetivos comprobables: un comando o un paso manual concreto debe poder marcar cada checkbox. -->

- [ ] {{CRITERIO_COMPROBABLE_1}}
- [ ] {{CRITERIO_COMPROBABLE_2}}
- [ ] {{CRITERIO_COMPROBABLE_3}}
- [ ] `npm test` pasa sin regresiones.

## Decisiones y dudas abiertas

### Decisiones tomadas por el agente

- **{{DECISION_1}}**: {{JUSTIFICACION_Y_ALTERNATIVA_DESCARTADA}}
- **{{DECISION_2}}**: {{JUSTIFICACION_Y_ALTERNATIVA_DESCARTADA}}

### Dudas abiertas (requieren respuesta del usuario)

1. {{PREGUNTA_CONCRETA}} Opciones: {{OPCIONES}}. Si no hay respuesta: {{VALOR_POR_DEFECTO}}.
2. {{PREGUNTA_CONCRETA}} Opciones: {{OPCIONES}}. Si no hay respuesta: {{VALOR_POR_DEFECTO}}.

{{SI_NO_QUEDAN_DUDAS_SUSTITUYE_LA_LISTA_POR: "Ninguna."}}
