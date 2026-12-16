# Auditoría OWASP Top 10 — {{NOMBRE_PROYECTO}}

<!-- Plantilla de informe. Sustituir todos los placeholders {{...}} y eliminar estos comentarios antes de guardar owasp10.md. -->

- **Fecha:** {{FECHA}}
- **Alcance:** {{ALCANCE}} (por ejemplo: `packages/api/src`, `packages/api/package.json`, `package.json` raíz, `package-lock.json` y documentación relevante)
- **Cambios revisados:** {{CAMBIOS_GIT}} (rama, commits o diff revisado; indicar si no hay cambios y se auditó toda la API)
- **Metodología:** revisión estática del código real (rutas, middlewares, casos de uso, repositorios y configuración){{METODOLOGIA_ADICIONAL}}
- **Nota:** auditoría de solo lectura; no se modificó ningún archivo del proyecto. Los hallazgos que afectan a varias categorías se documentan en la categoría principal y se referencian desde las demás.

## Resumen ejecutivo

| Categoría | Estado | Hallazgos |
|---|---|---|
| A01 – Broken Access Control | {{A01_ESTADO}} | {{A01_RESUMEN}} |
| A02 – Cryptographic Failures | {{A02_ESTADO}} | {{A02_RESUMEN}} |
| A03 – Injection | {{A03_ESTADO}} | {{A03_RESUMEN}} |
| A04 – Insecure Design | {{A04_ESTADO}} | {{A04_RESUMEN}} |
| A05 – Security Misconfiguration | {{A05_ESTADO}} | {{A05_RESUMEN}} |
| A06 – Vulnerable and Outdated Components | {{A06_ESTADO}} | {{A06_RESUMEN}} |
| A07 – Identification and Authentication Failures | {{A07_ESTADO}} | {{A07_RESUMEN}} |
| A08 – Software and Data Integrity Failures | {{A08_ESTADO}} | {{A08_RESUMEN}} |
| A09 – Security Logging and Monitoring Failures | {{A09_ESTADO}} | {{A09_RESUMEN}} |
| A10 – SSRF | {{A10_ESTADO}} | {{A10_RESUMEN}} |

### Priorización recomendada

1. **Inmediata (crítica):**
   - {{PRIORIDAD_CRITICA_1}}
2. **Alta:**
   - {{PRIORIDAD_ALTA_1}}
3. **Media:**
   - {{PRIORIDAD_MEDIA_1}}
4. **Baja / endurecimiento:**
   - {{PRIORIDAD_BAJA_1}}

---

## A01:2021 – Broken Access Control

**Estado:** {{A01_ESTADO}}

<!-- Si hay hallazgos, repetir este bloque por cada uno:
### A01-N. {{TITULO}}
- **Severidad:** {{CRITICA|ALTA|MEDIA|BAJA}}
- **Archivos y líneas:**
  - `{{RUTA}}:{{LINEAS}}`
- **Evidencia:**
  ```{{LENGUAJE}}
  {{FRAGMENTO_DE_CODIGO}}
  ```
- **Riesgo:** {{EXPLICACION_DEL_RIESGO}}
- **Remediación:** {{RECOMENDACION_CONCRETA}}
-->

<!-- Si no hay hallazgos:
### Evidencia revisada
- {{ARCHIVOS_Y_COMPROBACIONES_REALIZADAS}}
-->

**Buenas prácticas observadas:** {{BUENAS_PRACTICAS_A01}}

---

## A02:2021 – Cryptographic Failures

**Estado:** {{A02_ESTADO}}

<!-- Repetir el bloque de hallazgo A02-N o la evidencia revisada según corresponda. -->

**Buenas prácticas observadas:** {{BUENAS_PRACTICAS_A02}}

---

## A03:2021 – Injection

**Estado:** {{A03_ESTADO}}

<!-- Repetir el bloque de hallazgo A03-N o la evidencia revisada según corresponda. -->

---

## A04:2021 – Insecure Design

**Estado:** {{A04_ESTADO}}

<!-- Repetir el bloque de hallazgo A04-N o la evidencia revisada según corresponda. -->

---

## A05:2021 – Security Misconfiguration

**Estado:** {{A05_ESTADO}}

<!-- Repetir el bloque de hallazgo A05-N o la evidencia revisada según corresponda. -->

---

## A06:2021 – Vulnerable and Outdated Components

**Estado:** {{A06_ESTADO}}

<!-- Si se consultaron advisories, indicar herramienta y fecha:
> Consulta `npm audit` / `npm outdated` realizada el {{FECHA_CONSULTA}} con acceso a red (datos de npm/OSV).
Repetir el bloque de hallazgo A06-N o la evidencia revisada según corresponda. -->

---

## A07:2021 – Identification and Authentication Failures

**Estado:** {{A07_ESTADO}}

<!-- Repetir el bloque de hallazgo A07-N o la evidencia revisada según corresponda. -->

**Buenas prácticas observadas:** {{BUENAS_PRACTICAS_A07}}

---

## A08:2021 – Software and Data Integrity Failures

**Estado:** {{A08_ESTADO}}

<!-- Repetir el bloque de hallazgo A08-N o la evidencia revisada según corresponda. -->

---

## A09:2021 – Security Logging and Monitoring Failures

**Estado:** {{A09_ESTADO}}

<!-- Repetir el bloque de hallazgo A09-N o la evidencia revisada según corresponda. -->

---

## A10:2021 – Server-Side Request Forgery (SSRF)

**Estado:** {{A10_ESTADO}}

<!-- Repetir el bloque de hallazgo A10-N o la evidencia revisada según corresponda. Incluir riesgo residual y recomendación preventiva si aplica. -->

---

## Notas de consolidación

<!-- Listar los hallazgos que aparecen en varias categorías, indicando categoría principal y referencias cruzadas:
- **{{TEMA_DUPLICADO}}:** {{CATEGORIAS_Y_REFERENCIAS}} ({{COMENTARIO_DE_CONSOLIDACION}}).
Si no hay duplicidades, escribir «Sin hallazgos duplicados entre categorías.»
-->
