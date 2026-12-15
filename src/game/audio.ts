import type { AudioSettings } from './types';

export class RacingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private driftSource: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private nitroSource: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private settings: AudioSettings = {
    sfxEnabled: true,
    engineEnabled: true,
    musicEnabled: true,
    masterVolume: 0.75,
    gyroEnabled: false,
    autoAccelerateMobile: true,
    cameraDistance: 'close',
  };

  private isRacing = false;

  public updateSettings(s: AudioSettings): void {
    this.settings = { ...s };
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(s.masterVolume, this.ctx.currentTime, 0.04);
    }
    if (!s.engineEnabled || !this.isRacing) {
      this.silenceContinuous();
    }
    if (s.musicEnabled && this.ctx && this.musicTimer === null) {
      this.startMusicLoop();
    } else if (!s.musicEnabled && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
      this.setupContinuousNodes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.settings.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private setupContinuousNodes(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    // Engine Roar
    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'triangle';
    this.engineOsc1.frequency.value = 55;
    this.engineOsc2.frequency.value = 110;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineFilter.Q.value = 2.5;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc1.start();
    this.engineOsc2.start();

    // Tire Drift Screech
    this.driftSource = this.ctx.createBufferSource();
    this.driftSource.buffer = this.noiseBuffer;
    this.driftSource.loop = true;
    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1450;
    this.driftFilter.Q.value = 5.5;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    this.driftSource.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain);
    this.driftSource.start();

    // Nitro Jet Whoosh
    this.nitroSource = this.ctx.createBufferSource();
    this.nitroSource.buffer = this.noiseBuffer;
    this.nitroSource.loop = true;
    this.nitroFilter = this.ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.value = 900;
    this.nitroFilter.Q.value = 1.2;
    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;
    this.nitroSource.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    this.nitroSource.start();
  }

  public setRacingActive(active: boolean): void {
    this.isRacing = active;
    if (!active) {
      this.silenceContinuous();
    }
  }

  private silenceContinuous(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
    this.driftGain?.gain.setTargetAtTime(0, now, 0.05);
    this.nitroGain?.gain.setTargetAtTime(0, now, 0.05);
  }

  public updateTelemetry(rpmRatio: number, drifting: boolean, nitroActive: boolean, speedRatio: number): void {
    if (!this.ctx || !this.isRacing || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.settings.engineEnabled && this.engineOsc1 && this.engineOsc2 && this.engineFilter && this.engineGain) {
      const baseFreq = 48 + rpmRatio * 145 + (nitroActive ? 28 : 0);
      this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(280 + rpmRatio * 950 + (nitroActive ? 400 : 0), now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.08 + speedRatio * 0.07, now, 0.05);
    } else if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
    }

    if (this.settings.sfxEnabled && this.driftGain && this.driftFilter) {
      const targetDrift = drifting && speedRatio > 0.2 ? 0.095 : 0;
      this.driftGain.gain.setTargetAtTime(targetDrift, now, 0.04);
      this.driftFilter.frequency.setTargetAtTime(1250 + speedRatio * 550, now, 0.05);
    } else if (this.driftGain) {
      this.driftGain.gain.setTargetAtTime(0, now, 0.04);
    }

    if (this.settings.sfxEnabled && this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.14 : 0, now, 0.04);
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 1300 : 600, now, 0.06);
    } else if (this.nitroGain) {
      this.nitroGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.settings.sfxEnabled) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isGo ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174, now + 0.22);
    }
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.36 : 0.18));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.38 : 0.2));
  }

  public playCollision(intensity = 0.6): void {
    if (!this.settings.sfxEnabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.28, 0.12 + intensity * 0.16), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playTakedown(): void {
    if (!this.settings.sfxEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.14, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.3);
    });
  }

  public playEngineStartup(): void {
    this.unlock();
    if (!this.settings.engineEnabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(42, now);
    osc1.frequency.exponentialRampToValueAtTime(165, now + 0.28);
    osc1.frequency.exponentialRampToValueAtTime(64, now + 0.72);

    osc2.frequency.setValueAtTime(84, now);
    osc2.frequency.exponentialRampToValueAtTime(330, now + 0.28);
    osc2.frequency.exponentialRampToValueAtTime(128, now + 0.72);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1200, now + 0.26);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.75);
    filter.Q.value = 3.0;

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.8);
    osc2.stop(now + 0.8);
  }

  public playFinishFanfare(won: boolean): void {
    if (!this.settings.sfxEnabled || !this.ctx || !this.masterGain) return;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 329.63];
    const now = this.ctx.currentTime;
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      g.gain.setValueAtTime(0.15, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.38);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.4);
    });
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const bassNotes = [55, 55, 65.41, 55, 73.42, 55, 82.41, 73.42];
    const arpNotes = [220, 261.63, 329.63, 392, 440, 329.63, 293.66, 261.63];

    this.musicTimer = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      this.musicStep++;

      // Driving phonk/synthwave kick on 0, 4, 8, 12
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.11);
        kg.gain.setValueAtTime(this.isRacing ? 0.14 : 0.08, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kg);
        kg.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.14);
      }

      // Snare / clap on 4, 12
      if (step % 8 === 4 && this.noiseBuffer) {
        const sn = this.ctx.createBufferSource();
        sn.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1200;
        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(this.isRacing ? 0.07 : 0.04, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        sn.connect(hp);
        hp.connect(sg);
        sg.connect(this.masterGain);
        sn.start(now);
        sn.stop(now + 0.1);
      }

      // Rolling synth bassline
      const bass = this.ctx.createOscillator();
      const bf = this.ctx.createBiquadFilter();
      const bg = this.ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bassNotes[Math.floor(step / 2) % bassNotes.length], now);
      bf.type = 'lowpass';
      bf.frequency.setValueAtTime(this.isRacing ? 440 : 280, now);
      bg.gain.setValueAtTime(this.isRacing ? 0.055 : 0.032, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      bass.connect(bf);
      bf.connect(bg);
      bg.connect(this.masterGain);
      bass.start(now);
      bass.stop(now + 0.13);

      // Melodic synth arp (subtle during loading/garage, full energy in races)
      if ((this.isRacing && step % 2 === 1) || (!this.isRacing && step % 4 === 2)) {
        const lead = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(arpNotes[step % arpNotes.length], now);
        lg.gain.setValueAtTime(this.isRacing ? 0.032 : 0.022, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + (this.isRacing ? 0.1 : 0.24));
        lead.connect(lg);
        lg.connect(this.masterGain);
        lead.start(now);
        lead.stop(now + (this.isRacing ? 0.11 : 0.26));
      }
    }, 135);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.silenceContinuous();
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.driftSource?.stop();
      this.nitroSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
