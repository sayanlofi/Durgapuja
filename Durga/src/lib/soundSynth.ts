// Web Audio API Synthesizer for Dhak drum rhythm & Conch Shell blow sound
class SoundSynth {
  private ctx: AudioContext | null = null;
  private isDhakPlaying = false;
  private dhakTimer: any = null;

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Play a single Dhak stroke sound
  playDhakBeat(isLow = false) {
    try {
      this.initCtx();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      const now = this.ctx.currentTime;
      osc.type = isLow ? 'sine' : 'triangle';
      
      // Frequency sweep for traditional Dhak resonance
      osc.frequency.setValueAtTime(isLow ? 110 : 260, now);
      osc.frequency.exponentialRampToValueAtTime(isLow ? 45 : 90, now + 0.18);

      gain.gain.setValueAtTime(isLow ? 0.4 : 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.25);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }

  // Play Conch Shell (Shankh) blow sound with Web Audio synth
  playConchSound() {
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const duration = 2.5;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      // Conch fundamental pitch with swelling pitch bend
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(285, now + 0.8);
      osc.frequency.linearRampToValueAtTime(270, now + duration);

      // Low pass filter for warm organic shell timbre
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(450, now);
      filter.frequency.linearRampToValueAtTime(750, now + 0.5);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      console.warn('Conch sound error:', e);
    }
  }

  // Toggle looping Dhak rhythm pattern (Ta-Dhina-Dhina-Tak)
  startDhakLoop() {
    if (this.isDhakPlaying) return;
    this.initCtx();
    this.isDhakPlaying = true;

    let step = 0;
    const rhythmPattern = [
      { low: true, delay: 0 },
      { low: false, delay: 200 },
      { low: false, delay: 400 },
      { low: true, delay: 700 },
      { low: false, delay: 900 }
    ];

    const loop = () => {
      if (!this.isDhakPlaying) return;
      const current = rhythmPattern[step % rhythmPattern.length];
      this.playDhakBeat(current.low);
      step++;
      this.dhakTimer = setTimeout(loop, 300);
    };

    loop();
  }

  stopDhakLoop() {
    this.isDhakPlaying = false;
    if (this.dhakTimer) clearTimeout(this.dhakTimer);
  }

  getIsDhakPlaying() {
    return this.isDhakPlaying;
  }
}

export const soundSynth = new SoundSynth();
