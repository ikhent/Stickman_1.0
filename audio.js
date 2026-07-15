/**
 * Procedural Audio Engine using the HTML5 Web Audio API.
 * This synthesizes game sound effects dynamically in the browser,
 * eliminating the need for external MP3 audio assets.
 */

class DojoAudioEngine {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
  }

  // Initialize the audio context on user interaction (required by browsers)
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API not supported in this browser:", e);
    }
  }

  // Helper to create a gain node (volume controller)
  createGainNode(duration, startVal = 0.3, endVal = 0.001) {
    if (!this.ctx) return null;
    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(startVal, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(endVal, this.ctx.currentTime + duration);
    gainNode.connect(this.ctx.destination);
    return gainNode;
  }

  // Play a quick low-pass white noise punch sound
  playPunch() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const duration = 0.08;
    const gainNode = this.createGainNode(duration, 0.4, 0.01);
    if (!gainNode) return;

    // Pitch sweep oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + duration);
    osc.connect(gainNode);

    // Noise component for texture
    const noise = this.createNoiseNode(duration, 300);
    if (noise) {
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
      noise.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start();
    }

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // Play a deep kick sound (lower pitch, longer decay, more sub frequency)
  playKick() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const duration = 0.18;
    const gainNode = this.createGainNode(duration, 0.5, 0.01);
    if (!gainNode) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, this.ctx.currentTime + duration);
    osc.connect(gainNode);

    // Noise component (kick impact slap)
    const noise = this.createNoiseNode(0.04, 150);
    if (noise) {
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.04);
      noise.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start();
    }

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // Play hit impact sound (loud white noise explosion + square wave ring)
  playHit() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const duration = 0.22;
    const gainNode = this.createGainNode(duration, 0.6, 0.005);
    if (!gainNode) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + duration);
    osc.connect(gainNode);

    // Highpass noise for crackle/smash
    const noise = this.createNoiseNode(duration, 1200);
    if (noise) {
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.4, this.ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
      noise.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start();
    }

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // Metallic shield block sound (high pass square wave ping)
  playBlock() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const duration = 0.12;
    const gainNode = this.createGainNode(duration, 0.35, 0.01);
    if (!gainNode) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + duration);
    osc.connect(gainNode);

    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(800, this.ctx.currentTime);
    subOsc.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + duration);
    subOsc.connect(gainNode);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
    subOsc.start();
    subOsc.stop(this.ctx.currentTime + duration);
  }

  // Subtle jump sweep sound
  playJump() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const duration = 0.15;
    const gainNode = this.createGainNode(duration, 0.12, 0.005);
    if (!gainNode) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(320, this.ctx.currentTime + duration);
    osc.connect(gainNode);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // Dramatic descending sweep for KO
  playKO() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const duration = 1.0;
    const gainNode = this.createGainNode(duration, 0.5, 0.001);
    if (!gainNode) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + duration);
    
    // Add a low-pass sweep
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, this.ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + duration);

    osc.connect(filter);
    filter.connect(gainNode);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // Upbeat arpeggio for victory screen
  playWin() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
    const noteDuration = 0.12;

    notes.forEach((freq, idx) => {
      const start = now + idx * noteDuration;
      const gainNode = this.ctx.createGain();
      gainNode.gain.setValueAtTime(0.2, start);
      gainNode.gain.exponentialRampToValueAtTime(0.005, start + 0.3);
      gainNode.connect(this.ctx.destination);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.connect(gainNode);

      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  // Create temporary audio buffer of white noise
  createNoiseNode(duration, filterFreq = 1000) {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = buffer;

    // Filter noise to make it warmer/cooler
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, this.ctx.currentTime);

    noiseSource.connect(filter);
    return noiseSource;
  }

  // Hadouken fire: rising electrical charge burst
  playHadouken() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;

    // Rising electric buzz
    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.35, now);
    gainNode.gain.linearRampToValueAtTime(0.0, now + 0.55);
    gainNode.connect(this.ctx.destination);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(180, now);
    osc1.frequency.exponentialRampToValueAtTime(600, now + 0.25);
    osc1.frequency.exponentialRampToValueAtTime(300, now + 0.55);
    osc1.connect(gainNode);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(90, now);
    osc2.frequency.exponentialRampToValueAtTime(400, now + 0.3);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.15, now); g2.gain.linearRampToValueAtTime(0, now + 0.4);
    osc2.connect(g2); g2.connect(this.ctx.destination);

    osc1.start(now); osc1.stop(now + 0.55);
    osc2.start(now); osc2.stop(now + 0.4);
  }

  // Sword swing: sharp metallic whoosh + ring
  playSwordSwing() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Whoosh noise burst
    const bufLen = this.ctx.sampleRate * 0.3;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0, now);
    noiseGain.gain.linearRampToValueAtTime(0.5, now + 0.04);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3000, now);
    filter.frequency.linearRampToValueAtTime(800, now + 0.28);
    filter.Q.value = 2;
    noise.connect(filter); filter.connect(noiseGain); noiseGain.connect(this.ctx.destination);
    noise.start(now); noise.stop(now + 0.3);

    // Metallic ring
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.4);
    const ringGain = this.ctx.createGain();
    ringGain.gain.setValueAtTime(0.25, now + 0.05);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(ringGain); ringGain.connect(this.ctx.destination);
    osc.start(now + 0.05); osc.stop(now + 0.45);
  }

  // Arrow fire: quick bowstring twang + whistle
  playArrow() {
    this.init();
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Twang
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.25);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.25);

    // Arrow whistle
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(900, now + 0.05);
    osc2.frequency.linearRampToValueAtTime(400, now + 0.3);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.12, now + 0.05);
    g2.gain.linearRampToValueAtTime(0.0, now + 0.3);
    osc2.connect(g2); g2.connect(this.ctx.destination);
    osc2.start(now + 0.05); osc2.stop(now + 0.3);
  }
}

// Global Audio Emitter singleton
const audio = new DojoAudioEngine();
