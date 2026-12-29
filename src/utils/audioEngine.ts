import { EQ_FREQUENCIES } from '../data/themes';

/**
 * Lightweight Web Audio API engine for local audio files.
 * Provides a real 10-band BiquadFilterNode parametric equalizer,
 * preamp gain control, and real-time FFT spectrum data for both
 * the Equalizer canvas and audio-reactive Afterglow visualizer.
 */
class HaloAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private preamp: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private eqEnabled = true;
  private bandsDb: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private preampDb = 0;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.crossOrigin = 'anonymous';
  }

  private ensureGraph() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.source = this.ctx.createMediaElementSource(this.audio);
    this.preamp = this.ctx.createGain();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

    this.filters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = this.ctx!.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.4;
      f.gain.value = this.eqEnabled ? this.bandsDb[idx] ?? 0 : 0;
      return f;
    });

    let lastNode: AudioNode = this.source;
    lastNode.connect(this.preamp);
    lastNode = this.preamp;
    for (const f of this.filters) {
      lastNode.connect(f);
      lastNode = f;
    }
    lastNode.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.applyPreamp();
  }

  private applyPreamp() {
    if (!this.preamp || !this.ctx) return;
    const linear = this.eqEnabled ? Math.pow(10, this.preampDb / 20) : 1;
    this.preamp.gain.setTargetAtTime(linear, this.ctx.currentTime, 0.02);
  }

  get element(): HTMLAudioElement {
    return this.audio;
  }

  async loadAndPlay(url: string): Promise<void> {
    this.ensureGraph();
    if (this.audio.src !== url) {
      this.audio.src = url;
    }
    await this.audio.play();
  }

  async play(): Promise<void> {
    this.ensureGraph();
    await this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  seek(ms: number): void {
    if (Number.isFinite(this.audio.duration)) {
      this.audio.currentTime = Math.max(0, Math.min(this.audio.duration, ms / 1000));
    }
  }

  setVolume(vol01: number): void {
    this.audio.volume = Math.max(0, Math.min(1, vol01));
  }

  setEqualizer(enabled: boolean, bandsDb: number[], preampDb: number): void {
    this.eqEnabled = enabled;
    this.bandsDb = bandsDb;
    this.preampDb = preampDb;
    if (!this.ctx) return;
    this.applyPreamp();
    this.filters.forEach((f, idx) => {
      const target = enabled ? bandsDb[idx] ?? 0 : 0;
      f.gain.setTargetAtTime(target, this.ctx!.currentTime, 0.025);
    });
  }

  getSpectrum(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyser || !this.freqData) return null;
    this.analyser.getByteFrequencyData(this.freqData);
    return this.freqData;
  }

  getBassEnergy(): number {
    const spec = this.getSpectrum();
    if (!spec || spec.length === 0) return 0;
    let sum = 0;
    const count = Math.min(10, spec.length);
    for (let i = 0; i < count; i++) sum += spec[i];
    return sum / (count * 255);
  }
}

export const audioEngine = new HaloAudioEngine();
