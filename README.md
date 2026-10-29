# WOD Builder — kit de arranque para Claude Code

## Cómo empezar

1. Descomprime esta carpeta y entra en ella:
   ```bash
   cd wod-builder-kit
   git init && git add . && git commit -m "Kit de arranque"
   ```
2. Copia `.env.example` a `.env` (lo completas en el hito M0).
3. Abre Claude Code en la carpeta:
   ```bash
   claude
   ```
4. Pega el prompt del hito **M0** de `docs/04-plan-de-trabajo.md`.

Claude Code lee `CLAUDE.md` automáticamente; ahí están el contexto, las reglas y los enlaces a la documentación.

## Contenido

| Ruta | Qué es |
| --- | --- |
| `CLAUDE.md` | Contexto y reglas para Claude Code |
| `docs/01-requerimientos.md` | Especificación de requerimientos (RF, RNF, criterios de aceptación) |
| `docs/02-arquitectura.md` | Stack, estructura del proyecto, motor del temporizador, despliegue |
| `docs/03-modelo-de-datos.md` | Documento WOD, tablas, resolución por nivel, accesorios |
| `docs/04-plan-de-trabajo.md` | Hitos M0–M5 con prompts listos para pegar |
| `src/types/wod.ts` | Tipos TypeScript del dominio |
| `supabase/migrations/0001_init.sql` | Esquema, triggers y políticas RLS |
| `supabase/seed.sql` | 155 ejercicios, 25 accesorios y sus vínculos |
| `tools/gen_seed.py` | Regenera la semilla desde la biblioteca |
| `fixtures/wod-2026-10-24.json` | WOD real del 24 de octubre |
| `.env.example` | Variables de entorno |
