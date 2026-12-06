# Changelog

Todos los cambios relevantes de Feria Andina se registran en este archivo.

## [Unreleased]

### Added

- Regla mayorista desde 10 unidades con test de límites.
- Gestión de `stock` en productos, máquina de estados de pedidos (`src/estadosPedido.ts`) y endpoints `POST /pedidos` y `PATCH /pedidos/:id/estado`.
- Tests unitarios con casos borde para estados de pedido, tests de integración de pedidos con base de prueba y script `npm run test:coverage` con `@vitest/coverage-v8`.
- Bitácora de calidad del Módulo 4 en `docs/bitacora-m4.md`.
- Documentación OpenAPI y workflow de CI con lint, tests y build.
- Plantilla de Pull Request para explicar cambios y riesgos.

### Changed

- Refactorización de validaciones (`src/validaciones.ts`), constantes de costo de envío y descomposición de `POST /pedidos` en funciones cohesivas.

### Fixed

- Ruta `DELETE /productos/{id}` corregida en `docs/openapi.yaml`.

### Security

- El acceso administrativo falla cerrado si falta `TOKEN_ADMIN`.
- Control de acceso por cooperativa (`x-cooperativa-id`) en `PATCH /pedidos/:id/estado` con respuesta `404` ante pedidos ajenos (OWASP A01:2025) y deshabilitación de cabecera `X-Powered-By` (OWASP A02:2025).
