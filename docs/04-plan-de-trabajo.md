# Plan de trabajo hasta el lunes 2 de noviembre

Orden pensado para llegar al lunes con algo que funcione aunque falte tiempo: **primero el motor y la ejecución**, después el constructor. Si el constructor no está listo, el WOD se carga desde `fixtures/` con el script de importación y la prueba en el gimnasio igual ocurre.

Cada hito trae un prompt listo para pegar en Claude Code. Antes de cada uno, pide un plan (`/plan` o «primero propón el plan») y revísalo.

| Hito | Contenido | Cuándo |
| --- | --- | --- |
| M0 | Proyecto Expo, Supabase, login con Google | Miércoles 28 |
| M1 | Motor: resolve, compile, clock, duration, accessories + tests | Jueves 29 |
| M2 | Ejecución guiada en el celular | Viernes 30 |
| M3 | Constructor web | Sábado 31 |
| M4 | Publicar, vista previa, resultados, historial | Domingo 1 |
| M5 | Despliegue y ensayo en el celular | Domingo 1 (noche) |

---

## M0 — Proyecto base

**Antes (manual, 20 min):**
1. Crear proyecto en [supabase.com](https://supabase.com). Copiar URL y anon key a `.env` (ver `.env.example`).
2. En Google Cloud Console, crear credenciales OAuth (aplicación web). Redirect URI: la callback que muestra Supabase en *Authentication → Sign In / Providers → Google*.
3. En Supabase, activar Google con ese Client ID y Secret, y agregar `http://localhost:8081/**` y la URL de producción a *Redirect URLs*.

**Prompt:**
> Lee CLAUDE.md y todos los archivos de docs/. Crea el proyecto Expo SDK 58 con Expo Router y TypeScript strict en la raíz de este repo, sin borrar docs/, src/types, supabase/, fixtures/ ni tools/. Configura NativeWind, TanStack Query, Zustand y el cliente de Supabase leyendo las variables de .env. Implementa el login con Google para web (app/login.tsx y app/auth/callback.tsx) y una pantalla de perfil (nombre, sexo, nivel por defecto). Aplica la migración y la semilla con la CLI de Supabase. Al final, dime cómo probarlo en el navegador.

**Listo cuando:** inicias sesión con Google en `localhost:8081` y se crea tu fila en `profiles`.

Después: en el SQL Editor de Supabase, `update profiles set is_coach = true where display_name in ('Andrés …', 'Jose …');`

---

## M1 — Motor del WOD

**Prompt:**
> Implementa src/schemas/wod.ts (Zod equivalente a src/types/wod.ts) y el motor en src/engine según docs/02-arquitectura.md §4 y docs/03-modelo-de-datos.md: resolve.ts, compile.ts, clock.ts, duration.ts y accessories.ts. Todo TypeScript puro, sin React. Escribe tests con Jest usando fixtures/wod-2026-10-24.json: la duración total, la línea de tiempo del Tabata (4 sets × 8 × 20/10 s), el chipper con AMRAP en el tiempo restante dentro del cap de 30 min, la resolución de pesos por nivel y sexo, y el reloj saltando varios pasos al volver de segundo plano. Crea también scripts/import-fixture.ts que valide un fixture, cambie los slugs de exercise_id por uuids y lo inserte como WOD publicado de un autor dado.

**Listo cuando:** `npm test` pasa y el fixture valida con Zod.

---

## M2 — Ejecución guiada (lo más importante para el lunes)

**Prompt:**
> Implementa app/w/[slug]/run.tsx según RF-60 a RF-69 de docs/01-requerimientos.md, usando el motor de src/engine. Pantalla pensada para celular en vertical: letra y nombre del bloque arriba, ejercicio actual con su prescripción resuelta en grande, reloj gigante, barra de progreso del intervalo, «lo que sigue» abajo y botones Pausa / Terminé / Siguiente. Usa expo-keep-awake, expo-audio (desbloquea el audio en el toque de Iniciar) y vibración cuando exista. Guarda el estado del reloj en Zustand persistido para sobrevivir a una recarga. Colores distintos para trabajo, descanso y cuenta regresiva, legibles a 2 metros. Pruébalo cargando el fixture.

**Listo cuando:** en el celular (Safari), el Tabata suena en cada cambio, y tras bloquear la pantalla 30 s el reloj sigue exacto.

---

## M3 — Constructor web

**Prompt:**
> Implementa el constructor en app/(coach)/wods/[id]/editar.tsx según RF-20 a RF-31. Diseño de escritorio en dos columnas: a la izquierda la lista de bloques reordenable con @dnd-kit (letras A, B, C… automáticas) y la duración total arriba; a la derecha el editor del bloque seleccionado: categoría, nombre, tiempo o cap, modo individual/parejas, partes con selector de mecánica y sus parámetros, rondas con ítems y prescripción, y una pestaña de niveles (STA/FUN/FIT/ELI). Buscador de ejercicios con filtro por zona y tipo. Guardado automático del borrador cada 2 s con validación Zod. Debe poder reconstruir a mano fixtures/wod-2026-10-24.json.

**Listo cuando:** Andrés crea el WOD del 24 de octubre desde cero y el documento guardado es equivalente al fixture.

---

## M4 — Publicar, vista previa y resultados

**Prompt:**
> Implementa: publicar un WOD y copiar su enlace (/w/[slug]); la vista previa app/w/[slug]/index.tsx con selector de nivel, el WOD resuelto y la lista de accesorios con casillas; la pantalla app/w/[slug]/resumen.tsx para registrar rondas completas, tiempos y pesos (por ronda cuando increasing_weight) sugiriendo el último peso de la vista last_weights; y app/historial/index.tsx. Una sesión se crea al pulsar Iniciar y se cierra al guardar el resumen.

**Listo cuando:** el flujo completo de los criterios de aceptación (docs/01-requerimientos.md §7) funciona en local.

---

## M5 — Despliegue y ensayo

**Prompt:**
> Prepara el despliegue web: `npx expo export --platform web`, configuración para Vercel (o EAS Hosting) con rewrites de rutas, variables de entorno de producción y la URL de producción en Supabase. Agrega una página /debug/timer que corra el Tabata del fixture para probar audio y Wake Lock en el celular.

**Ensayo del domingo:** ambos abren el enlace en su celular, corren el WOD completo con el reloj acelerado o un WOD corto de prueba, bloquean la pantalla y verifican sonido y registro.

---

## Consejos para trabajar con Claude Code

- Un hito por conversación; empieza cada una con «Lee CLAUDE.md».
- Pide tests antes del código del motor; el motor es donde están los errores difíciles.
- Cuando algo de los requerimientos no esté claro, que lo anote en `docs/01-requerimientos.md §8` en vez de inventarlo.
- Haz commit al cerrar cada hito.
