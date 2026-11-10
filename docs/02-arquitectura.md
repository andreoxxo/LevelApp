# Arquitectura técnica — WOD Builder

## 1. Stack

| Capa | Tecnología | Notas |
| --- | --- | --- |
| App | Expo SDK 58, Expo Router, React Native, TypeScript (strict) | Un código para web, iOS y Android. La PoC se publica en web |
| Estilos | NativeWind (Tailwind para RN) | |
| Datos servidor | Supabase JS v2 + TanStack Query v5 | |
| Estado local | Zustand (sesión en curso, borrador del constructor) | Persistido con `@react-native-async-storage/async-storage` (usa localStorage en web) |
| Validación | Zod | Un esquema por documento (WOD, sesión) compartido entre cliente y Edge Functions |
| Arrastrar y soltar | `@dnd-kit/core` + `@dnd-kit/sortable` en web | El constructor es solo web en la PoC (`app/(coach)/*.web.tsx` si hace falta) |
| Temporizador | Motor propio en TypeScript puro (`src/engine`) | Sin dependencias de UI; probado con Jest |
| Audio | `expo-audio` | Pitidos cortos precargados (`assets/sounds/beep.mp3`, `beep-long.mp3`) |
| Vibración | `expo-haptics` (nativo) / `navigator.vibrate` (Android web) | iOS Safari no vibra |
| Pantalla encendida | `expo-keep-awake` (usa Wake Lock API en web) | |
| Backend | Supabase: Postgres, Auth (Google), RLS | Edge Functions solo después (imagen a WOD) |
| Hosting web | EAS Hosting o Vercel (`npx expo export --platform web`) | |
| Tests | Jest (`jest-expo`) + Testing Library | Motor del temporizador con cobertura alta |

## 2. Estructura del proyecto

```
app/
  _layout.tsx                 # Providers: QueryClient, Auth, tema
  index.tsx                   # Inicio: mis WODs (coach) / últimos WODs y sesiones (atleta)
  login.tsx                   # Botón «Continuar con Google»
  auth/callback.tsx           # Retorno OAuth (web)
  perfil.tsx                  # Nombre, sexo, nivel por defecto
  (coach)/
    wods/index.tsx            # Lista de WODs del coach
    wods/nuevo.tsx            # Crea borrador y redirige al editor
    wods/[id]/editar.tsx      # Constructor
  w/[slug]/index.tsx          # Vista previa pública + accesorios + elegir nivel
  w/[slug]/run.tsx            # Ejecución guiada
  w/[slug]/resumen.tsx        # Registro de resultados y pesos al terminar
  historial/index.tsx         # Sesiones del atleta
src/
  types/wod.ts                # Tipos del documento WOD (fuente de verdad)
  schemas/wod.ts              # Zod equivalentes a los tipos
  engine/
    compile.ts                # WOD + nivel → Timeline (lista plana de pasos)
    clock.ts                  # Estado del reloj desde marcas de tiempo
    resolve.ts                # Aplica nivel: pesos, sustituciones, volumen
    accessories.ts            # Lista de accesorios del WOD
    duration.ts               # Duración total para el constructor
    __tests__/                # Jest
  features/
    builder/                  # Componentes del constructor
    runner/                   # Pantalla de ejecución, cues de audio
    library/                  # Buscador de ejercicios
  lib/
    supabase.ts               # Cliente
    queries.ts                # Hooks de TanStack Query
    units.ts                  # kg/lb, formato H/M
supabase/
  migrations/0001_init.sql
  seed.sql
fixtures/
  wod-2026-10-24.json
```

## 3. Decisión clave: el WOD es un documento JSON

La estructura WOD → bloque → parte → ronda → ítem es profunda, se edita entera en el constructor y se lee entera en la ejecución. Por eso se guarda como **un documento JSONB** en `wods.doc`, validado con Zod en cada escritura. Las entidades que se consultan por separado sí son tablas: ejercicios, accesorios, sesiones y registros de peso.

Ventajas: el constructor guarda con un solo `update`, el reordenamiento es mover elementos de un array, y la ejecución carga el WOD en una sola consulta. Cuando lleguen las estadísticas por grupo muscular, se calculan desde `weight_logs` y `session_results`, que sí están normalizadas.

Cada ítem del documento referencia un ejercicio por `exercise_id` (de la tabla `exercises`) y guarda una copia de su nombre (`exercise_name`) para que el WOD se lea igual aunque cambie la biblioteca.

## 4. Motor del temporizador

### 4.1 Compilación a línea de tiempo

`compile(wod, level, sex, catalog) → Timeline` convierte el árbol en una lista plana de **pasos** (`catalog`: `uses_barbell` e implemento de cada ejercicio, para resolver pesos). Implementación y tipos completos en `src/engine/compile.ts` y `src/engine/types.ts`:

```ts
type Step = {
  id: string;
  blockIndex: number;
  partIndex: number;
  kind: 'countdown' | 'work' | 'rest' | 'open' | 'transition';
  label: string;              // «Trabajo 3/8», «Descanso», «Tramo 2: 30 clean complex»
  items: ResolvedItem[];      // Ejercicios a mostrar, ya con el nivel aplicado
  durationMs: number | null;  // null = termina por acción del atleta (Terminé / Siguiente)
  capGroupId?: string;        // Pasos que comparten un time cap
  cue: 'start' | 'change' | 'end' | 'none';
};
```

Reglas:
- Tabata, intervalos, EMOM y estaciones generan un paso por intervalo con duración fija.
- AMRAP genera un paso con duración `duration_s`, o el tiempo restante del cap si `remaining: true` (se resuelve en ejecución, ver 4.2).
- For Time y chipper generan un paso `open` por tramo, todos con el mismo `capGroupId`.
- Antes de cada **bloque** se inserta una cuenta regresiva de 10 s (`countdown`, RF-62). Las partes siguientes del bloque arrancan sin cuenta; los pitidos 3-2-1 antes de cada intervalo de trabajo son avisos dentro del descanso, no pasos aparte.
- Entre bloques se inserta un paso `transition`: dura `block.rest_after_s` si el coach definió una pausa (RF-32) o es abierto («Empezar bloque X») si no (RF-62a).
- El time cap de un bloque empieza al terminar su cuenta regresiva (RF-62b): todos los pasos de las partes del bloque comparten su `capGroupId`.
- Tabata con varios ítems en un set: un ítem por intervalo de trabajo, en ciclo (RF-62c).
- Un bloque sin partes genera un paso `free` con su tiempo asignado o `open`.

### 4.2 Reloj basado en marcas de tiempo

El reloj **nunca acumula ticks**. Guarda eventos y deriva el estado:

```ts
type ClockState = {
  startedAt: number;          // Date.now() al pulsar Iniciar
  pausedTotalMs: number;
  pausedAt: number | null;
  stepIndex: number;
  stepStartedAt: number;      // tiempo efectivo (sin pausas) en que empezó el paso actual
  capStartedAt: Record<string, number>;
};
```

En cada cuadro (`requestAnimationFrame` o intervalo de 250 ms) se calcula `ahora - stepStartedAt - pausas`. Si supera `durationMs`, se avanza tantos pasos como correspondan (importante al volver de segundo plano: puede haber que saltar varios pasos de golpe y reproducir solo el último aviso). Para pasos de un cap compartido, el fin es `capStartedAt + cap_s`.

El estado se persiste en almacenamiento local en cada cambio de paso para sobrevivir a una recarga (RNF-08).

### 4.3 Audio

- Safari solo reproduce audio tras un gesto del usuario: el botón **Iniciar** carga y reproduce un sonido silencioso para desbloquear el contexto.
- Avisos: pitido corto en 3-2-1, pitido largo al empezar trabajo, doble pitido al cambiar de bloque, triple al terminar.

## 5. Autenticación

- Supabase Auth con Google (OAuth). En web: `signInWithOAuth({ provider: 'google', options: { redirectTo: <origin>/auth/callback } })`.
- Correo y contraseña (principal): `signUp({ email, password, options: { data: { full_name }, emailRedirectTo: <origin>/auth/callback } })` y `signInWithPassword`. Si «Confirm email» está activo, el enlace del correo vuelve a `/auth/callback?code=…` y se canjea igual que el de Google.
- El botón de Google solo aparece si `/auth/v1/settings` lo reporta activo.
- Trigger `on_auth_user_created` crea la fila en `profiles` con el nombre (`full_name`) y, con Google, la foto.
- Para nativo (después): `expo-auth-session` + `expo-web-browser` con el esquema de la app.

## 6. Variables de entorno

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` | Cliente |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` | Cliente |
| `EXPO_PUBLIC_DEFAULT_WEIGHT_UNIT` | `kg` o `lb` | Unidad por defecto (RNF-05) |
| `EXPO_PUBLIC_APP_URL` | `https://wod.example.com` | Enlaces para compartir |

## 7. Despliegue

1. Crear proyecto en Supabase, activar el proveedor Google (Client ID y Secret de Google Cloud) y agregar la URL de la app a las redirect URLs.
2. `supabase db push` para aplicar la migración y luego ejecutar `supabase/seed.sql`.
3. `npx expo export --platform web` y desplegar `dist/` en EAS Hosting o Vercel (con rewrite de todas las rutas a `index.html` si se usa salida `single`).
4. Fijar `is_coach = true` para Andrés y Jose en `profiles`.

## 8. Riesgos técnicos

| Riesgo | Mitigación |
| --- | --- |
| Safari suspende la página con la pantalla bloqueada | Reloj por marcas de tiempo; Wake Lock para evitar el bloqueo |
| Audio bloqueado en iOS | Desbloqueo en el toque de Iniciar; aviso visual siempre presente |
| Wake Lock no disponible en navegadores viejos | Mostrar aviso «mantén la pantalla encendida» |
| El documento WOD crece sin control | Validación Zod en guardado; versión del esquema en `doc.schemaVersion` |

## 9. Estrategia: web primero

Decisión del 28 oct 2026: la app se construye **solo para web** hasta tener una versión refinada; después se exporta a Android/iOS con el mismo código (RNF-01).

Qué se hace ya para no cerrar el camino a nativo:
- Pantallas con primitivas de React Native (`View`, `Text`, `Pressable`) + NativeWind; nunca `<div>` ni HTML directo.
- Lo que solo existe en el navegador (Wake Lock, `navigator.vibrate`, `window.location`) va detrás de un adaptador en `src/lib/`, con archivos `.web.ts` cuando la implementación difiera por plataforma.
- Sesión de Supabase en AsyncStorage (localStorage en web).
- `src/engine/` es TypeScript puro, independiente de la plataforma.

Configuración actual solo web:
- `app.json`: `"platforms": ["web"]`, `web.output: "single"`, `web.bundler: "metro"`.
- `npm start` = `expo start --web`; Jest con la preset `jest-expo/web`.
- Login con el flujo OAuth web de Supabase (`/auth/callback?next=…`).
- Tailwind `darkMode: 'class'`: la paleta es oscura fija y así se evita un error de NativeWind en web.

Para exportar a nativo (después):
1. Quitar `"platforms": ["web"]` (o agregar `"ios"`, `"android"`) y completar `ios.bundleIdentifier`, `android.package` e íconos.
2. OAuth nativo con `expo-auth-session` + `expo-web-browser` y el esquema `wodbuilder://`, agregado a las Redirect URLs de Supabase.
3. Implementaciones nativas de los adaptadores: `expo-haptics`, `expo-keep-awake`, audio.
4. Jest con la preset `jest-expo/universal`.
5. Builds con EAS (`eas build`).
