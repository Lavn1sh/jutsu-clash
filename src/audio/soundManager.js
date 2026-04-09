/**
 * SoundManager - Web Audio API sound effects
 * 
 * Generates synthesized sound effects for jutsus and game events
 * using the Web Audio API (no external audio files needed).
 */

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.isEnabled = true;
    this.masterVolume = 0.4;
  }

  /**
   * Initialize audio context (must be called from user interaction)
   */
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Play a jutsu sound based on element
   */
  playJutsu(element) {
    if (!this.isEnabled || !this.ctx) return;
    
    switch (element) {
      case 'fire':   this._playFire(); break;
      case 'water':  this._playWater(); break;
      case 'lightning': this._playLightning(); break;
      case 'earth':  this._playEarth(); break;
      case 'wind':   this._playWind(); break;
    }
  }

  /**
   * Play hit sound
   */
  playHit() {
    if (!this.isEnabled || !this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.6, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  /**
   * Play gesture confirmed sound
   */
  playGestureConfirm() {
    if (!this.isEnabled || !this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + 0.08);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  /**
   * Play sequence complete sound
   */
  playSequenceComplete() {
    if (!this.isEnabled || !this.ctx) return;
    
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.value = freq;
      
      const startTime = this.ctx.currentTime + i * 0.06;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(this.masterVolume * 0.3, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.2);
    });
  }

  /**
   * Play charge building sound
   */
  playCharge(chargeLevel) {
    if (!this.isEnabled || !this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.value = 200 + chargeLevel * 600;
    
    gain.gain.setValueAtTime(this.masterVolume * 0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  /**
   * Play game over sound
   */
  playGameOver(won) {
    if (!this.isEnabled || !this.ctx) return;
    
    const notes = won 
      ? [523.25, 659.25, 783.99, 1046.50] // Ascending - victory
      : [400, 350, 300, 200];              // Descending - defeat
    
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = won ? 'sine' : 'sawtooth';
      osc.frequency.value = freq;
      
      const startTime = this.ctx.currentTime + i * 0.15;
      gain.gain.setValueAtTime(this.masterVolume * 0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }

  // ===== Element sounds =====

  _playFire() {
    // Whoosh + crackle
    const noise = this._createNoise(0.3, 0.5);
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.1);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.5);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.5);
  }

  _playWater() {
    // Splash sound
    const noise = this._createNoise(0.4, 0.3);
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.4);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  _playLightning() {
    // Sharp crack + buzz
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2000, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.08);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(this.masterVolume * 0.1, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
    
    // Additional crackle
    this._createNoise(0.15, this.masterVolume * 0.3);
  }

  _playEarth() {
    // Deep rumble
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.6);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.6);
    
    this._createNoise(0.2, this.masterVolume * 0.2);
  }

  _playWind() {
    // Whistle + whoosh
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.15);
    osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.5);
    
    gain.gain.setValueAtTime(this.masterVolume * 0.15, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(this.masterVolume * 0.25, this.ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.5);
    
    this._createNoise(0.5, this.masterVolume * 0.15);
  }

  /**
   * Create a short noise burst (for texture)
   */
  _createNoise(duration, volume) {
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    
    source.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
    
    return source;
  }

  /**
   * Toggle sound
   */
  toggle() {
    this.isEnabled = !this.isEnabled;
    return this.isEnabled;
  }

  /**
   * Set volume (0-1)
   */
  setVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }
}
