# Especificación de requerimientos — WOD Builder (PoC)

Versión 1.0 · 28 oct 2026 · Fuente: especificación funcional (Sesión #1) y decisiones resueltas en los comentarios del documento.

## 1. Propósito y alcance

App web adaptable al celular (con camino a app nativa) donde un **coach** arma un WOD y los **atletas** lo ejecutan guiados por un temporizador.

**Meta de la PoC:** el lunes 2 de noviembre de 2026, Andrés y Jose crean un WOD, lo comparten por enlace y lo ejecutan en el gimnasio, cada uno en su celular y a su ritmo.

### Dentro de la PoC
- Inicio de sesión con Google.
- Constructor de WOD (web, pensado para computador).
- Biblioteca de ejercicios precargada (155 ejercicios).
- Compartir WOD por enlace abierto.
- Ejecución guiada con temporizador, señales sonoras/visuales y registro de resultados.
- Registro de pesos por ejercicio y por ronda.
- Lista de accesorios generada a partir del WOD.
- Niveles de escala (STA, FUN, FIT, ELI) elegidos manualmente.

### Fuera de la PoC (después)
- Programación semanal (la PoC trabaja con WODs sueltos).
- Grupos cerrados, invitaciones, amigos.
- Cálculo automático del nivel a partir del histórico.
- Parejas con búsqueda de compañero dentro de la app.
- Métricas, clasificaciones y estadísticas mensuales por grupo muscular.
- Imagen a WOD con IA.
- Garmin, Apple Watch, HealthKit / Health Connect.
- App nativa en App Store / Play Store.
- Inicio de sesión con Instagram (por validar con Meta).
- Funcionalidad para gimnasios.

## 2. Actores

| Actor | Descripción | En la PoC |
| --- | --- | --- |
| Coach | Planifica y publica WODs | Andrés y Jose |
| Atleta | Ejecuta WODs y registra resultados | Andrés y Jose |
| Invitado | Abre un enlace sin sesión | Puede ver el WOD; debe iniciar sesión para ejecutarlo |

Una misma cuenta puede ser coach y atleta. En la PoC el rol coach se asigna con un campo `is_coach` en el perfil.

## 3. Glosario

| Término | Definición |
| --- | --- |
| WOD | Workout of the Day. Lista ordenada de bloques |
| Bloque | Sección del WOD (A, B, C…). Tiene categoría, nombre libre, tiempo asignado o tope, y una o más partes |
| Categoría | Plantilla del bloque: Movilidad/calentamiento, Fortalecimiento, Quema de grasa, Estiramiento (lista ampliable) |
| Parte | Segmento del bloque con su propia mecánica (p. ej., chipper y luego AMRAP en el tiempo restante) |
| Mecánica | Regla de tiempo de una parte: Tabata, AMRAP, For Time, EMOM, etc. |
| Ronda / tramo | Grupo ordenado de ítems dentro de una parte |
| Ítem | Ejercicio o complex con su prescripción |
| Prescripción | Repeticiones, segundos, metros, peso H/M, implemento, forma de contar |
| Complex | Ejercicio compuesto (p. ej., 3 hang power clean + 2 front squat + 1 power clean) |
| Nivel | STA, FUN (Functional), FIT (Fitness), ELI (Elite). Ajusta peso, distancia, volumen o ejercicio |
| Time cap | Tope de tiempo de un bloque o parte |
| Sesión | Una ejecución de un WOD por un atleta |

## 4. Requerimientos funcionales

### 4.1 Autenticación y perfil
- **RF-01** El usuario crea su cuenta e inicia sesión con correo y contraseña. El inicio con Google se muestra solo cuando el proveedor está activo en Supabase. *(Correo y contraseña agregados el 9 nov 2026.)*
- **RF-02** Al primer inicio se crea un perfil con nombre, foto, sexo (H/M, para elegir el peso prescrito) y nivel por defecto. Con correo y contraseña, el nombre se pide al crear la cuenta y no hay foto.
- **RF-03** El usuario puede editar su nombre, sexo y nivel por defecto.
- **RF-04** El perfil indica si el usuario es coach (`is_coach`). En la PoC se fija a mano en la base de datos.

### 4.2 Biblioteca de ejercicios
- **RF-10** El sistema trae precargados 155 ejercicios con nombre, alias, tipo, zona corporal principal, implemento y accesorios asociados.
- **RF-11** El coach busca ejercicios por texto (nombre o alias) y filtra por zona corporal y tipo.
- **RF-12** El coach puede crear un ejercicio nuevo desde el constructor si no existe.
- **RF-13** Un ejercicio puede tener un enlace a video.

### 4.3 Constructor de WOD (coach, web)
- **RF-20** El coach crea un WOD con nombre y fecha.
- **RF-21** Agrega bloques en cantidad variable; cada bloque tiene letra automática (A, B, C…), categoría, nombre libre y tiempo asignado o time cap, que fija el coach.
- **RF-22** Reordena los bloques arrastrando y soltando; las letras se recalculan.
- **RF-23** Cada bloque tiene una o más partes. Cada parte tiene mecánica y parámetros (ver §6).
- **RF-24** Cada parte tiene rondas o tramos con ítems ordenados. Un ítem es un ejercicio o un complex.
- **RF-25** La prescripción de un ítem admite: repeticiones (número o lista por ronda, p. ej. 10-8-6-4-4), segundos, metros, calorías, peso H/M con unidad, forma de contar («en total», «por pierna», «c/u»), alternativas («300 DU o 600 saltos sencillos») y notas.
- **RF-26** Un bloque puede ser individual o en parejas. En parejas, cada ítem indica el modo: repartido (uno a la vez), simultáneo (juntos), sincronizado o roles p1/p2; y opcionalmente qué hace quien espera (p. ej., wall sit).
- **RF-27** Cada bloque puede definir ajustes por nivel: peso H/M de cada ejercicio con carga, peso de barra y de mancuerna del bloque como respaldo, distancia, factor de volumen («todo a la mitad»), sustitución de ejercicio y notas libres. El peso varía por nivel y por ejercicio dentro del bloque (p. ej., thruster con barra liviana porque son muchas reps; complex con barra pesada porque son pocas). *(Aclarado el 9 nov 2026.)*
- **RF-28** El sistema calcula y muestra la duración total del WOD a medida que se editan los bloques (suma de tiempos asignados; los bloques sin tiempo cuentan 0 y se marcan).
- **RF-29** El coach guarda el WOD como borrador o lo publica.
- **RF-30** El coach duplica un WOD existente para crear uno nuevo.
- **RF-31** El coach puede agregar o quitar accesorios a mano en un WOD.
- **RF-32** El coach puede agregar una pausa con tiempo definido al terminar un bloque, antes del siguiente. *(9 nov 2026.)*

### 4.4 Compartir
- **RF-40** Al publicar, el WOD obtiene un enlace abierto (`/w/{slug}`).
- **RF-41** Cualquiera con el enlace ve el WOD; para ejecutarlo debe iniciar sesión.

### 4.5 Vista previa del WOD (atleta)
- **RF-50** El atleta ve el WOD completo con su nivel aplicado (pesos, distancias y sustituciones resueltas).
- **RF-51** Puede cambiar el nivel solo para este WOD.
- **RF-52** Ve la lista de accesorios del WOD, sin duplicados y ajustada a su nivel, y marca cada uno como listo.

### 4.6 Ejecución guiada (atleta, móvil)
- **RF-60** Al pulsar **Iniciar**, la app recorre bloques, partes, rondas e intervalos en orden.
- **RF-61** La pantalla muestra siempre: bloque y categoría actual, ejercicio(s) actuales con su prescripción resuelta, tiempo transcurrido y tiempo restante del intervalo o del tope, y lo que viene después.
- **RF-62** En cada cambio de intervalo, ejercicio o bloque, la app emite señal sonora, vibración (si existe) y un cambio visual. Antes de cada bloque hay una cuenta regresiva de 10 s; dentro del bloque, pitidos 3-2-1 antes de cada intervalo de trabajo. *(10 s aclarado el 9 nov 2026.)*
- **RF-62a** Entre bloques: si el coach definió una pausa (RF-32), corre ese tiempo; si no, la app muestra «Siguiente: bloque X» y espera a que el atleta pulse **Empezar bloque X**. Luego sigue la cuenta regresiva de 10 s. *(9 nov 2026.)*
- **RF-62b** El time cap de un bloque empieza a contar al terminar su cuenta regresiva de 10 s. *(9 nov 2026.)*
- **RF-62c** Tabata con dos ejercicios por set: se alternan por intervalo de trabajo (1.º, 3.º, 5.º, 7.º el primero; 2.º, 4.º, 6.º, 8.º el segundo). *(9 nov 2026.)*
- **RF-63** En partes con time cap, el atleta pulsa **Terminé** si acaba antes y el tiempo queda registrado; si no, la parte se cierra sola al llegar al tope.
- **RF-64** Una parte en modo «tiempo restante» dura lo que sobra del tope del bloque.
- **RF-65** El atleta puede pausar y reanudar, saltar al siguiente bloque y salir (con confirmación).
- **RF-66** Bloques sin ejercicios (movilidad, estiramiento) se ejecutan solo con temporizador, o con avance manual si no tienen tiempo.
- **RF-67** En AMRAP el resultado son las **rondas completas**. En For Time, el tiempo final o «cap» si no terminó.
- **RF-68** La pantalla no se apaga durante la ejecución.
- **RF-69** Si la app pasa a segundo plano o la pantalla se bloquea, al volver el temporizador muestra el tiempo correcto.

### 4.7 Registro de pesos y resultados
- **RF-70** Durante o al final de cada parte, el atleta registra el peso usado por ejercicio y, cuando el peso sube por ronda, el peso de cada ronda.
- **RF-71** Al repetir un ejercicio, la app sugiere el último peso registrado por ese atleta.
- **RF-72** Al terminar el WOD se guarda la sesión: fecha, nivel usado, resultados por parte, pesos y notas.
- **RF-73** El atleta ve el historial de sus sesiones.

## 5. Requerimientos no funcionales

| ID | Requerimiento |
| --- | --- |
| RNF-01 | Una sola base de código (Expo) para web, iOS y Android. La PoC se despliega solo en web |
| RNF-02 | La ejecución funciona en Safari iOS y Chrome Android en celular; el constructor, en navegadores de escritorio |
| RNF-03 | El temporizador calcula el tiempo desde marcas de tiempo absolutas; error máximo de ±1 s tras 30 min, incluso con pantalla bloqueada |
| RNF-04 | El audio se habilita con el toque en **Iniciar** (requisito de Safari) |
| RNF-05 | La unidad de peso por defecto se configura con una variable de entorno (`EXPO_PUBLIC_DEFAULT_WEIGHT_UNIT=kg|lb`); cada peso prescrito guarda su propia unidad |
| RNF-06 | Seguridad con Row Level Security en Supabase: cada atleta solo lee y escribe sus sesiones y pesos; solo el autor edita su WOD |
| RNF-07 | Interfaz en español; nombres de ejercicios en inglés con alias en español |
| RNF-08 | Una sesión en curso sobrevive a una recarga de página (estado guardado localmente) |
| RNF-09 | Tiempo de carga de la pantalla de ejecución menor a 3 s en 4G |

## 6. Mecánicas soportadas

| Clave | Nombre | Parámetros | Comportamiento del temporizador | Resultado |
| --- | --- | --- | --- | --- |
| `tabata` | Tabata | `work_s`=20, `rest_s`=10, `rounds`=8, `sets`=1 | Intervalos trabajo/descanso; con ejercicio distinto por set | — |
| `amrap` | AMRAP | `duration_s` o `remaining: true` | Cuenta regresiva | Rondas completas |
| `for_time` | For Time / RFT | `cap_s`, `rounds`=1 | Cuenta progresiva hasta Terminé o cap | Tiempo o «cap» |
| `chipper` | Chipper | `cap_s` | Igual que For Time; tramos en secuencia que el atleta avanza manualmente | Tiempo o «cap» |
| `emom` | EMOM / E2MOM / EXMOM | `every_s`=60, `rounds` | Aviso al inicio de cada intervalo | — |
| `emom_alt` | EMOM alternado | `every_s`, `rounds` | Cada intervalo toma el siguiente ítem en ciclo | — |
| `intervals` | Trabajo:descanso | `work_s`, `rest_s`, `rounds` | Igual que Tabata con tiempos libres | — |
| `death_by` | Death By | `every_s`=60, `start_reps`=1, `step`=1 | EMOM sin fin; el atleta pulsa «Fallé» | Último minuto completo |
| `stations` | Estaciones rotativas | `station_s`, `rounds`, `rest_s` | Un intervalo por ítem, en ciclo | — |
| `strength` | Fuerza por series | `sets`, `rest_s` opcional | Avance manual por serie, descanso opcional | Peso por serie |
| `free` | Libre | `duration_s` opcional | Cuenta regresiva o avance manual | — |

La escalera (10-8-6-4-4, 50-40-30-20-10) **no es una mecánica**: es una lista de repeticiones por ronda en la prescripción. Buy-in y cash-out son partes `for_time` sin cap antes y después de la parte principal. «I go, you go» es el modo de pareja `split`.

## 7. Criterios de aceptación de la PoC

1. Andrés inicia sesión con Google en una computadora, crea el WOD del 24 de octubre (`fixtures/wod-2026-10-24.json`) en el constructor, con sus 4 bloques, y lo publica.
2. El constructor muestra una duración total coherente y permite reordenar bloques arrastrándolos.
3. Andrés envía el enlace a Jose por WhatsApp; Jose lo abre en su iPhone, inicia sesión y ve el WOD con su nivel aplicado y la lista de accesorios.
4. Ambos pulsan Iniciar por separado. El Tabata del bloque B suena en cada cambio de trabajo/descanso. Con la pantalla bloqueada 30 s, al volver el reloj sigue correcto.
5. En el bloque C, el chipper avanza tramo por tramo y, al terminar los tramos, la parte AMRAP usa el tiempo restante del tope de 30 min. Al llegar a 30:00 la parte se cierra sola.
6. Cada uno registra pesos y rondas completas; la sesión queda guardada en su historial.

## 8. Decisiones pendientes (no bloquean la PoC)

- Confirmar si el Tabata «(4/4)» son 4 sets de Tabata de 4 min (16 min). La PoC lo modela así: `sets: 4`.
- En FIT aparecen dos pesos (115/65 y 75/55): ¿a qué ejercicio corresponde cada uno? La PoC permite peso por ejercicio.
- Significado de STA.
- Reglas para calcular el nivel desde el histórico.
- En parejas: ¿la app sugiere solo compañeros del mismo nivel o lo exige? ¿Temporizador compartido o individual?
- Viabilidad del login con Instagram para cuentas personales.
- (M0) Al primer inicio el perfil queda con sexo sin definir y nivel `fun` (valor por defecto de la migración). ¿Se obliga a completar el perfil antes de usar la app? La PoC solo muestra un aviso en el inicio.
- (M1) Tras una pausa definida por el coach (RF-32), la PoC arranca sola la cuenta regresiva del siguiente bloque. ¿Correcto, o también debe esperar a «Empezar bloque X»?
- (Auth) ¿Hace falta «Olvidé mi contraseña»? No está en la PoC; hoy se restablece a mano desde el panel de Supabase.
- (Auth) Confirmación por correo: el correo integrado de Supabase tiene un límite bajo de envíos y el enlace debe abrirse en el mismo navegador donde se creó la cuenta (flujo PKCE). Para la PoC se sugiere desactivar «Confirm email» en Supabase.
- (M1) La duración total (RF-28) suma solo los bloques; las pausas entre bloques se informan aparte. ¿Deben sumarse al total?
- (M1) En `intervals` y `emom`, cada intervalo muestra todos los ítems de su ronda; solo el Tabata alterna un ítem por intervalo (RF-62c). ¿Correcto?
- (M1) Ítem `c-shpc` en roles («5 con barra / 5 con mancuerna»): ¿qué peso se muestra a cada rol?
- (M1) Notas de nivel que nombran ejercicios fuera del WOD («4 fast burpees», «12 bar muscle ups; 6 wall walks»): hoy son solo texto y no entran en la lista de accesorios.
