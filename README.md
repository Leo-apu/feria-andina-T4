# Feria Andina API · código base de la clase 4

API de Feria Andina, el marketplace de cooperativas de la Quebrada y la Puna. Es un repo de git con dos ramas:

| Rama | Qué tiene |
|---|---|
| `main` | La API con validaciones, control de acceso, tests y el pipeline de CI (`.github/workflows/ci.yml`). |
| `feat/filtro-precio` | Un cambio generado con IA que **todavía no entró a `main`**: es el PR que vas a revisar en la Parte A. La descripción del PR está en `docs/PR-filtro-precio.md`. |

## Antes de empezar

Necesitás Node 20.19 o más nuevo y git.

```bash
npm install
npm test              # corre los tests
npm run test:coverage # corre los tests con reporte de cobertura v8
npm run lint          # revisa los tipos (TypeScript estricto)
npm run build         # compila TypeScript
npm run check         # lint y tests
npm run audit         # revisa vulnerabilidades de dependencias
```

La regla mayorista está en `src/descuentos.ts` (`tests/descuentos.test.ts`), las transiciones de estado del pedido en `src/estadosPedido.ts` (`tests/estadosPedido.test.ts`) y los endpoints de pedidos (`POST /pedidos` y `PATCH /pedidos/:id/estado`) en `src/rutas/pedidos.ts` (`tests/pedidos.test.ts`).

La documentación de la API está en `docs/openapi.yaml` y la bitácora de calidad del Módulo 4 en `docs/bitacora-m4.md`. El contrato del código base usa `coop` como parámetro de cooperativa en `/productos`.

Los cambios deben usar Conventional Commits y completar la plantilla de PR con
qué cambia, por qué, cómo probarlo y riesgos. El historial se resume en
`CHANGELOG.md`.

## Parte A · Code review con IA (sin GitHub)

1. Pasate a la rama del PR: `git checkout feat/filtro-precio`
2. Mirá qué cambió respecto de `main`: `git diff main...feat/filtro-precio`
3. Leé la descripción del PR en `docs/PR-filtro-precio.md`.
4. Pedile a tu asistente de IA un code review de ese diff, con el contexto del `AGENTS.md`.
5. Dale un veredicto a cada comentario de la IA: 🟢 correcto, 🟡 discutible o 🔴 incorrecto, con el motivo.
6. Revisá vos la seguridad: control de acceso, secretos y errores expuestos. Sumá al menos una observación que la IA no hizo.
7. Anotá todo en la planilla de la clase.

## Parte B · Probá el pipeline (en tu GitHub)

Si ya tenés tu repo del Módulo 5 con el pipeline andando, usá ese. Si no, subí este:

1. En GitHub, creá un repo nuevo, **público** y vacío (sin README), por ejemplo `feria-andina-api`.
2. En esta carpeta, en la rama `main`:
   ```bash
   git checkout main
   git remote add origin https://github.com/TU-USUARIO/feria-andina-api.git
   git push -u origin main
   ```
3. En la pestaña **Actions** vas a ver correr el workflow **CI** (`.github/workflows/ci.yml`, el mismo del manual del M5) en verde.
4. Protegé `main`: **Settings → Branches → Add branch ruleset** (o «Add rule») → rama `main` → marcá **Require a pull request before merging** y **Require status checks to pass** → elegí el check **test**. En cuentas gratuitas, esto funciona en repos públicos.
5. Creá una rama, rompé a propósito una regla que tenga test (un código HTTP, el control de acceso…), abrí el PR y mirá el check:
   - Si **falla**: verificá que GitHub no te deje hacer merge.
   - Si **pasa**: encontraste un hueco en los tests. Escribí el test que falta.
6. Corregí y dejá el check en verde.
