# Modelo de datos — WOD Builder

La fuente de verdad del dominio es `src/types/wod.ts`. Este documento explica cómo encajan las piezas.

## 1. Documento WOD (JSONB en `wods.doc`)

```
WodDoc
└── blocks[]                 Bloque A, B, C… (cantidad variable, reordenable)
    ├── category, name, duration_s, cap_s, mode (individual | pairs)
    ├── levels{sta,fun,fit,eli}   Ajustes por nivel del bloque
    └── parts[]              Una o más partes, cada una con su mecánica
        ├── params           { mechanic, ...parámetros }
        └── rounds[]         Rondas o tramos
            └── items[]      Ejercicio o complex
                ├── rx            Prescripción
                ├── alternatives  «300 DU o 600 saltos sencillos»
                └── partner       Modo de pareja y quién espera
```

Ejemplo completo: `fixtures/wod-2026-10-24.json`.

### Cómo se mapean los casos reales

| Caso | Modelo |
| --- | --- |
| Tabata (4/4) con un ejercicio por ronda r1–r4 | Una parte `tabata` con `sets: 4` y un `Round` por set |
| Chipper y luego AMRAP en el tiempo restante | Bloque con `cap_s: 1800` y dos partes: `chipper` (`remaining: true`) y `amrap` (`remaining: true`) |
| Cada 2 min × 5 rondas con 10-8-6-4-4 | Parte `emom` con `every_s: 120, rounds: 5`; ítems con `reps: [10,8,6,4,4]` |
| R1: 1 ronda + 10 DB snatch / R2: 2 rondas + carry / R3: 3 rondas + 30 DU | Parte `amrap`; cada `Round` con `repeat` y un ítem extra |
| Max rondas 3 min y luego Tabata en el mismo bloque | Dos partes en el bloque |
| Peso que sube por ronda | `rx.increasing_weight: true`; el atleta registra el peso de cada ronda |
| STA «todo a la mitad» | `levels.sta.volume_factor: 0.5` |
| Kipping o butterfly según el nivel | `levels.<nivel>.substitutions[item_id]` |
| p2 espera en wall sit | `item.partner.waiting` |
| «c/u», «cuenta una pierna», «en total» | `rx.count` |

### Resolución por nivel (`src/engine/resolve.ts`)

Para un ítem, nivel `L` y sexo `S`:
1. Si `levels[L].substitutions[item.id]` existe, se usa ese movimiento (y su `rx`, mezclada sobre la original).
2. Peso (el peso varía por nivel y por ejercicio, RF-27): `levels[L].weights[item.id]` → `rx.weight` (de la sustitución si la hay, si no la del ítem) → respaldo del bloque según el implemento: `levels[L].barbell`, `dumbbell` o `kettlebell`. Se toma `m` o `f` según `S`.
   - Implemento: primero `rx.implement` si nombra uno solo («barra», «mancuerna», «kettlebell»); si no, el del ejercicio (`exercises.uses_barbell`, o `implement` que empieza por «Mancuerna»/«Kettlebell»). Un complex usa barra si algún componente la usa.
3. Metros y reps: `levels[L].meters[item.id]`, `levels[L].reps[item.id]`.
4. `volume_factor` multiplica reps y metros (redondeo hacia arriba).

Para saber si un ítem usa barra, el motor consulta `exercises.uses_barbell` (se carga junto con el WOD).

## 2. Tablas (ver `supabase/migrations/0001_init.sql`)

| Tabla | Propósito |
| --- | --- |
| `profiles` | Un perfil por usuario: nombre, foto, sexo, nivel por defecto, `is_coach` |
| `exercises` | Biblioteca (155 en la semilla): slug, nombre, alias, tipo, zona, implemento, `uses_barbell`, video |
| `accessories` | 25 accesorios: 15 personales y 10 del box |
| `exercise_accessories` | Qué accesorios sugiere cada ejercicio |
| `wods` | Documento WOD, autor, slug para el enlace, estado (borrador / publicado), duración total |
| `sessions` | Una ejecución de un atleta: nivel, estado, copia del WOD y resultados (`SessionResultDoc`) |
| `weight_logs` | Peso por ítem y, si sube por ronda, por ronda |
| `last_weights` (vista) | Último peso de cada atleta por ejercicio (RF-71) |

### Políticas (RLS)

- WOD publicado: lo lee cualquiera con el enlace, incluso sin sesión.
- Borradores: solo el autor.
- Crear WODs y ejercicios: solo coaches.
- Sesiones y pesos: solo su atleta.
- Un usuario no puede cambiarse `is_coach` a sí mismo.

## 3. Lista de accesorios (`src/engine/accessories.ts`)

1. Resolver todos los ítems del WOD con el nivel del atleta (incluye sustituciones y alternativas).
2. Juntar los `exercise_id` (y los de los componentes de cada complex).
3. Consultar `exercise_accessories` y unir sin duplicados.
4. Aplicar `doc.accessories_override` (`add`, `remove`).
5. Agregar siempre «Toalla y botella de agua».
6. Separar en personales y del box.

## 4. Duración total (`src/engine/duration.ts`)

Suma de `block.duration_s`; si falta, se usa `cap_s`; si falta, se calcula desde la mecánica cuando es determinista (Tabata = sets × rounds × (work + rest); EMOM = every × rounds; free con `duration_s`). Los bloques sin tiempo calculable cuentan 0 y el constructor los marca con «sin tiempo».
