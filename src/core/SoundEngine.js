/**
 * AllHazards 2.0 — Steam-Grade Adaptive Orchestral/Tactical Audio & Taiwan 119 Foley Engine
 * Pure zero-download WebAudio API with:
 * - Synthesized Stereo Hall Convolution Reverb + Master Dynamics Compressor
 * - Adaptive 4-Theme Multi-Stem Music Sequencer (LOBBY / SETUP / OPS [Calm->Tense->Climax] / AAR)
 * - Authentic Layered EMS Foley SFX (VHF Fire Radio Squelch, Distant 119 Siren, Tourniquet Ratchet,
 *   ECG Monitor Beep, START Combo Harmonics, Megaphone PA Pulse, Tactical Radar Lock)
 * - Mobile iOS/Android Auto-Unlock on first gesture + 3-mode audio toggle ('full' | 'sfx' | 'mute')
 */

const AUDIO_MODE_KEY = 'allhazards_audio_mode_v2';

// Musical frequencies (Hz) — D minor / Dorian cinematic palette
const NOTE = {
  D2: 73.42, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81,
  D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63,
  D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25,
  D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0
};

// Chord progressions for each dramatic game state
const PROGRESSIONS = {
  LOBBY: [
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.E4, NOTE.F4], arp: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.E5] },
    { bass: NOTE.Bb2, pad: [NOTE.Bb2, NOTE.F3, NOTE.D4, NOTE.A4], arp: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5] },
    { bass: NOTE.C3, pad: [NOTE.C3, NOTE.G3, NOTE.E4, NOTE.A4], arp: [NOTE.E4, NOTE.G4, NOTE.C5, NOTE.E5] },
    { bass: NOTE.A2, pad: [NOTE.A2, NOTE.E3, NOTE.C4, NOTE.G4], arp: [NOTE.E4, NOTE.A4, NOTE.C5, NOTE.G5] }
  ],
  SETUP: [
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.F4], arp: [NOTE.A3, NOTE.D4, NOTE.F4, NOTE.A4] },
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.E4], arp: [NOTE.A3, NOTE.E4, NOTE.F4, NOTE.A4] },
    { bass: NOTE.Bb2, pad: [NOTE.Bb2, NOTE.F3, NOTE.D4], arp: [NOTE.F3, NOTE.Bb3, NOTE.D4, NOTE.F4] },
    { bass: NOTE.A2, pad: [NOTE.A2, NOTE.E3, NOTE.C4], arp: [NOTE.E3, NOTE.A3, NOTE.C4, NOTE.E4] }
  ],
  OPS: [
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.F4], arp: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5] },
    { bass: NOTE.C3, pad: [NOTE.C3, NOTE.G3, NOTE.E4], arp: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5] },
    { bass: NOTE.Bb2, pad: [NOTE.Bb2, NOTE.F3, NOTE.D4], arp: [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4] },
    { bass: NOTE.A2, pad: [NOTE.A2, NOTE.E3, NOTE.A3], arp: [NOTE.A3, NOTE.E4, NOTE.G4, NOTE.A4] }
  ],
  AAR_WIN: [
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.Fs4], arp: [NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.D5] },
    { bass: NOTE.G2, pad: [NOTE.G3, NOTE.D4, NOTE.A4], arp: [NOTE.G4, NOTE.A4, NOTE.D5, NOTE.Fs5] },
    { bass: NOTE.A2, pad: [NOTE.A3, NOTE.E4, NOTE.A4], arp: [NOTE.E4, NOTE.A4, NOTE.D5, NOTE.E5] },
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.Fs4], arp: [NOTE.Fs4, NOTE.A4, NOTE.D5, NOTE.A5] }
  ],
  AAR_SOLEMN: [
    { bass: NOTE.D2, pad: [NOTE.D3, NOTE.A3, NOTE.F4], arp: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5] },
    { bass: NOTE.Bb2, pad: [NOTE.Bb2, NOTE.F3, NOTE.D4], arp: [NOTE.D4, NOTE.F4, NOTE.Bb4, NOTE.A4] },
    { bass: NOTE.G2, pad: [NOTE.G2, NOTE.D3, NOTE.Bb3], arp: [NOTE.G3, NOTE.Bb3, NOTE.D4, NOTE.G4] },
    { bass: NOTE.A2, pad: [NOTE.A2, NOTE.E3, NOTE.A3], arp: [NOTE.E4, NOTE.A4, NOTE.C5, NOTE.E5] }
  ]
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.noiseBuffer = null;

    this.mode = this._loadMode(); // 'full' | 'sfx' | 'mute'
    this.theme = 'LOBBY';
    this.intensity = 0; // 0 = calm/normal, 1 = urgent, 2 = climax
    this.stepIndex = 0;
    this.timerId = null;
    this.unlocked = false;
    this.listeners = new Set();

    if (typeof window !== 'undefined') {
      const unlockOnce = () => {
        this.unlock();
        window.removeEventListener('pointerdown', unlockOnce, true);
        window.removeEventListener('keydown', unlockOnce, true);
      };
      window.addEventListener('pointerdown', unlockOnce, true);
      window.addEventListener('keydown', unlockOnce, true);
    }
  }

  _loadMode() {
    try {
      const saved = localStorage.getItem(AUDIO_MODE_KEY);
      if (saved === 'full' || saved === 'sfx' || saved === 'mute') return saved;
    } catch {
      // ignore
    }
    return 'full';
  }

  getMode() {
    return this.mode;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify() {
    this.listeners.forEach((fn) => fn(this.mode));
  }

  cycleMode() {
    const order = ['full', 'sfx', 'mute'];
    const next = order[(order.indexOf(this.mode) + 1) % order.length];
    this.setMode(next);
    return next;
  }

  setMode(nextMode) {
    if (nextMode !== 'full' && nextMode !== 'sfx' && nextMode !== 'mute') return;
    this.mode = nextMode;
    try {
      localStorage.setItem(AUDIO_MODE_KEY, nextMode);
    } catch {
      // ignore
    }
    this.unlock();
    this._applyGains();
    if (nextMode === 'full') {
      this._startSequencer();
    } else {
      this._stopSequencer();
    }
    if (nextMode !== 'mute') {
      this.playTap();
    }
    this._notify();
  }

  unlock() {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        // Master Dynamics Compressor for studio-mastered Steam polish
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.006;
        comp.release.value = 0.18;

        this.masterGain = ctx.createGain();
        this.musicGain = ctx.createGain();
        this.sfxGain = ctx.createGain();

        // Synthesized 1.9s Stereo Studio Hall Impulse Response (zero external .wav download!)
        this.reverbNode = ctx.createConvolver();
        this.reverbNode.buffer = this._createReverbImpulse(ctx, 1.9, 2.6);
        const reverbWet = ctx.createGain();
        reverbWet.gain.value = 0.28;

        this.musicGain.connect(comp);
        this.musicGain.connect(this.reverbNode);
        this.sfxGain.connect(comp);
        this.sfxGain.connect(this.reverbNode);
        this.reverbNode.connect(reverbWet);
        reverbWet.connect(comp);

        comp.connect(this.masterGain);
        this.masterGain.connect(ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(ctx);
        this._applyGains();
      } catch {
        return false;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (this.mode === 'full' && !this.timerId) {
      this._startSequencer();
    }
    return true;
  }

  _applyGains() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const mVol = this.mode === 'full' ? 0.34 : 0.0001;
    const sVol = this.mode === 'mute' ? 0.0001 : 0.56;
    this.masterGain.gain.setTargetAtTime(this.mode === 'mute' ? 0.0001 : 0.9, now, 0.05);
    this.musicGain.gain.setTargetAtTime(mVol, now, 0.12);
    this.sfxGain.gain.setTargetAtTime(sVol, now, 0.04);
  }

  _createReverbImpulse(ctx, duration = 1.9, decay = 2.6) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return buf;
  }

  _createNoiseBuffer(ctx) {
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setMusicState(theme, intensity = 0) {
    const validTheme = PROGRESSIONS[theme] ? theme : 'LOBBY';
    const nextInt = Math.max(0, Math.min(2, intensity));
    const themeChanged = this.theme !== validTheme;
    this.theme = validTheme;
    this.intensity = nextInt;
    if (themeChanged && this.timerId) {
      this._stopSequencer();
      if (this.mode === 'full' && this.unlocked) {
        this._startSequencer();
      }
    }
  }

  _getStepMs() {
    // 8th-note grid per theme BPM
    if (this.theme === 'OPS') return this.intensity >= 2 ? 245 : 262; // ~114-122 BPM
    if (this.theme === 'SETUP') return 312; // ~96 BPM tactical recon
    if (this.theme === 'AAR_WIN' || this.theme === 'AAR_SOLEMN') return 390; // ~76 BPM resolution
    return 326; // ~92 BPM cinematic lobby
  }

  _startSequencer() {
    if (this.timerId || this.mode !== 'full' || !this.ctx) return;
    this.stepIndex = 0;
    const stepMs = this._getStepMs();
    this._tickStep();
    this.timerId = setInterval(() => this._tickStep(), stepMs);
  }

  _stopSequencer() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  _tickStep() {
    if (!this.ctx || this.ctx.state !== 'running' || this.mode !== 'full') return;
    const now = this.ctx.currentTime + 0.02;
    const prog = PROGRESSIONS[this.theme] || PROGRESSIONS.LOBBY;
    const bar = Math.floor(this.stepIndex / 8) % prog.length;
    const beat8 = this.stepIndex % 8;
    const chord = prog[bar];
    const stepSec = this._getStepMs() / 1000;

    // 1. Warm Orchestral Pad on bar downbeat (beat8 === 0)
    if (beat8 === 0) {
      chord.pad.forEach((freq, idx) => {
        this._playPadVoice(freq, now, stepSec * 8.1, this.theme === 'OPS' ? 0.048 : 0.055, idx % 2 === 0 ? -5 : 5);
      });
      // Deep Sub-Bass foundation
      this._playBass(chord.bass, now, stepSec * (this.theme === 'OPS' ? 3.8 : 7.6), 0.14);
    }

    // 2. Theme-Specific Arpeggio / Cinematic Rhodes / Driving Ostinato
    if (this.theme === 'LOBBY') {
      if (beat8 % 2 === 0) {
        const arpNote = chord.arp[(beat8 / 2) % chord.arp.length];
        this._playRhodes(arpNote, now, stepSec * 2.4, 0.085);
      }
    } else if (this.theme === 'SETUP') {
      // Pulsing filtered tactical bass on every 8th note (XCOM / 911 Operator recon pulse!)
      this._playPulseBass(chord.bass * 2, now, stepSec * 0.65, beat8 % 2 === 0 ? 0.095 : 0.052);
      if (beat8 === 0 || beat8 === 5) {
        this._playRhodes(chord.arp[beat8 === 0 ? 2 : 3], now, stepSec * 1.9, 0.055);
      }
    } else if (this.theme === 'OPS') {
      // Layer 0 (Always active): Tight hybrid percussion + pulsing bass
      if (beat8 === 0 || beat8 === 4) {
        this._playKick(now, 0.19);
      }
      if (beat8 % 2 === 1) {
        this._playHat(now, 0.036);
      }
      this._playPulseBass(chord.bass * 2, now, stepSec * 0.6, beat8 % 2 === 0 ? 0.105 : 0.062);

      // Layer 1 (Tense — Unstable Red / Shortage / Crisis): Driving staccato strings + cinematic toms!
      if (this.intensity >= 1) {
        const ost = chord.arp[beat8 % chord.arp.length];
        this._playStaccatoString(ost, now, stepSec * 0.72, 0.068);
        if (beat8 === 3 || beat8 === 6) {
          this._playKick(now, 0.12, 92);
        }
      }

      // Layer 2 (Climax — Final 35s / Surge): Heroic octave lead + crisp snare pulse!
      if (this.intensity >= 2) {
        if (beat8 === 2 || beat8 === 6) {
          this._playSnare(now, 0.075);
        }
        if (beat8 === 0 || beat8 === 3 || beat8 === 6) {
          this._playStaccatoString(chord.arp[3] * 2, now, stepSec * 1.4, 0.052);
        }
      }
    } else {
      // AAR_WIN / AAR_SOLEMN — Emotional solo piano resolution
      if (beat8 === 0 || beat8 === 2 || beat8 === 4 || beat8 === 6) {
        const idx = (beat8 / 2) % chord.arp.length;
        this._playRhodes(chord.arp[idx], now, stepSec * 3.1, 0.092);
      }
    }

    this.stepIndex = (this.stepIndex + 1) % (prog.length * 8);
  }

  _playPadVoice(freq, t, dur, vol, detuneCents = 0) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime(detuneCents, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.theme === 'OPS' ? 780 : 620, t);
    filter.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.6, dur * 0.25));
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  _playBass(freq, t, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  _playPulseBass(freq, t, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(480 + this.intensity * 260, t);
    flt.frequency.exponentialRampToValueAtTime(140, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  _playRhodes(freq, t, dur, vol) {
    const ctx = this.ctx;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 2, t);
    const g2 = ctx.createGain();
    g2.gain.value = 0.16;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc1.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.musicGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.05);
    osc2.stop(t + dur + 0.05);
  }

  _playStaccatoString(freq, t, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq * 2.2, t);
    flt.Q.value = 1.4;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  _playKick(t, vol = 0.2, startHz = 128) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  _playHat(t, vol = 0.04) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 7200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  _playSnare(t, vol = 0.08) {
    if (!this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1850;
    flt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.14);
  }

  // ============================================================================
  // STEAM-QUALITY LAYERED TACTICAL & MEDICAL FOLEY SFX
  // ============================================================================

  _canSfx() {
    if (this.mode === 'mute') return false;
    if (!this.ctx) this.unlock();
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  playTap() {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(360, t + 0.035);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playTriageTag(ok = true, combo = 1) {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (ok) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];
      [base, base * 1.5].forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, t + idx * 0.055);
        g.gain.setValueAtTime(0.0001, t + idx * 0.055);
        g.gain.linearRampToValueAtTime(0.16, t + idx * 0.055 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.055 + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + idx * 0.055);
        osc.stop(t + idx * 0.055 + 0.28);
      });
    } else {
      // Muted double low tone on triage error
      [210, 165].forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 520;
        osc.frequency.setValueAtTime(hz, t + idx * 0.09);
        g.gain.setValueAtTime(0.14, t + idx * 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.09 + 0.16);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + idx * 0.09);
        osc.stop(t + idx * 0.09 + 0.18);
      });
    }
  }

  playLsi(type) {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (type === 'airway' && this.noiseBuffer) {
      // Realistic soft airway breath whoosh
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(650, t);
      flt.frequency.linearRampToValueAtTime(1400, t + 0.22);
      flt.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.36);
    } else if (type === 'tourniquet') {
      // 3-click mechanical CAT tourniquet windlass ratchet!
      [0, 0.065, 0.13].forEach((off, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(900 + i * 160, t + off);
        osc.frequency.exponentialRampToValueAtTime(340, t + off + 0.03);
        g.gain.setValueAtTime(0.13, t + off);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.036);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + off);
        osc.stop(t + off + 0.045);
      });
    } else {
      // Pressure dressing / IV kit warm confirmation chime
      [440, 659.25].forEach((hz, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t + i * 0.06);
        g.gain.setValueAtTime(0.14, t + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.06 + 0.2);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t + i * 0.06);
        osc.stop(t + i * 0.06 + 0.22);
      });
    }
  }

  playRadioSquelch() {
    if (!this._canSfx() || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 2100;
    flt.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.095);

    const beep = ctx.createOscillator();
    const bg = ctx.createGain();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1280, t + 0.075);
    bg.gain.setValueAtTime(0.075, t + 0.075);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    beep.connect(bg);
    bg.connect(this.sfxGain);
    beep.start(t + 0.075);
    beep.stop(t + 0.15);
  }

  playSirenPass() {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Subtle atmospheric distant Taiwan 119 dual-tone ambulance siren swell
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    flt.type = 'lowpass';
    flt.frequency.value = 1150;
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.setValueAtTime(880, t + 0.24);
    osc.frequency.setValueAtTime(660, t + 0.48);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.82);
  }

  playPlaceFacility() {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Tactical drop thud + crisp sonar confirmation lock
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(150, t);
    thud.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    tg.gain.setValueAtTime(0.22, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(t);
    thud.stop(t + 0.16);

    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(880, t + 0.05);
    pg.gain.setValueAtTime(0.12, t + 0.05);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    ping.connect(pg);
    pg.connect(this.sfxGain);
    ping.start(t + 0.05);
    ping.stop(t + 0.36);
  }

  playMegaphone() {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.18);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  playCrisisAlert() {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [0, 0.22].forEach((off) => {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      flt.type = 'lowpass';
      flt.frequency.value = 950;
      osc.frequency.setValueAtTime(220, t + off);
      osc.frequency.linearRampToValueAtTime(185, t + off + 0.18);
      g.gain.setValueAtTime(0.18, t + off);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.2);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + off);
      osc.stop(t + off + 0.22);
    });
  }

  playActFanfare() {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [NOTE.D4, NOTE.A4, NOTE.D5, NOTE.Fs5].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t + i * 0.085);
      g.gain.setValueAtTime(0.0001, t + i * 0.085);
      g.gain.linearRampToValueAtTime(0.17, t + i * 0.085 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.085 + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.085);
      osc.stop(t + i * 0.085 + 0.6);
    });
  }

  playEcgBeep(urgent = false) {
    if (!this._canSfx()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1040 : 880, t);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.085);
  }
}

export const soundEngine = new SoundEngine();
