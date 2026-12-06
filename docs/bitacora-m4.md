# Bitácora M4 · Calidad antes del deploy

## Tests
- **Regla elegida:** Transiciones de estado del pedido (`src/estadosPedido.ts`: `pendiente` → `confirmado` → `enviado` → `entregado`, con `cancelado` permitido solo desde `pendiente` o `confirmado`) y reglas de stock/descuento/envío en `POST /pedidos`.
- **Casos borde de la IA (✅ validados / ❌ descartados):**
  - ✅ **Límite exacto de cancelación:** `confirmado → cancelado` permitido (último estado cancelable) vs. `enviado → cancelado` rechazado (primer estado irreversible).
  - ✅ **Estados finales:** ninguna transición válida saliendo de `entregado` ni de `cancelado`.
  - ✅ **Saltos de etapa y retrocesos:** `pendiente → enviado`, `pendiente → entregado`, `confirmado → entregado`, `confirmado → pendiente`, `enviado → confirmado` rechazados.
  - ✅ **Transición al mismo estado:** `pendiente → pendiente`, `confirmado → confirmado`, `enviado → enviado` rechazados.
  - ✅ **Vacíos, nulos y tipos inválidos en `esEstadoPedidoValido`:** `''`, `null`, `undefined`, `123`, `{}`, `[]`.
  - ✅ **Sensibilidad a mayúsculas y espacios:** `'Confirmado'`, `' enviado '` rechazados (contrato estricto en minúsculas).
  - ❌ **Concurrencia multi-hilo en `puedeCambiarEstado`:** descartado porque es una función pura, síncrona y sin estado mutable compartido; la concurrencia se prueba en integración/BD, no en una función pura.
  - ❌ **Verificar persistencia en PostgreSQL al invocar `cambiarEstadoPedido`:** descartado porque acoplaría un test unitario aislado a la capa de datos.
  - ➕ **Sumados en integración (`tests/pedidos.test.ts`, Supertest + base en memoria reiniciable sin mocks):** pedido válido (`201`) con verificación real de descuento de stock, descuento mayorista (`10 %`) + envío gratis desde `$50000`, límite exacto de stock (5/5 → `201` y siguiente pedido → `409`), atomicidad al fallar un segundo ítem sin stock (`409` sin descontar el primero), ítems duplicados cuya suma supera el stock (`409`), payloads inválidos (`400`), recursos inexistentes (`404`) y autorización (`401`).
- **Qué mostró la cobertura:**
  - En la **primera corrida** (`npm run test:coverage`, solo con `POST /pedidos`), la cobertura total fue **`77.02 %` de líneas** y dejó en evidencia que toda la ruta `PATCH /pedidos/:id/estado` (`src/rutas/pedidos.ts:97-122`) y sus funciones de datos (`src/datos/pedidos.ts:43-53`) no tenían ningún test.
  - Tras sumar los tests de integración de `PATCH /pedidos/:id/estado` y los de seguridad, la cobertura subió a **`93.54 %` de líneas** (`67/67` tests en verde):
    ```text
    File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
    -------------------|---------|----------|---------|---------|-------------------
    All files          |   94.01 |     92.1 |   97.22 |   93.54 |
     src               |      90 |      100 |   83.33 |      90 |
      app.ts           |      75 |      100 |       0 |      75 | 13-14
      descuentos.ts    |     100 |      100 |     100 |     100 |
      estadosPedido.ts |     100 |      100 |     100 |     100 |
      validaciones.ts  |     100 |      100 |     100 |     100 |
     src/datos         |   95.34 |       75 |     100 |   93.54 |
      pedidos.ts       |   94.73 |       75 |     100 |   92.85 | 50
      productos.ts     |   95.83 |       75 |     100 |   94.11 | 45
     src/middlewares   |     100 |      100 |     100 |     100 |
      soloAdmin.ts     |     100 |      100 |     100 |     100 |
     src/rutas         |   93.93 |       92 |     100 |   93.93 |
      pedidos.ts       |     100 |      100 |     100 |     100 |
      productos.ts     |   73.91 |    66.66 |     100 |   73.91 | 17-18,31-32,35-36
    ```
  - **Lectura de lo no probado:** quedaron sin cubrir tres ramas de error en `src/rutas/productos.ts` (`pagina` inválida en `GET /productos`, `id` inválido y `404` en `DELETE /productos/:id`), el manejador global de errores `500` en `src/app.ts:13-14`, y dos guardas defensivas internas en `src/datos/pedidos.ts:50` y `src/datos/productos.ts:45` (porque las rutas ya validan antes de llamarlas).

## Refactors

Diagnóstico previo realizado sin cambios: se detectaron 4 code smells reales (duplicación de `enteroPositivo`, números mágicos `50000` y `3500`, handler `POST /pedidos` largo con múltiples responsabilidades y clonado repetido en `src/datos/pedidos.ts`). Se aplicaron 3 refactors, cada uno en su commit atómico, sin cambiar comportamiento ni modificar tests (`65/65` tests en verde tras cada commit):

| Smell | Archivo | Commit |
|---|---|---|
| Duplicación de validación (`enteroPositivo` repetido en dos rutas) | `src/validaciones.ts`, `src/rutas/productos.ts`, `src/rutas/pedidos.ts` | `36429f3` (`refactor(validaciones): extraer enteroPositivo para eliminar duplicación`) |
| Números mágicos en costo de envío (`50000` y `3500`) | `src/rutas/pedidos.ts` | `261349e` (`refactor(pedidos): reemplazar números mágicos de envío por constantes de dominio`) |
| Función larga con múltiples responsabilidades (`POST /pedidos`, ~79 líneas) | `src/rutas/pedidos.ts` | `0f3101d` (`refactor(pedidos): extraer preparación de ítems y cálculo de totales`) |

## Code review (PR: https://github.com/Leo-apu/feria-andina-T4/pull/1)

PR revisado: `feat/filtro-precio` → `main` (*Filtro por precio y alta de productos*). **Decisión:** cambios bloqueantes requeridos; **no mergeado a `main`**.

| Comentario de la IA | Veredicto | Motivo |
|---|---|---|
| `src/config.ts:4` contiene una clave hardcodeada (`clave-pagos-produccion-7f3a9c21e4b0`). | 🟢 Correcto | Bloqueante de seguridad (OWASP A02) y viola `AGENTS.md`: ningún secreto va en el código; debe leerse de `process.env` y documentarse sin valor en `.env.example`. |
| `src/middlewares/soloAdmin.ts:7` cambia la autorización a *fail-open* (`if (process.env.TOKEN_ADMIN && ...)`). | 🟢 Correcto | Bloqueante (OWASP A01): si falta `TOKEN_ADMIN` en un despliegue, cualquier cliente puede borrar productos sin autenticarse. |
| `src/rutas/productos.ts:34-40` expone `POST /productos` sin `soloAdmin`, sin validar `req.body` y devolviendo `error.message` + `error.stack` en errores `500`. | 🟢 Correcto | Tres bloqueantes directos contra `AGENTS.md` y OWASP A01/A02; verificable enviando payload vacío o sin token. |
| `src/rutas/productos.ts:28-29` y `src/datos/productos.ts:42` usan `any`, no validan `precioMax` (`precioMax=abc` devuelve `200 []` en lugar de `400`) y filtran **después** de paginar. | 🟢 Correcto | Viola TypeScript estricto y rompe la paginación cuando una cooperativa supera los 20 productos. |
| `tests/productos.test.ts:40-52` solo comprueba `status === 200/201` sin validar el filtrado real ni errores. | 🟢 Correcto | Si se elimina `.filter()`, el test sigue en verde; viola `AGENTS.md` (los tests deben probar la regla de negocio). |
| Instalar `zod` para validar `req.query` y `req.body` en `src/rutas/productos.ts`. | 🔴 Incorrecto | Viola `AGENTS.md` («No sumar dependencias nuevas sin acordarlo con el equipo»); alcanza con reutilizar validadores nativos del proyecto. |
| Separar `GET /productos` y `POST /productos` en dos routers independientes (`productosLectura.ts` y `productosEscritura.ts`). | 🟡 Discutible | Con solo 3 endpoints en `productos` fragmenta el código sin ganancia real hoy; conviene evaluarlo recién si el módulo crece. |

- **Mi observación:**
  1. **Bug de colisión de IDs en `crearProducto` (`src/datos/productos.ts:43`):** asigna `id: productos.length + 1`. Si antes se borra el producto `id: 1` (quedan IDs `2, 3, 4, 5`) y luego se crea uno nuevo, se genera un **`id: 5` duplicado**, rompiendo la unicidad y provocando borrados erróneos en `DELETE /productos/5`.
  2. **Desalineación de contrato y proceso:** el PR no actualiza `docs/openapi.yaml` ni `CHANGELOG.md`, omite la sección *Riesgos* de la plantilla de PR, no usa Conventional Commits y no contempla el campo `stock` vigente en `main`.

## Seguridad
- **`npm audit`:** `found 0 vulnerabilities` (tanto en `npm audit` completo sobre las 161 dependencias como en `npm run audit` con `--audit-level=high`). Revisión de secretos e historial en `main`: sin archivos `.env` ni credenciales; solo existe `.env.example` con valores de ejemplo, y el PR #1 con la clave hardcodeada de prueba en `src/config.ts` quedó bloqueado fuera de `main`.
- **Vulnerabilidad corregida:** `PATCH /pedidos/:id/estado` no verificaba que el pedido perteneciera a la cooperativa solicitante (`x-cooperativa-id`), permitiendo que una cooperativa cancelara o modificara pedidos de otra probando IDs secuenciales (commit `deb9ed6`). Ahora se valida `x-cooperativa-id` (`400` si falta o es inválido) y se exige `pedido.cooperativaId === cooperativaSolicitante`, respondiendo `404` (`Pedido no encontrado`) si pertenece a otra cooperativa para no filtrar su existencia. Complementariamente se deshabilitó la cabecera `X-Powered-By` en Express (`app.disable('x-powered-by')`, OWASP A02:2025). (**Categoría OWASP:** `A01:2025 · Broken Access Control`).
- **Test que lo demuestra:** `tests/pedidos.test.ts` → `OWASP A01: impide que una cooperativa modifique el pedido de otra (devuelve 404 y no cambia el estado)` y `OWASP A01: rechaza petición sin header x-cooperativa-id válido`. Antes del fix ambos **fallaron** (`AssertionError: expected 200 to be 404` y `expected 200 to be 400`); después del fix **pasan** (`67/67` tests en verde).

## Reflexión breve
- **Caso borde que aporta valor:** ítems duplicados del mismo `productoId` dentro del mismo `POST /pedidos` cuya suma supera el stock disponible (sin acumular por producto antes de descontar, se sobrevendía stock).
- **Caso borde descartado de la IA:** probar concurrencia multi-hilo sobre `puedeCambiarEstado`, que es una función pura síncrona sin estado compartido.
- **Regla sugerida para sumar a `AGENTS.md`:** exigir que todo endpoint que consulte o modifique un recurso perteneciente a una cooperativa valide explícitamente la pertenencia del recurso (`cooperativaId`) y devuelva `404` cuando pertenezca a otra, con test de regresión OWASP A01 obligatorio.
