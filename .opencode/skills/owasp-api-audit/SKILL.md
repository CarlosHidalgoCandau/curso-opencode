---
name: OWASP API Audit
description: Audita el proyecto de API (packages/api) frente al OWASP Top 10 2021 repartiendo las categorías entre dos subagentes en paralelo y genera el informe consolidado owasp10.md con la plantilla de assets/template.md
---

# owasp-api-audit

Tu salida es **un informe de auditoría** en `owasp10.md` (raíz del repositorio) que recoge los hallazgos del OWASP Top 10 2021 sobre la API. **No implementes remediaciones ni modifiques código del proyecto**: la única escritura permitida es el propio informe.

## 1. Preparar el alcance y el contexto

1. Identifica el proyecto a auditar: por defecto `packages/api`. Si el usuario concreta otro alcance, respétalo.
2. Usa el **contexto git** que el agente inyecta con bloques `!` (estado, diff de `packages/api`, últimos commits) para saber qué cambios se están revisando:
   - Si hay cambios en `packages/api`, revisa primero esos archivos y su código circundante (rutas, controladores, servicios, repositorios, middlewares, casos de uso y configuración afectados).
   - Si no hay cambios, o el usuario pide una auditoría completa, revisa toda la API.
   - Deja constancia en el informe de la fecha, el alcance y los cambios/referencia git revisados.
3. Lee `AGENTS.md` y la documentación relevante (`docs/arquitectura/arquitectura-api.md`, `docs/dominio/modelo-datos.md`, `README.md`) para conocer arquitectura, roles, rutas, convenciones y credenciales de prueba.
4. Comprueba que existe `packages/api/src`; si no existe, avisa al usuario y detente.

## 2. Leer la plantilla

Antes de generar nada, lee **`assets/template.md`** (ruta relativa al directorio de esta skill: `.opencode/skills/owasp-api-audit/assets/template.md`). Es la fuente de verdad de la estructura del informe: respeta sus secciones, su orden y sus marcadores, rellenando todos los placeholders `{{...}}`.

## 3. Reparto de categorías entre dos subagentes

Lanza **dos subagentes `general` en paralelo**, con contexto fresco y sin modificar archivos:

- **Subagente 1 — categorías A01 a A05:**
  - A01:2021 – Broken Access Control
  - A02:2021 – Cryptographic Failures
  - A03:2021 – Injection
  - A04:2021 – Insecure Design
  - A05:2021 – Security Misconfiguration
- **Subagente 2 — categorías A06 a A10:**
  - A06:2021 – Vulnerable and Outdated Components
  - A07:2021 – Identification and Authentication Failures
  - A08:2021 – Software and Data Integrity Failures
  - A09:2021 – Security Logging and Monitoring Failures
  - A10:2021 – Server-Side Request Forgery (SSRF)

Cada prompt de subagente debe incluir:

- Repositorio y alcance exacto (`packages/api/src`, `package.json`, lockfile y docs si aplica).
- Resumen del contexto git: archivos cambiados y qué revisar con prioridad; indicar también que revisen el código relacionado.
- Lista cerrada de categorías asignadas y recordatorio de que no debe salirse de ellas.
- Contexto de arquitectura de `AGENTS.md` que ayude a interpretar el código (rutas, roles, autenticación, repositorios, SQLite, etc.).
- Instrucción de **solo lectura**: no modificar ningún archivo.
- Formato de salida por categoría:
  - Estado: «Hallazgos» o «Sin hallazgos evidentes».
  - Por hallazgo: título, severidad (Crítica/Alta/Media/Baja), archivos y números de línea, evidencia real (fragmento de código o salida de comando), riesgo y remediación.
  - Buenas prácticas observadas relevantes.
- Rigor: no inventar hallazgos; distinguir debilidades reales de riesgos teóricos y explicar cuándo un advisory no es explotable en la configuración actual.
- Para A06, ejecutar `npm audit` / `npm outdated` si hay red y registrar la fecha de consulta; si no hay red, indicarlo.
- Para A03, revisar parametrización de SQL y ausencia de `eval`/`exec`/plantillas; para A10, revisar peticiones salientes y campos URL.
- Idioma del informe: español.

Espera a que ambos subagentes terminen. Si alguno falla, avisa y decide si relanzarlo o cubrir sus categorías tú mismo.

## 4. Consolidar los hallazgos

1. Revisa los dos informes y comprueba que las 10 categorías tienen estado y contenido.
2. **Deduplica** los hallazgos repetidos entre categorías: documéntalos en su categoría principal y enlázalos desde las demás con referencias cruzadas (`A0X-N`). Refleja esas duplicidades en `## Notas de consolidación`.
3. Contrasta la coherencia de severidades y evidencias (archivo y línea reales). Si detectas una afirmación dudosa, verifícala leyendo el archivo antes de incluirla.
4. Clasifica la severidad con este criterio:
   - **Crítica:** compromiso directo de autenticación, acceso total o modificación arbitraria de datos sin privilegios.
   - **Alta:** acceso cruzado a datos, escalado de privilegios, DoS alcanzable o vulnerabilidad explotable con impacto serio.
   - **Media:** debilidad real que requiere condiciones o tiene impacto acotado.
   - **Baja:** endurecimiento, debilidades de proceso o impacto menor.
5. Prepara la tabla resumen con estado y número/tipo de hallazgos por categoría, y una priorización recomendada (inmediata, alta, media, baja/endurecimiento) con referencias a los identificadores `A0X-N`.

## 5. Generar `owasp10.md`

Rellena la plantilla de `assets/template.md` en español y guárdala como `owasp10.md` en la raíz del repositorio:

- Sustituye todos los placeholders `{{...}}` y elimina los comentarios guía de la plantilla.
- Si una categoría no tiene hallazgos, escribe `**Estado:** Sin hallazgos evidentes` y resume la evidencia revisada (archivos, búsquedas, por qué no aplica).
- Incluye las buenas prácticas observadas de cada categoría.
- Cita siempre rutas relativas a la raíz del repositorio y números de línea.
- No modifiques ningún otro archivo.

## 6. Verificación y cierre

Antes de terminar comprueba:

- Existe `owasp10.md` en la raíz del repositorio.
- Aparecen las 10 categorías (A01–A10), la tabla resumen, la priorización y las notas de consolidación.
- No quedan placeholders `{{...}}` ni comentarios de plantilla.
- Los recuentos de la tabla resumen coinciden con los hallazgos de cada sección.
- No se ha modificado ningún archivo del proyecto aparte de `owasp10.md`.

Responde al usuario en español con: ruta del informe, hallazgos críticos y altos principales, categorías sin hallazgos y cualquier limitación de la auditoría (por ejemplo, falta de red para `npm audit`).
