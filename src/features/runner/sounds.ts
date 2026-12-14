import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import type { RunCue } from './store';

/**
 * Pitidos de la ejecución (docs/02 §4.3): corto en 3-2-1, largo al empezar trabajo, doble al
 * cambiar de paso o de bloque, triple al terminar. Se usan elementos de audio (expo-audio) y no
 * Web Audio porque en iOS el interruptor de silencio apaga Web Audio.
 * Safari solo deja sonar un elemento de audio que ya sonó dentro de un gesto: `unlockAudio`
 * debe llamarse en el toque de Iniciar (RNF-04) o de «Activar sonido» tras una recarga.
 */
const SOURCES = {
  tick: require('../../../assets/sounds/tick.wav'),
  go: require('../../../assets/sounds/go.wav'),
  change: require('../../../assets/sounds/change.wav'),
  finish: require('../../../assets/sounds/finish.wav'),
} as const;
type Sound = keyof typeof SOURCES;

let players: Record<Sound, AudioPlayer> | null = null;
/** Reproductores que se están desbloqueando en silencio; un aviso real los saca de aquí. */
const unlocking = new Set<AudioPlayer>();

export const isAudioUnlocked = () => players !== null;

/** Llamar sincrónicamente dentro del gesto del usuario. */
export function unlockAudio() {
  void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  const created = players ?? (Object.fromEntries(Object.entries(SOURCES).map(([k, src]) => [k, createAudioPlayer(src)])) as Record<Sound, AudioPlayer>);
  players = created;
  for (const player of Object.values(created)) {
    unlocking.add(player);
    player.muted = true;
    player.play();
  }
  setTimeout(() => {
    for (const player of unlocking) {
      player.pause();
      void player.seekTo(0);
      player.muted = false;
    }
    unlocking.clear();
  }, 250);
}

function play(sound: Sound) {
  const player = players?.[sound];
  if (!player) return;
  unlocking.delete(player);
  player.muted = false;
  void player.seekTo(0);
  player.play();
}

/** Vibración (navigator.vibrate en Android web; iOS Safari no vibra). */
function vibrate(kind: 'short' | 'long' | 'finish') {
  const run =
    kind === 'finish'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(kind === 'long' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
  void run.catch(() => {});
}

/** Aviso al entrar en un paso (RF-62). */
export function signalCue(cue: RunCue) {
  switch (cue) {
    case 'start':
      play('go');
      vibrate('long');
      break;
    case 'change':
    case 'end':
      play('change');
      vibrate('short');
      break;
    case 'finish':
      play('finish');
      vibrate('finish');
      break;
    default:
      break;
  }
}

/** Pitido 3-2-1. */
export function signalCountdown() {
  play('tick');
  vibrate('short');
}
