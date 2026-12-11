import { GamePhase, GrannyBehaviorState, SoundtrackTheme } from './types';

function createManorReverbImpulse(ctx: BaseAudioContext, durationSec = 2.1): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = Math.random() * 2 - 1;
      // Dark wooden manor absorption via simple low-pass damping
      lp = lp * 0.68 + white * 0.32;
      const early = i < rate * 0.04 ? 0.55 : 1.0;
      data[i] = lp * Math.pow(1 - t, 2.35) * early * 0.55;
    }
  }
  return buffer;
}

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

interface ScoreBus {
  ctx: BaseAudioContext;
  dry: AudioNode;
  wet: AudioNode;
}

function scheduleBowedNote(
  bus: ScoreBus,
  when: number,
  freq: number,
  duration: number,
  gainAmount: number,
  brightnessHz = 360,
  glideRatio = 1.0,
): void {
  const { ctx, dry, wet } = bus;
  const oscMain = ctx.createOscillator();
  const oscSub = ctx.createOscillator();
  const oscHarm = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  const wetSend = ctx.createGain();

  oscMain.type = 'sawtooth';
  oscSub.type = 'triangle';
  oscHarm.type = 'sawtooth';

  oscMain.frequency.setValueAtTime(freq, when);
  oscSub.frequency.setValueAtTime(freq * 0.5, when);
  oscHarm.frequency.setValueAtTime(freq * 2.003, when);
  if (glideRatio !== 1.0) {
    oscMain.frequency.exponentialRampToValueAtTime(freq * glideRatio, when + duration * 0.72);
    oscSub.frequency.exponentialRampToValueAtTime(freq * 0.5 * glideRatio, when + duration * 0.72);
  }

  filter.type = 'lowpass';
  filter.Q.value = 3.2;
  filter.frequency.setValueAtTime(Math.max(120, brightnessHz * 0.55), when);
  filter.frequency.exponentialRampToValueAtTime(brightnessHz, when + Math.min(0.08, duration * 0.3));
  filter.frequency.exponentialRampToValueAtTime(Math.max(110, brightnessHz * 0.4), when + duration);

  const subGain = ctx.createGain();
  subGain.gain.value = 0.65;
  const harmGain = ctx.createGain();
  harmGain.gain.value = 0.24;

  const attack = Math.min(0.045, duration * 0.22);
  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(gainAmount, when + attack);
  env.gain.exponentialRampToValueAtTime(0.0008, when + duration);

  wetSend.gain.value = 0.36;

  oscMain.connect(filter);
  oscSub.connect(subGain);
  subGain.connect(filter);
  oscHarm.connect(harmGain);
  harmGain.connect(filter);

  filter.connect(env);
  env.connect(dry);
  env.connect(wetSend);
  wetSend.connect(wet);

  oscMain.start(when);
  oscSub.start(when);
  oscHarm.start(when);
  const stopAt = when + duration + 0.03;
  oscMain.stop(stopAt);
  oscSub.stop(stopAt);
  oscHarm.stop(stopAt);
}

function scheduleTimpaniThud(bus: ScoreBus, when: number, freq: number, volume: number): void {
  const { ctx, dry, wet } = bus;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const wetSend = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.45, when);
  osc.frequency.exponentialRampToValueAtTime(freq, when + 0.12);

  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, when + 0.42);
  wetSend.gain.value = 0.42;

  osc.connect(gain);
  gain.connect(dry);
  gain.connect(wetSend);
  wetSend.connect(wet);
  osc.start(when);
  osc.stop(when + 0.45);
}

function scheduleBrassStab(bus: ScoreBus, when: number, freqs: number[], duration: number, volume: number): void {
  const { ctx, dry, wet } = bus;
  const wetSend = ctx.createGain();
  wetSend.gain.value = 0.45;
  wetSend.connect(wet);

  for (const f of freqs) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, when);
    osc.frequency.linearRampToValueAtTime(f * 1.015, when + duration);

    filter.type = 'bandpass';
    filter.frequency.value = Math.min(2400, f * 2.2);
    filter.Q.value = 2.4;

    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(volume / freqs.length, when + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, when + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dry);
    env.connect(wetSend);
    osc.start(when);
    osc.stop(when + duration + 0.04);
  }
}

function scheduleHarpsichordPluck(bus: ScoreBus, when: number, freq: number, volume: number): void {
  const { ctx, dry, wet } = bus;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  const wetSend = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, when);
  filter.type = 'bandpass';
  filter.frequency.value = freq * 2.1;
  filter.Q.value = 2.8;

  env.gain.setValueAtTime(0.0001, when);
  env.gain.linearRampToValueAtTime(volume, when + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0008, when + 0.55);
  wetSend.gain.value = 0.48;

  osc.connect(filter);
  filter.connect(env);
  env.connect(dry);
  env.connect(wetSend);
  wetSend.connect(wet);
  osc.start(when);
  osc.stop(when + 0.6);
}

function scheduleScoreStep(
  bus: ScoreBus,
  theme: SoundtrackTheme,
  stepIndex: number,
  when: number,
  stepDur: number,
  threat: number,
  hunting: boolean,
): void {
  const clampedThreat = Math.max(0, Math.min(1, threat));

  if (theme === 'adaptive_jaws') {
    // Iconic JAWS two-note E1 (41.20 Hz) -> F1 (43.65 Hz) contrabass & cello ostinato
    const stepInBar = stepIndex % 8;
    const isRoot = stepInBar % 2 === 0;
    const baseFreq = isRoot ? 41.203 : 43.654; // E1 -> F1 minor second semitone dread
    const octaveDouble = clampedThreat > 0.48 ? 82.407 : 0;
    const bassVol = 0.14 + clampedThreat * 0.22;
    const bright = 220 + clampedThreat * 720;
    const noteLen = Math.max(0.11, stepDur * (isRoot ? 0.88 : 0.72));

    scheduleBowedNote(bus, when, baseFreq, noteLen, bassVol, bright, isRoot ? 0.992 : 1.012);
    if (octaveDouble > 0) {
      scheduleBowedNote(
        bus,
        when,
        isRoot ? 82.407 : 87.307,
        noteLen * 0.9,
        bassVol * 0.55,
        bright * 1.35,
      );
    }

    if (clampedThreat > 0.28 && (isRoot || clampedThreat > 0.58)) {
      scheduleTimpaniThud(bus, when, isRoot ? 41.2 : 46.2, 0.08 + clampedThreat * 0.2);
    }

    // Dissonant French horn / tritone string swells when Granny closes in or spots the player
    if (clampedThreat > 0.62 && stepInBar === 0) {
      scheduleBrassStab(
        bus,
        when,
        hunting ? [164.81, 174.61, 233.08, 311.13] : [164.81, 174.61, 220.0],
        Math.min(0.95, stepDur * 2.2),
        0.09 + clampedThreat * 0.12,
      );
    } else if (clampedThreat > 0.78 && stepInBar === 4) {
      scheduleBrassStab(bus, when, [329.63, 349.23, 466.16], Math.min(0.6, stepDur * 1.4), 0.11);
    }
    return;
  }

  if (theme === 'gothic_manor') {
    // Minor Victorian parlor motif: D3 - F3 - A3 - Bb3 - A3 - F3 - E3 - C#3
    const motif = [146.83, 174.61, 220.0, 233.08, 220.0, 174.61, 164.81, 138.59];
    const note = motif[stepIndex % motif.length];
    scheduleHarpsichordPluck(bus, when, note * 2, 0.09 + clampedThreat * 0.08);
    if (stepIndex % 2 === 0) {
      const pedal = stepIndex % 8 < 4 ? 73.42 : 55.0; // D2 -> A1
      scheduleBowedNote(bus, when, pedal, stepDur * 1.85, 0.13 + clampedThreat * 0.14, 240 + clampedThreat * 360);
    }
    if (clampedThreat > 0.55 && stepIndex % 4 === 0) {
      scheduleTimpaniThud(bus, when, 55.0, 0.12 + clampedThreat * 0.14);
    }
    if (hunting && stepIndex % 8 === 0) {
      scheduleBrassStab(bus, when, [220.0, 233.08, 277.18], Math.min(0.8, stepDur * 1.8), 0.12);
    }
    return;
  }

  // 'relentless_chase': Aggressive dark bass pulse + sharp horror dissonances
  const pulseNotes = [46.25, 46.25, 49.0, 46.25, 51.91, 49.0, 46.25, 43.65];
  const f = pulseNotes[stepIndex % pulseNotes.length];
  scheduleBowedNote(bus, when, f, stepDur * 0.85, 0.16 + clampedThreat * 0.18, 320 + clampedThreat * 680);
  if (stepIndex % 2 === 0) {
    scheduleTimpaniThud(bus, when, f, 0.14 + clampedThreat * 0.18);
  }
  if ((clampedThreat > 0.45 || hunting) && stepIndex % 4 === 2) {
    scheduleBrassStab(bus, when, [185.0, 196.0, 261.63], Math.min(0.45, stepDur * 1.3), 0.11);
  }
}

export class HorrorAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private muted = false;
  private lastHeartbeat = 0;

  private soundtrackTheme: SoundtrackTheme = 'adaptive_jaws';
  private musicActive = false;
  private nextNoteTime = 0;
  private musicStep = 0;

  private previewTimerId = 0;
  private previewPlaying = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.92;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0.45;

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = createManorReverbImpulse(this.ctx, 2.0);

      this.dryGain.connect(compressor);
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startAmbientDrone();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.7, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setSoundtrackTheme(theme: SoundtrackTheme): void {
    this.soundtrackTheme = theme;
    this.musicStep = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
  }

  public getSoundtrackTheme(): SoundtrackTheme {
    return this.soundtrackTheme;
  }

  public isStudioPreviewPlaying(): boolean {
    return this.previewPlaying;
  }

  public startStudioPreview(theme: SoundtrackTheme): void {
    this.unlock();
    this.stopStudioPreview();
    this.setSoundtrackTheme(theme);
    if (!this.ctx || !this.dryGain || !this.convolver) return;

    this.previewPlaying = true;
    let previewStep = 0;
    const totalSteps = 24;
    const startAudioTime = this.ctx.currentTime + 0.04;
    let cursor = startAudioTime;

    const bus: ScoreBus = {
      ctx: this.ctx,
      dry: this.dryGain,
      wet: this.convolver,
    };

    for (let i = 0; i < totalSteps; i++) {
      const progress = i / (totalSteps - 1);
      const threat = Math.min(1, progress * 1.15);
      const stepDur = theme === 'adaptive_jaws' ? 0.56 - threat * 0.34 : 0.42 - threat * 0.2;
      scheduleScoreStep(bus, theme, previewStep++, cursor, stepDur, threat, threat > 0.68);
      cursor += stepDur;
    }

    const totalMs = Math.max(400, (cursor - startAudioTime) * 1000);
    this.previewTimerId = window.setTimeout(() => {
      this.previewPlaying = false;
    }, totalMs);
  }

  public stopStudioPreview(): void {
    if (this.previewTimerId) {
      clearTimeout(this.previewTimerId);
      this.previewTimerId = 0;
    }
    this.previewPlaying = false;
  }

  public async renderSoundtrackPreviewWav(theme: SoundtrackTheme): Promise<Blob> {
    const sampleRate = 44100;
    const durationSec = 12;
    const offline = new OfflineAudioContext(2, sampleRate * durationSec, sampleRate);

    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 5;

    const dry = offline.createGain();
    dry.gain.value = 0.92;
    const wet = offline.createGain();
    wet.gain.value = 0.48;
    const conv = offline.createConvolver();
    conv.buffer = createManorReverbImpulse(offline, 2.0);

    dry.connect(comp);
    conv.connect(wet);
    wet.connect(comp);
    comp.connect(offline.destination);

    // Subtle sub room bed
    const drone = offline.createOscillator();
    const droneLp = offline.createBiquadFilter();
    const droneEnv = offline.createGain();
    drone.type = 'sawtooth';
    drone.frequency.value = 41.2;
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 110;
    droneEnv.gain.setValueAtTime(0.06, 0);
    droneEnv.gain.setValueAtTime(0.06, durationSec - 0.8);
    droneEnv.gain.linearRampToValueAtTime(0.0001, durationSec);
    drone.connect(droneLp);
    droneLp.connect(droneEnv);
    droneEnv.connect(dry);
    drone.start(0);
    drone.stop(durationSec);

    const bus: ScoreBus = { ctx: offline, dry, wet: conv };
    let cursor = 0.08;
    let step = 0;
    while (cursor < durationSec - 0.6) {
      const progress = cursor / durationSec;
      const threat = progress < 0.25 ? 0.18 : progress < 0.65 ? 0.55 : 0.96;
      const stepDur =
        theme === 'adaptive_jaws'
          ? 0.62 - threat * 0.39
          : theme === 'gothic_manor'
            ? 0.44 - threat * 0.18
            : 0.36 - threat * 0.16;
      scheduleScoreStep(bus, theme, step++, cursor, stepDur, threat, threat > 0.72);
      cursor += stepDur;
    }

    const rendered = await offline.startRendering();
    return encodeWavFromAudioBuffer(rendered);
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.dryGain || this.droneOsc) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = 41.2;
    filter.type = 'lowpass';
    filter.frequency.value = 105;
    gain.gain.value = 0.055;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    osc.start();
    this.droneOsc = osc;
    this.droneGain = gain;
  }

  public setDroneActive(active: boolean): void {
    this.musicActive = active;
    if (!this.ctx || !this.droneGain) return;
    this.droneGain.gain.setTargetAtTime(active ? 0.06 : 0.015, this.ctx.currentTime, 0.15);
    if (active) {
      this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.08);
    }
  }

  public updateMusic(
    threat: number,
    behavior: GrannyBehaviorState,
    phase: GamePhase,
  ): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    if (phase !== 'playing' || !this.musicActive || this.previewPlaying) return;
    if (behavior === 'stunned') return;

    const now = this.ctx.currentTime;
    if (this.nextNoteTime < now - 0.25) {
      this.nextNoteTime = now + 0.02;
    }

    const hunting = behavior === 'chase' || behavior === 'windup' || behavior === 'attack';
    const effectiveThreat = Math.max(0, Math.min(1, hunting ? Math.max(0.72, threat) : threat));

    // Only pulse quiet JAWS ostinato above minimum proximity/suspicion, or keep low tension cadence
    const stepDur =
      this.soundtrackTheme === 'adaptive_jaws'
        ? 0.92 - effectiveThreat * 0.67 // 65 BPM calm -> 240 eighth-pulse when hunting!
        : this.soundtrackTheme === 'gothic_manor'
          ? 0.56 - effectiveThreat * 0.26
          : 0.42 - effectiveThreat * 0.2;

    const bus: ScoreBus = {
      ctx: this.ctx,
      dry: this.dryGain,
      wet: this.convolver,
    };

    const scheduleAhead = 0.16;
    while (this.nextNoteTime < now + scheduleAhead) {
      // Keep calm stealth subtle in adaptive_jaws until Granny comes within ~18m or searches
      const playThisBeat =
        this.soundtrackTheme !== 'adaptive_jaws' ||
        effectiveThreat > 0.12 ||
        this.musicStep % 2 === 0;
      if (playThisBeat) {
        scheduleScoreStep(
          bus,
          this.soundtrackTheme,
          this.musicStep,
          this.nextNoteTime,
          stepDur,
          effectiveThreat,
          hunting,
        );
      }
      this.musicStep += 1;
      this.nextNoteTime += stepDur;
    }
  }

  public playJumpScare(variant: 0 | 1 | 2 = 0): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const bus: ScoreBus = { ctx: this.ctx, dry: this.dryGain, wet: this.convolver };

    // 1. Sub-bass chest slam
    scheduleTimpaniThud(bus, now, 34, 0.52);

    // 2. White-noise static/breath transient burst
    const len = Math.floor(this.ctx.sampleRate * 0.48);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.34));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(variant === 2 ? 1950 : 1450, now);
    nFilter.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.dryGain);
    nGain.connect(this.convolver);
    noise.start(now);

    // 3. Visceral dissonant bowed shriek cluster (3 distinct horror chords per variant)
    const clusters: Record<0 | 1 | 2, number[]> = {
      0: [277.18, 293.66, 587.33, 830.61],
      1: [311.13, 329.63, 622.25, 932.33],
      2: [246.94, 261.63, 523.25, 739.99],
    };
    for (const freq of clusters[variant]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * (variant === 1 ? 1.14 : 0.88), now + 0.68);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.74);
      osc.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.convolver);
      osc.start(now);
      osc.stop(now + 0.78);
    }
  }

  public playLightFlickerZap(): void {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.setValueAtTime(240, now + 0.035);
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 6.5;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playRelicPickup(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.dryGain || !this.convolver) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.14, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.06 + 0.65);
      osc.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.convolver);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.7);
    });
  }

  public playClockChime(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    [329.63, 293.66, 261.63, 196.0].forEach((freq, i) => {
      if (!this.ctx || !this.dryGain || !this.convolver) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.22);
      gain.gain.setValueAtTime(0.18, now + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.22 + 1.15);
      osc.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.convolver);
      osc.start(now + i * 0.22);
      osc.stop(now + i * 0.22 + 1.2);
    });
  }

  public playFootstep(sprinting: boolean, crouching: boolean): void {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitchJitter = 0.92 + Math.random() * 0.16;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime((sprinting ? 105 : 78) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.09);

    const vol = crouching ? 0.05 : sprinting ? 0.24 : 0.12;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.dryGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDoorCreak(opening: boolean): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(opening ? 140 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 240 : 120, now + 0.35);

    filter.type = 'bandpass';
    filter.frequency.value = 460;
    filter.Q.value = 5;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    gain.connect(this.convolver);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playPickup(): void {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const now = this.ctx.currentTime;
    [520, 740].forEach((freq, idx) => {
      if (!this.ctx || !this.dryGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.14, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.16);
      osc.connect(gain);
      gain.connect(this.dryGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.18);
    });
  }

  public playUnlock(kind: 'padlock' | 'wire' | 'crowbar' | 'safe' | 'locked'): void {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'locked') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.setValueAtTime(75, now + 0.06);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.dryGain);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    if (kind === 'wire') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.15);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else if (kind === 'crowbar') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.25);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.1);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }

    osc.connect(gain);
    gain.connect(this.dryGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playDecoyCrash(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.28;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    gain.connect(this.convolver);
    src.start(now);
  }

  public updateHeartbeat(distance: number, elapsed: number): void {
    if (this.muted || !this.ctx || !this.dryGain || distance > 11) return;
    const intensity = Math.max(0, Math.min(1, 1 - distance / 11));
    const interval = 0.95 - intensity * 0.55;
    if (elapsed - this.lastHeartbeat < interval) return;
    this.lastHeartbeat = elapsed;

    const now = this.ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      if (!this.ctx || !this.dryGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, now + offset);
      osc.frequency.exponentialRampToValueAtTime(24, now + offset + 0.12);
      gain.gain.setValueAtTime((0.12 + intensity * 0.25) * (idx === 0 ? 1 : 0.75), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(this.dryGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  public playGrannyCue(cue: 'heard_noise' | 'spotted' | 'windup' | 'hit'): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    if (cue === 'spotted') {
      [311, 330, 622].forEach((f) => {
        if (!this.ctx || !this.dryGain || !this.convolver) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.linearRampToValueAtTime(f * 1.04, now + 0.35);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);
        osc.start(now);
        osc.stop(now + 0.48);
      });
    } else if (cue === 'heard_noise') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.28);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.dryGain);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (cue === 'windup') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.32);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.dryGain);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (cue === 'hit') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.convolver);
      osc.start(now);
      osc.stop(now + 0.48);
    }
  }

  public playEscapeFanfare(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    [261.6, 329.6, 392.0, 523.2].forEach((freq, i) => {
      if (!this.ctx || !this.dryGain || !this.convolver) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.16, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.85);
      osc.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.convolver);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.9);
    });
  }

  public playBatteryPickup(): void {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const now = this.ctx.currentTime;
    [660, 990].forEach((freq, i) => {
      if (!this.ctx || !this.dryGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      gain.gain.setValueAtTime(0.14, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.14);
      osc.connect(gain);
      gain.connect(this.dryGain);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.15);
    });
  }

  public playPowerRestore(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const clunk = this.ctx.createOscillator();
    const clunkGain = this.ctx.createGain();
    clunk.type = 'square';
    clunk.frequency.setValueAtTime(110, now);
    clunk.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    clunkGain.gain.setValueAtTime(0.26, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    clunk.connect(clunkGain);
    clunkGain.connect(this.dryGain);
    clunk.start(now);
    clunk.stop(now + 0.2);

    [196, 293.7, 392].forEach((freq, i) => {
      if (!this.ctx || !this.dryGain || !this.convolver) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.08 + i * 0.06);
      gain.gain.setValueAtTime(0.16, now + 0.08 + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75 + i * 0.06);
      osc.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.convolver);
      osc.start(now + 0.08 + i * 0.06);
      osc.stop(now + 0.8 + i * 0.06);
    });
  }

  public playGrannyStunned(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.45);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.dryGain);
    gain.connect(this.convolver);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playTrapDisarm(): void {
    if (this.muted || !this.ctx || !this.dryGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.dryGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBoilerSteam(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 0.95);
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.sin((i / bufLen) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.7;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.9);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.dryGain);
    nGain.connect(this.convolver);
    noise.start(now);

    const clang = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(98, now);
    clang.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    cGain.gain.setValueAtTime(0.26, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    clang.connect(cGain);
    cGain.connect(this.dryGain);
    clang.start(now);
    clang.stop(now + 0.4);
  }

  public playBelfryToll(): void {
    if (this.muted || !this.ctx || !this.dryGain || !this.convolver) return;
    const now = this.ctx.currentTime;
    const pitches = [146.83, 185.0, 220.0];
    pitches.forEach((base, idx) => {
      const t = now + idx * 0.42;
      [1, 2.01, 2.98].forEach((mult, pIdx) => {
        if (!this.ctx || !this.dryGain || !this.convolver) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = pIdx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(base * mult, t);
        const amp = pIdx === 0 ? 0.22 : 0.08 / pIdx;
        gain.gain.setValueAtTime(amp, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
        osc.connect(gain);
        gain.connect(this.dryGain);
        gain.connect(this.convolver);
        osc.start(t);
        osc.stop(t + 1.85);
      });
    });
  }

  public dispose(): void {
    this.stopStudioPreview();
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
      } catch {
        // ignore
      }
      this.droneOsc = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
