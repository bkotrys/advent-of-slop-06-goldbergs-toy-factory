// Each impact is a short recording synthesized in memory the first time it is needed.
// Buffer sources can overlap naturally while the simulation controls their timing.
type Toy = 'duck' | 'robot' | 'rocket';
type Sound = 'marble' | 'wood' | 'ratchet' | 'stamp' | 'belt' | 'squeak'
  | 'chime' | 'whoosh' | 'charge' | 'vent' | 'whistle';
const toySounds: Record<Toy, Sound> = { duck: 'squeak', robot: 'chime', rocket: 'whoosh' };
type Cue = readonly [second: number, sound: Sound, pitch: number, volume: number];

const cues: readonly Cue[] = [
  [0.04, 'marble', 1.23, 0.65],
  [0.48, 'marble', 1.13, 0.3],
  [0.84, 'marble', 1.05, 0.34],
  [1.18, 'ratchet', 0.85, 0.65],
  [1.53, 'marble', 0.93, 0.75],
  [2.04, 'marble', 1.07, 0.38],
  [2.55, 'marble', 1.17, 0.4],
  [2.93, 'marble', 1.21, 0.38],
  [3.22, 'wood', 0.96, 0.9],
  [3.39, 'wood', 1.06, 0.82],
  [3.56, 'wood', 0.98, 0.78],
  [3.73, 'wood', 1.11, 0.77],
  [3.9, 'wood', 1.14, 0.84],
  [4.08, 'ratchet', 0.78, 0.9],
  [4.53, 'ratchet', 0.92, 0.39],
  [4.91, 'ratchet', 1.04, 0.38],
  [5.23, 'ratchet', 1.12, 0.36],
  [5.51, 'ratchet', 1.18, 0.35],
  [5.75, 'ratchet', 1.24, 0.34],
  [5.96, 'ratchet', 1.29, 0.33],
  [6.23, 'wood', 0.7, 0.8],
  [6.87, 'stamp', 0.86, 1],
  [7.86, 'stamp', 1.14, 0.78],
  [8.45, 'belt', 0.92, 0.59],
  [8.75, 'belt', 1.0, 0.52],
  [9.0, 'belt', 1.08, 0.49],
  [9.23, 'belt', 1.05, 0.46],
  [9.46, 'belt', 1.05, 0.45],
  [9.7, 'belt', 1.02, 0.44],
  [9.97, 'belt', 0.97, 0.44],
  [10.29, 'belt', 0.9, 0.46],
  [10.64, 'wood', 0.84, 0.52],
  [10.98, 'squeak', 1.0, 0.92],
];

const duration: Record<Sound, number> = {
  marble: 0.24,
  wood: 0.13,
  ratchet: 0.14,
  stamp: 0.35,
  belt: 0.12,
  squeak: 0.51,
  chime: 0.79,
  whoosh: 0.80,
  charge: 0.88,
  vent: 0.43,
  whistle: 0.66,
};
const tau = Math.PI * 2;

function renderSound(context: AudioContext, sound: Sound) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(duration[sound] * rate), rate);
  const samples = buffer.getChannelData(0);
  let phase = 0;
  let lastNoise = 0;
  let air = 0;
  const airLeak = 1 - Math.exp(-tau * 1700 / rate);
  let seed = 173;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    const hiss = (noise - lastNoise) * 0.5;
    lastNoise = noise;
    air += airLeak * (noise - air);
    let sample: number;
    switch (sound) {
      case 'marble':
        sample =
          0.42 * Math.sin(tau * 1180 * t) * Math.exp(-36 * t) +
          0.31 * Math.sin(tau * 3010 * t) * Math.exp(-65 * t) +
          0.19 * hiss * Math.exp(-260 * t);
        break;
      case 'wood':
        sample =
          (Math.sin(tau * 614 * t) * 0.55 + Math.sin(tau * 1422 * t) * 0.22) * Math.exp(-75 * t) +
          0.6 * noise * Math.exp(-330 * t);
        break;
      case 'ratchet':
        sample =
          (0.38 * Math.sin(tau * 1573 * t) + 0.24 * Math.sin(tau * 2590 * t) + 0.35 * hiss) *
          (Math.exp(-102 * t) + 0.62 * Math.exp(-103 * Math.abs(t - 0.027)));
        break;
      case 'stamp':
        sample =
          0.9 * Math.sin(tau * (68 * t + 0.79 * (1 - Math.exp(-73 * t)))) * Math.exp(-22 * t) +
          0.42 * noise * Math.exp(-105 * t) +
          0.16 * Math.sin(tau * 430 * t) * Math.exp(-37 * t);
        break;
      case 'belt':
        sample = (0.65 * Math.sin(tau * 218 * t) + 0.24 * noise) * Math.exp(-72 * t);
        break;
      case 'charge':
        // A quiet continuous pipe resonance. Playback rate rises as pressure builds.
        sample = 0.54 * air + 0.13 * Math.sin(tau * 275 * t) + 0.05 * Math.sin(tau * 550 * t);
        break;
      case 'vent':
        sample = (0.78 * air + 0.19 * hiss) * (1 - Math.exp(-44 * t)) * Math.exp(-11 * t);
        break;
      case 'whistle': {
        const frequency = 365 + 625 * Math.exp(-4.7 * t) + 24 * Math.sin(tau * 10 * t);
        phase += tau * frequency / rate;
        const valve = (1 - Math.exp(-45 * t)) * Math.exp(-5.3 * t);
        sample = (0.5 * Math.sin(phase) + 0.18 * Math.sin(phase * 2) + 0.44 * air) * valve;
        break;
      }
      case 'chime': {
        const age = t < 0.13 ? t : t < 0.27 ? t - 0.13 : t - 0.27;
        const note = t < 0.13 ? 523.25 : t < 0.27 ? 659.25 : 783.99;
        const attack = 1 - Math.exp(-180 * age);
        const bell = 0.49 * Math.sin(tau * note * age) + 0.13 * Math.sin(tau * note * 2.71 * age);
        sample = attack * (bell * Math.exp(-12 * age) + 0.37 * noise * Math.exp(-170 * age));
        break;
      }
      case 'whoosh': {
        const speed = Math.sin(Math.PI * t / duration.whoosh);
        phase += tau * (150 + 590 * speed * speed) / rate;
        const fan = (0.24 + 0.13 * Math.sin(phase * 0.19)) * Math.sin(phase);
        sample = speed * speed * (fan + 0.67 * air);
        break;
      }
      case 'squeak': {
        // A compressed rubber reed squeals on the way in, then gasps as it reinflates.
        const release = t >= 0.25;
        const age = release ? t - 0.25 : t;
        const pitch = release
          ? 530 + 330 * Math.exp(-17 * age)
          : 520 + 670 * (1 - Math.exp(-33 * age)) - 450 * age;
        phase += (tau * (pitch + 19 * Math.sin(tau * 33 * t))) / rate;
        const reed = Math.sin(phase) + 0.39 * Math.sin(2 * phase) + 0.21 * Math.sin(3 * phase);
        const envelope = (1 - Math.exp(-135 * age)) * Math.exp(-(release ? 22 : 12) * age);
        sample = (0.53 * reed + 0.06 * hiss) * envelope * (release ? 0.77 : 1);
        break;
      }
    }
    const edge = Math.min(1, t / 0.0015, (samples.length - 1 - i) / (0.007 * rate));
    samples[i] = sample * edge;
  }
  return buffer;
}

export class FactoryAudio {
  private context?: AudioContext;
  private muted = false;
  private buffers = new Map<Sound, AudioBuffer>();
  private voices = new Map<AudioBufferSourceNode, GainNode>();
  private toy: Toy = 'duck';
  private lastTest = -1;
  private chargeVoice?: AudioBufferSourceNode;

  setToy(kind: Toy): void {
    this.toy = kind;
  }

  enable(): void {
    if (this.muted) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      // Browsers without audio support can still operate the machine.
    }
  }

  setMuted(value: boolean): void {
    this.muted = value;
    if (value) this.stop();
  }

  tick(previousTime: number, time: number): void {
    if (this.muted || !this.context || time <= previousTime) return;
    // Skip stale impacts after a background tab or a jump along the timeline.
    const earliest = Math.max(previousTime, time - 0.14);
    for (const [at, sound, pitch, volume] of cues) {
      if (at > earliest && at <= time) {
        this.play(sound === 'squeak' ? toySounds[this.toy] : sound, pitch, volume);
      }
    }
  }

  squeak(): void {
    this.testToy('duck');
  }

  testToy(kind: Toy): void {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    if (now - this.lastTest < 0.18) return;
    this.lastTest = now;
    this.play(toySounds[kind], 0.96 + Math.random() * 0.08, 0.91);
  }

  boiler(action: 'charge' | 'strike' | 'vent', fault: 'none' | 'flat' | 'overblown' = 'none'): void {
    const context = this.context;
    if (!context || this.muted) return;
    if (action === 'charge') {
      if (this.chargeVoice) return;
      const source = this.play('charge', 0.78, 0.48, true);
      if (!source) return;
      this.chargeVoice = source;
      const now = context.currentTime;
      source.playbackRate.setValueAtTime(0.78, now);
      source.playbackRate.exponentialRampToValueAtTime(2.1, now + 2.4);
      return;
    }
    if (this.chargeVoice) {
      const gain = this.voices.get(this.chargeVoice);
      gain?.gain.setTargetAtTime(0, context.currentTime, 0.005);
      this.chargeVoice.stop(context.currentTime + 0.03);
      this.chargeVoice = undefined;
    }
    if (action === 'strike') this.play('stamp', fault === 'flat' ? 0.61 : 0.82, 0.95);
    if (fault === 'overblown') this.play('whistle', 1, 0.9);
    else if (action === 'vent') this.play('vent', 1.06, 0.71);
  }

  stop(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const [source, gain] of this.voices) {
      gain.gain.setTargetAtTime(0, now, 0.003);
      source.stop(now + 0.02);
    }
    this.lastTest = -1;
    this.chargeVoice = undefined;
  }

  private play(sound: Sound, pitch: number, volume: number, loop = false) {
    const context = this.context;
    if (!context || this.muted) return;
    let buffer = this.buffers.get(sound);
    if (!buffer) {
      buffer = renderSound(context, sound);
      this.buffers.set(sound, buffer);
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = pitch;
    gain.gain.value = 0.29 * volume;
    source.connect(gain).connect(context.destination);
    this.voices.set(source, gain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      this.voices.delete(source);
    };
    source.start();
    return source;
  }
}
