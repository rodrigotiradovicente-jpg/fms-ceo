# Partida en tu cuenta: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** una página privada de claude.ai con el juego dentro, donde las partidas se guardan solas y siguen en cualquier aparato.

**Architecture:** `cuenta/index.html` monta el juego en un marco y le presta un almacén en memoria con la forma de `localStorage`. `cuenta/nube.js` copia ese almacén al disco del aparato y a la base de datos de la página. El juego solo gana un enganche que no hace nada cuando se abre como archivo suelto.

**Tech Stack:** JavaScript sin dependencias, `CompressionStream`, capacidades `db`, `user`, `downloads` y `ui` de la página, `node:test` y Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-partida-en-tu-cuenta-design.md`

## Global Constraints
- Nunca se pierde ni se pisa una partida sin preguntar.
- Una descarga a medias no sustituye a una partida buena.
- Si la cuenta falla, se juega con lo guardado en el aparato y se sube después.
- Cada documento, menos de 256 KB; total, 100 MB.
- `index.html` suelto se comporta igual que antes, y `android/app/src/main/assets/index.html` es una copia idéntica.
- Textos en español y sin tecnicismos.

## Review Focus
1. Dos aparatos guardan a la vez: sale la pregunta en los dos casos, ninguno pierde su avance en silencio (tarea 1).
2. El almacén del navegador está lleno o bloqueado: se sigue jugando y una copia vieja no pisa la de la cuenta (tarea 1).
3. Se corta la red a mitad de una subida: la cuenta conserva la versión anterior completa (tarea 1).
4. La partida abierta cambia en otro aparato mientras se ve una batalla: no se rompe la pantalla (tarea 2).
5. El móvil no gira: el juego sale tumbado y se puede deslizar y pulsar (tarea 3).

---

### Task 1: Motor de guardado

**Files:** Create `cuenta/nube.js`. Test `cuenta/nube.test.js`.

**Interfaces — Produces:**
- `crearNube({db, uid, disco, aparato:{id,nombre}, avisa(tipo,datos), volcar(), reloj}) → nube`
- `nube.almacen` con `getItem, setItem, removeItem, key, length, clear`
- `nube.iniciar(): Promise<void>` · `nube.conectar(db, uid): Promise<void>` · `nube.subirYa(): Promise<void>` · `nube.revisarTodo(): Promise<void>`
- `nube.estado(): {modo:'cuenta'|'aparato', pendiente, guardando, t, error, conflictos:[{g,aqui,cuenta}]}`
- `nube.resolver(g, 'aqui'|'cuenta')` · `nube.copia(g): {t,meta,apn}|null` · `nube.recuperar(g)`
- Grupos: `s1`, `s2`, `s3` (una partida cada uno) y `yo` (competidores, jurados, cambios, logros, última partida).
- Avisos: `estado`, `cambio {g, de}`, `conflicto {g}`.

**Datos:** `data/users/<uid>/ix-<g>` = `{v, id, rev, hist, t, ap, apn, k:{clave:[huella,trozos,z]}, meta, pre}`; contenido en `data/users/<uid>/c-<g>-<huella>-<i>` = `{d}`.

- [x] Pruebas con una cuenta falsa en memoria: guardar y abrir en otro aparato da los mismos valores letra por letra; una temporada cerrada se sube una sola vez; un valor de 900 KB se parte y vuelve igual; sin cambios no se escribe nada.
- [x] Pruebas de choque: avance en dos aparatos → `conflicto`; `resolver('aqui')` y `resolver('cuenta')` dejan los dos aparatos iguales y la otra versión en `copia`; `recuperar` la devuelve; borrar una partida se propaga y se puede recuperar; `yo` se mezcla sin preguntar.
- [x] Pruebas de fallos: red cortada en cada paso de la subida, trozo que falta, disco lleno, disco bloqueado, cuenta que llega tarde, dos pestañas.
- [x] Prueba al azar: 3 aparatos, 300 pasos con cortes; al acabar todos tienen lo mismo y ninguna versión confirmada desaparece sin haberlo elegido.
- [x] Ejecutar `node --test cuenta/nube.test.js` y ver que fallan; escribir `nube.js`; ver que pasan; commit.

### Task 2: Enganche en el juego

**Files:** Modify `index.html` y su copia de Android.

**Interfaces — Consumes:** `parent.FMS_NUBE = {almacen, estado, resolver, copia, recuperar, subirYa, descargar(nombre,texto)}`. **Produces:** `FMS_NUBE.juego = {volcar(), slot(), ocupado(), cambio(g,de), conflicto(), estado(), abrir(n)}`.

- [x] Prueba en navegador con una página que presta el almacén: el juego lee y guarda ahí, `cambio('s1')` recarga la partida abierta sin volver a guardar la vieja, `cambio` de una partida borrada lleva al menú, y con una batalla en pantalla espera.
- [x] Botón ☁️ junto a Ajustes con el estado, ventana con «Guardar ahora» y la copia de seguridad, y ventana para elegir entre dos versiones.
- [x] «Exportar partida» usa `descargar`. Abierto como archivo suelto no aparece nada de esto.
- [x] Las 38 pruebas de siempre siguen bien; commit.

### Task 3: Página

**Files:** Create `cuenta/index.html`, `cuenta/preparar.py`.

- [x] `preparar.py SALIDA` deja `index.html`, `nube.js`, `juego.txt` y tres tipos de letra sacados del juego, con la huella y el tamaño del juego puestos en la página.
- [x] Pantalla de carga con avance real, aviso de juego hecho por fans, y si la cuenta no responde: «Reintentar» o «Jugar solo en este aparato».
- [x] Guarda la descarga por versión; de pie en el móvil gira el marco.
- [x] Prueba completa en el simulador: partida nueva en un aparato, seguirla en otro, foto, choque, sin conexión, exportar, móvil de pie y tumbado; mirar las capturas; commit.

### Task 4: Publicar

- [x] Publicar como página privada (aprobado por el usuario), declarar `db`, `user`, `downloads`, `ui`, y comprobar archivos y permisos.
- [x] README y CHANGELOG, `git push`, y explicar cómo pasar las partidas de ahora.
