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

<!-- Cada checkbox debe poder completarse en 5-10 min, en orden de ejecución y con verbo en imperativo. -->

- [ ] {{TAREA_1}} `[~{{N}} min]`
- [ ] {{TAREA_2}} `[~{{N}} min]`
- [ ] {{TAREA_3}} `[~{{N}} min]`
- [ ] {{TAREA_4}} `[~{{N}} min]`
- [ ] {{TAREA_5}} `[~{{N}} min]`
- [ ] Verificación: `npm test` {{Y_COMANDO_ADICIONAL_SI_APLICA}} `[~{{N}} min]`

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
