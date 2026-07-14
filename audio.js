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
}

// Global Audio Emitter singleton
const audio = new DojoAudioEngine();
