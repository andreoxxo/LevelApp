# M2 — Ejecución guiada (diseño corto)

**Por qué:** la prueba en el gimnasio depende de que cada atleta corra el WOD en su celular, guiado por reloj, sonido y vibración, aunque bloquee la pantalla (docs/04 M2, RF-60…69).

**Metas:** `app/w/[slug]/run.tsx` recorre la línea de tiempo del motor (`compile` + `clock`); muestra bloque/categoría, paso, ejercicios resueltos, cronómetro ≥ 88 px, barra de progreso, tiempo total y del tope, «Sigue»; botones Pausa / principal contextual / Siguiente bloque / Salir (con confirmación). **No metas:** guardar sesión y resultados en Supabase, registro de pesos (M4). **Anti-meta:** un reloj que se desfase al volver de segundo plano.

## Enfoques
1. **Store Zustand persistido que guarda la línea de tiempo compilada + `ClockState`** (elegido). Al recargar no hace falta volver a pedir el WOD ni el catálogo; las acciones reciben `now`, así que se prueban con Jest.
2. Persistir solo slug/nivel/sexo y recompilar al recargar: depende de la red y de que el WOD no cambie entre medio.
3. Reloj en un hook con `useReducer`: no sobrevive a la recarga (RNF-08).

## Decisiones (mías, corregibles)
- **Carga del WOD:** slug `demo` usa `fixtures/wod-2026-10-24.json` empacado; cualquier otro slug lee `wods` publicado por `slug`. El catálogo (`uses_barbell`, `implement`) se pide a `exercises` por `id` (o por `slug` en el demo).
- **Antes de Iniciar:** pantalla con nombre del WOD, nivel (perfil por defecto, cambiable solo aquí, RF-51) y sexo si el perfil no lo tiene (no se guarda en el perfil). El toque en **Iniciar** desbloquea el audio (RNF-04).
- **Audio:** `expo-audio` con pitidos WAV generados (`assets/sounds/`); todos los reproductores se «tocan» en silencio en el gesto de Iniciar. Se eligen elementos de audio (no Web Audio) porque en iOS el interruptor de silencio apaga Web Audio. Aviso: corto 3-2-1, largo al empezar trabajo, doble al cambiar de bloque/paso, triple al terminar (docs/02 §4.3).
- **3-2-1:** se emite cuando el restante del paso cruza 3, 2, 1 s y el paso siguiente es trabajo (o es la cuenta regresiva de bloque). No suena en ráfaga al volver de segundo plano (salto > 1,5 s entre cuadros). Si el navegador sigue corriendo el reloj con la pestaña oculta (Android/Chrome, ~1 cuadro/s), los pitidos siguen sonando: se deja así porque ayuda al atleta. Death By: cada minuto suena como inicio de trabajo, con su 3-2-1.
- **Vibración:** adaptador `src/lib/vibrate` (`navigator.vibrate` en web; nada en iOS Safari).
- **Pantalla encendida:** `expo-keep-awake` durante toda la ejecución, también en pausa; se vuelve a pedir al volver a primer plano (el navegador suelta el Wake Lock al ocultar la pestaña).
- **Colores de fase:** trabajo = `in-progress` amarillo; descanso = `info` azul; cuenta regresiva y transición = `warning` ámbar; pausa = `scheduled`; fin = `success`. Siempre con la palabra de la fase escrita (no solo color). Se anota en docs/01 §8.
- **Cronómetro:** si el paso tiene fin por tiempo, cuenta hacia atrás; si es abierto con tope, muestra lo transcurrido del tope y aparte «quedan»; si es abierto sin tope, transcurrido del paso.
- **Botón principal:** «Empezar bloque X» (transición abierta), «Siguiente tramo» / «Terminé» (abierto en tope: «Terminé» en el último), «Fallé» (Death By), «Siguiente» (abierto sin tope). En pasos por tiempo no aparece; en pausa se oculta. Un segundo toque sobre un paso que ya cambió se ignora (doble toque con los dedos sudados).
- **Fin:** pantalla «WOD terminado» con tiempo total; el registro de resultados llega en M4.
