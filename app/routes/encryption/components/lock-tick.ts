let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

const TICK_SECONDS = 0.025;
const MAX_TICKS = 26;

function getAudio() {
  if (!context) {
    context = new AudioContext();
    const length = Math.floor(context.sampleRate * TICK_SECONDS);
    noise = context.createBuffer(1, length, context.sampleRate);
    const data = noise.getChannelData(0);
    // White noise with a sharp decay baked in: a short, dry click.
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 5;
    }
  }
  if (context.state === "suspended") void context.resume();
  return { context, noise: noise as AudioBuffer };
}

function scheduleTick(context: AudioContext, noise: AudioBuffer, at: number) {
  // The click of the detent: noise through a band-pass, pitched slightly
  // differently each time so a run of ticks doesn't sound mechanical-perfect.
  const click = context.createBufferSource();
  click.buffer = noise;
  click.playbackRate.value = 0.85 + Math.random() * 0.3;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3200;
  band.Q.value = 1.2;
  const clickGain = context.createGain();
  clickGain.gain.value = 0.2;
  click.connect(band).connect(clickGain).connect(context.destination);
  click.start(at);

  // A faint metallic ring under the click.
  const ring = context.createOscillator();
  ring.type = "triangle";
  ring.frequency.value = 2100 + Math.random() * 200;
  const ringGain = context.createGain();
  ringGain.gain.setValueAtTime(0.03, at);
  ringGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
  ring.connect(ringGain).connect(context.destination);
  ring.start(at);
  ring.stop(at + 0.035);
}

/** Plays one tick per detent passed, spread out like a spinning dial. */
export function playLockTicks(steps: number) {
  const count = Math.min(Math.abs(Math.round(steps)), MAX_TICKS);
  if (count === 0 || typeof window === "undefined" || !("AudioContext" in window)) return;

  const { context, noise } = getAudio();
  const spacing = Math.min(0.04, 0.4 / count);
  const start = context.currentTime + 0.005;
  for (let i = 0; i < count; i++) {
    scheduleTick(context, noise, start + i * spacing);
  }
}
