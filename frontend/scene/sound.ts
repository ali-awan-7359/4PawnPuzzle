import { soundOn } from "@/lib/settings";

/* Every sound is made on the spot, so there is nothing to download. */

let audio: AudioContext | undefined;
let noise: AudioBuffer | undefined;

/** Browsers only allow sound once the player has touched something. */
function ready() {
  if (!soundOn.get() || !navigator.userActivation?.hasBeenActive) return null;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return { audio, noise };
}

function fade(context: AudioContext, volume: number, at: number, length: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(context.destination);
  return gain;
}

function tone(from: number, to: number, volume: number, length: number, wait = 0) {
  const on = ready();
  if (!on) return;
  const at = on.audio.currentTime + wait;
  const voice = on.audio.createOscillator();
  voice.frequency.setValueAtTime(from, at);
  voice.frequency.exponentialRampToValueAtTime(to, at + length);
  voice.connect(fade(on.audio, volume, at, length));
  voice.start(at);
  voice.stop(at + length);
}

function grit(pitch: number, volume: number, length: number, wait = 0) {
  const on = ready();
  if (!on) return;
  const at = on.audio.currentTime + wait;
  const source = on.audio.createBufferSource();
  source.buffer = on.noise;
  const filter = on.audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = pitch;
  filter.Q.value = 1.4;
  source.connect(filter).connect(fade(on.audio, volume, at, length));
  source.start(at, Math.random() * 0.2, length);
}

export const sound = {
  lift() {
    grit(2600, 0.05, 0.05);
  },
  /** Stone set down on stone. `weight` runs from 0 to 1. */
  land(weight: number) {
    tone(150 - weight * 50, 48, 0.16 + weight * 0.3, 0.16 + weight * 0.14);
    grit(1100 - weight * 400, 0.12 + weight * 0.12, 0.07);
  },
  blocked() {
    tone(120, 90, 0.12, 0.08);
    tone(110, 80, 0.12, 0.09, 0.09);
  },
  shatter() {
    grit(700, 0.5, 0.35);
    for (let i = 0; i < 12; i++) {
      const pitch = 1400 + Math.random() * 3200;
      tone(pitch, pitch * 0.9, 0.03, 0.06 + Math.random() * 0.12, 0.02 + Math.random() * 0.4);
    }
  },
  win() {
    [220, 277.2, 329.6, 440, 554.4, 659.3].forEach((pitch, i) =>
      tone(pitch, pitch, 0.07, 2.4 - i * 0.15, i * 0.11),
    );
  },
};
