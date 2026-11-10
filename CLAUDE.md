# WOD Builder

App para que un coach arme WODs (entrenamientos de CrossFit) y los atletas los ejecuten guiados por un temporizador en el celular. Meta inmediata: prueba en el gimnasio el **lunes 2 de noviembre de 2026** con Andrés y Jose.

## Lee primero
- `docs/01-requerimientos.md` — qué construir (RF/RNF, criterios de aceptación, decisiones pendientes)
- `docs/02-arquitectura.md` — stack, estructura, motor del temporizador
- `docs/03-modelo-de-datos.md` — documento WOD, tablas, resolución por nivel
- `docs/04-plan-de-trabajo.md` — hitos M0–M5
- `src/types/wod.ts` — **fuente de verdad del dominio**
- `fixtures/wod-2026-10-24.json` — WOD real para tests y demo

## Stack
Expo SDK 58 + Expo Router + TypeScript strict · NativeWind · TanStack Query · Zustand · Zod · Supabase (Postgres, Auth Google, RLS) · @dnd-kit (constructor web) · expo-audio, expo-haptics, expo-keep-awake · Jest (jest-expo).

## Comandos
- `npx expo start --web` — desarrollo en el navegador
- `npm test` — tests (Jest)
- `npx tsc --noEmit` — chequeo de tipos
- `python3 tools/gen_seed.py` — regenera `supabase/seed.sql` desde la biblioteca de ejercicios
- `npm run import:fixture -- fixtures/wod-2026-10-24.json --author <correo>` — publica un fixture (`--dry-run` solo valida)
- `supabase db push` — aplica migraciones
- `npx expo export --platform web` — build de producción

## Reglas del proyecto
- **El temporizador nunca acumula ticks.** Todo tiempo se deriva de marcas `Date.now()` y pausas (docs/02 §4.2). Al volver de segundo plano puede haber que avanzar varios pasos de golpe.
- `src/engine/` es TypeScript puro: sin React, sin Supabase, sin `Date.now()` directo (recibe `now` como parámetro para poder testearlo).
- El WOD se guarda como un documento JSONB (`wods.doc`) validado con Zod antes de cada escritura. No normalizar bloques/partes en tablas.
- Cambios al modelo: primero `src/types/wod.ts`, luego el esquema Zod, luego el fixture y los tests.
- El audio solo se desbloquea con un gesto del usuario (botón Iniciar) — requisito de Safari iOS.
- Unidad de peso por defecto desde `EXPO_PUBLIC_DEFAULT_WEIGHT_UNIT`; cada peso prescrito lleva su propia unidad.
- Interfaz en español. Nombres de ejercicios en inglés (con alias en español).
- La ejecución se diseña para celular en vertical; el constructor, para escritorio.
- No inventes reglas de negocio: si algo no está en los requerimientos, anótalo en `docs/01-requerimientos.md §8` y pregunta.
- Nunca subas `.env` al repositorio.

## Glosario rápido
WOD → bloques (A, B, C…) → partes (cada una con mecánica) → rondas/tramos → ítems (ejercicio o complex) con prescripción. Niveles: STA, FUN (Functional), FIT (Fitness), ELI (Elite). Pesos en formato hombre/mujer (115/65 lb). AMRAP se registra en rondas completas. Time cap: si el atleta termina antes pulsa Terminé; si no, la parte se cierra sola.
