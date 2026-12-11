/* SOS audio whistle (Morse beeps) + full-screen white strobe via Web Audio API. */

let ctx: AudioContext | null = null;
let active = false;

function beep(audio: AudioContext, at: number, duration: number): void {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'square';
  osc.frequency.value = 2500; // piercing rescue whistle tone
  gain.gain.setValueAtTime(0.35, at);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + duration);
}

/** One repeating SOS cycle: · · · — — — · · · */
async function sosCycle(audio: AudioContext): Promise<void> {
  const unit = 0.25;
  const pattern: number[] = [
    1, 1, 1, // S
    3, 3, 3, // O
    1, 1, 1, // S
  ];
  let t = audio.currentTime + 0.1;
  for (const beats of pattern) {
    beep(audio, t, beats * unit * 0.9);
    t += beats * unit + unit; // sound + intra-symbol gap
  }
  t += unit * 3; // letter gap
  await new Promise((r) => setTimeout(r, (t - audio.currentTime) * 1000));
}

export function startSosStrobe(): () => void {
  if (active) return () => {};
  active = true;

  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = ctx ?? new AudioCtor();
  void ctx.resume();

  const strobe = document.createElement('div');
  strobe.setAttribute(
    'style',
    'position:fixed;inset:0;z-index:9999;background:#fff;pointer-events:none;opacity:0;transition:opacity .05s'
  );
  document.body.appendChild(strobe);

  let stopped = false;
  (async () => {
    while (!stopped && ctx) {
      const flash = strobe.animate(
        [
          { opacity: 1, offset: 0 },
          { opacity: 0, offset: 0.5 },
          { opacity: 1, offset: 1 },
        ],
        { duration: 1000, iterations: 1 }
      );
      await sosCycle(ctx);
      flash.cancel();
    }
  })();

  return () => {
    stopped = true;
    active = false;
    strobe.remove();
  };
}
