/**
 * نظام صوت هجين: ملفات اختيارية من public/assets/audio مع أصوات Web Audio API
 * كبديل تلقائي عند غياب الملفات أو فشل تشغيلها.
 */
type AudioAssetKey =
  | 'engine'
  | 'horn'
  | 'gearShift'
  | 'skid'
  | 'refuel'
  | 'repair'
  | 'signal'
  | 'bump'
  | 'crash'
  | 'checkpoint';

const AUDIO_ASSET_FILES: Record<AudioAssetKey, string> = {
  engine: 'engine.mp3',
  horn: 'horn.mp3',
  gearShift: 'gear-shift.mp3',
  skid: 'skid.mp3',
  refuel: 'refuel.mp3',
  repair: 'repair.mp3',
  signal: 'signal.mp3',
  bump: 'bump.mp3',
  crash: 'crash.mp3',
  checkpoint: 'checkpoint.mp3',
};

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private skidGain: GainNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private fuelGain: GainNode | null = null;
  private fuelOsc: OscillatorNode | null = null;
  private muted = false;
  private initialized = false;
  private lastBumpTime = 0;
  private mediaClips = new Map<AudioAssetKey, HTMLAudioElement>();
  private requestedClips = new Set<AudioAssetKey>();
  private failedClips = new Set<AudioAssetKey>();

  constructor() {
    const base = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;
    for (const [key, file] of Object.entries(AUDIO_ASSET_FILES) as Array<[AudioAssetKey, string]>) {
      if (typeof Audio === 'undefined') break;
      const clip = new Audio(`${base}assets/audio/${file}`);
      clip.preload = 'none';
      clip.loop = key === 'engine' || key === 'horn' || key === 'skid' || key === 'refuel';
      clip.addEventListener('error', () => this.failedClips.add(key), {once: true});
      this.mediaClips.set(key, clip);
    }
  }

  private requestClip(key: AudioAssetKey): void {
    const clip = this.mediaClips.get(key);
    if (!clip || this.failedClips.has(key) || this.requestedClips.has(key)) return;
    this.requestedClips.add(key);
    clip.preload = 'auto';
    clip.load();
  }

  private playClip(key: AudioAssetKey, volume: number, loop = false, playbackRate = 1): boolean {
    if (this.muted) return false;
    const clip = this.mediaClips.get(key);
    if (!clip || this.failedClips.has(key)) return false;
    if (clip.readyState < 2) {
      this.requestClip(key);
      return false;
    }

    clip.loop = loop;
    clip.volume = Math.max(0, Math.min(1, volume));
    clip.playbackRate = Math.max(0.5, Math.min(2, playbackRate));
    if (loop && !clip.paused) return true;
    if (!loop) {
      try {
        clip.currentTime = 0;
      } catch {
        // بعض المتصفحات لا تسمح بإعادة ضبط المقطع قبل جاهزيته الكاملة.
      }
    }
    try {
      void clip.play().catch(() => this.failedClips.add(key));
      return true;
    } catch {
      this.failedClips.add(key);
      return false;
    }
  }

  private stopClip(key: AudioAssetKey): void {
    const clip = this.mediaClips.get(key);
    if (!clip) return;
    clip.pause();
    if (!clip.loop) {
      try {
        clip.currentTime = 0;
      } catch {
        // تجاهل تعذر إعادة موضع المقطع.
      }
    }
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.44;
      this.masterGain.connect(this.ctx.destination);

      // محرك شاص/هايلوكس
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 280;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 50;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 25;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // بوري مزدوج النغمة
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'bandpass';
      hornFilter.frequency.value = 820;
      hornFilter.Q.value = 1.6;
      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc1.frequency.value = 392;
      this.hornOsc2 = this.ctx.createOscillator();
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc2.frequency.value = 494;
      this.hornOsc1.connect(hornFilter);
      this.hornOsc2.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.masterGain);
      this.hornOsc1.start();
      this.hornOsc2.start();

      // صوت احتكاك الإطارات والفرامل / التفحيط (مستمر بضوضاء مفلترة)
      const bufLen = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
      const skidSource = this.ctx.createBufferSource();
      skidSource.buffer = noiseBuf;
      skidSource.loop = true;
      this.skidFilter = this.ctx.createBiquadFilter();
      this.skidFilter.type = 'bandpass';
      this.skidFilter.frequency.value = 1350;
      this.skidFilter.Q.value = 3.2;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      skidSource.connect(this.skidFilter);
      this.skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.masterGain);
      skidSource.start();

      // صوت مضخة تعبئة الوقود (نغمة خفيفة مستمرة عند التعبئة)
      this.fuelOsc = this.ctx.createOscillator();
      this.fuelOsc.type = 'sine';
      this.fuelOsc.frequency.value = 185;
      const fuelFilter = this.ctx.createBiquadFilter();
      fuelFilter.type = 'lowpass';
      fuelFilter.frequency.value = 420;
      this.fuelGain = this.ctx.createGain();
      this.fuelGain.gain.value = 0;
      this.fuelOsc.connect(fuelFilter);
      fuelFilter.connect(this.fuelGain);
      this.fuelGain.connect(this.masterGain);
      this.fuelOsc.start();

      this.initialized = true;
    } catch {
      // المتصفح منع الصوت
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.44, this.ctx.currentTime, 0.04);
    }
    for (const clip of this.mediaClips.values()) clip.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateEngine(rpmRatio: number, throttle: number, pitchBase: number, active: boolean): void {
    if (!this.initialized || !this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.stopClip('engine');
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.skidGain) this.skidGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const freq = (42 + rpmRatio * 138 + throttle * 16) * pitchBase;
    const engineVolume = 0.085 + throttle * 0.085 + rpmRatio * 0.06;
    if (this.playClip('engine', engineVolume, true, 0.72 + rpmRatio * 0.72)) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(freq * 0.5, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(175 + rpmRatio * 620 + throttle * 220, now, 0.05);
    this.engineGain.gain.setTargetAtTime(engineVolume, now, 0.05);
  }

  public updateSkid(intensity: number, isDirt: boolean): void {
    if (!this.initialized || !this.ctx || !this.skidGain || !this.skidFilter) return;
    const now = this.ctx.currentTime;
    if (intensity <= 0.01) this.stopClip('skid');
    if (intensity > 0.01 && this.playClip('skid', Math.min(0.24, intensity * 0.24), true, isDirt ? 0.86 : 1)) {
      this.skidGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    this.skidFilter.frequency.setTargetAtTime(isDirt ? 520 : 1480, now, 0.05);
    this.skidFilter.Q.setTargetAtTime(isDirt ? 1.0 : 4.2, now, 0.05);
    this.skidGain.gain.setTargetAtTime(Math.min(0.22, intensity * 0.22), now, 0.04);
  }

  /** صوت مضخة تعبئة الوقود — يرتفع التردد تدريجياً كلما امتلأ الخزان */
  public updateRefuel(active: boolean, fuelRatio: number): void {
    if (!this.initialized || !this.ctx || !this.fuelGain || !this.fuelOsc) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.stopClip('refuel');
      this.fuelGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    if (this.playClip('refuel', 0.14, true, 0.9 + fuelRatio * 0.25)) {
      this.fuelGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const pitch = 180 + fuelRatio * 290;
    this.fuelOsc.frequency.setTargetAtTime(pitch, now, 0.06);
    this.fuelGain.gain.setTargetAtTime(0.14, now, 0.05);
  }

  /** صوت إصلاح سريع (أداة ربط + رنة خفيفة) */
  public playRepair(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (this.playClip('repair', 0.72)) return;
    const now = this.ctx.currentTime;
    const notes = [330, 440, 660];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.075;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.2, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    });
  }

  /** صوت تعشيق القير العادي */
  public playGearShift(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (this.playClip('gearShift', 0.68)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.075);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** صوت تكتكة الغماز */
  public playSignalTick(on: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (this.playClip('signal', 0.24)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 920 : 680, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public setHorn(on: boolean): void {
    if (!this.initialized || !this.ctx || !this.hornGain) return;
    if (on && this.playClip('horn', 0.34, true)) {
      this.hornGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      return;
    }
    if (!on) this.stopClip('horn');
    this.hornGain.gain.setTargetAtTime(on ? 0.34 : 0.0, this.ctx.currentTime, 0.02);
  }

  public playBump(intensity = 0.5): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (this.playClip('bump', Math.max(0.15, Math.min(1, intensity)) * 0.42)) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBumpTime < 0.14) return;
    this.lastBumpTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const clamped = Math.max(0.15, Math.min(1, intensity));
    osc.frequency.setValueAtTime(92 + clamped * 38, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(clamped * 0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCrash(intensity = 0.8): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (this.playClip('crash', Math.max(0.2, Math.min(1, intensity)) * 0.65)) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1, intensity));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.25);
    gain.gain.setValueAtTime(clamped * 0.48, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);

    const bufLen = Math.floor(this.ctx.sampleRate * 0.22);
    const buffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 640;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(clamped * 0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playCheckpoint(victory = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (this.playClip('checkpoint', victory ? 0.78 : 0.56)) return;
    const now = this.ctx.currentTime;
    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.38);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.4);
    });
  }

  public dispose(): void {
    try {
      for (const clip of this.mediaClips.values()) clip.pause();
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.hornOsc1?.stop();
      this.hornOsc2?.stop();
      this.fuelOsc?.stop();
      this.ctx?.close();
    } catch {
      // تجاهل أخطاء الإغلاق المكرر
    }
    this.initialized = false;
  }
}
