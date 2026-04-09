/**
 * VFX Engine - Canvas-based visual effects for jutsus
 * 
 * Each element has distinct particle/effect animations:
 * - Fire: Rising embers and flame particles
 * - Water: Ripple waves and splash drops
 * - Lightning: Jagged bolts and screen flash
 * - Earth: Rock fragments and ground shake
 * - Wind: Swirling streaks and motion lines
 */

import { ELEMENT_COLORS } from '../game/jutsuDatabase.js';

class Particle {
  constructor(x, y, config) {
    this.x = x;
    this.y = y;
    this.vx = config.vx || 0;
    this.vy = config.vy || 0;
    this.size = config.size || 4;
    this.color = config.color || '#fff';
    this.alpha = config.alpha || 1;
    this.life = config.life || 1000;
    this.maxLife = this.life;
    this.gravity = config.gravity || 0;
    this.friction = config.friction || 1;
    this.shrink = config.shrink !== false;
    this.shape = config.shape || 'circle'; // circle, square, line
    this.rotation = config.rotation || 0;
    this.rotationSpeed = config.rotationSpeed || 0;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += this.gravity * dt;
    this.vx *= this.friction;
    this.vy *= this.friction;
    this.life -= dt * 1000;
    this.rotation += this.rotationSpeed * dt;
    
    const lifeRatio = this.life / this.maxLife;
    this.alpha = Math.max(0, lifeRatio);
    if (this.shrink) {
      this.currentSize = this.size * Math.max(0.1, lifeRatio);
    } else {
      this.currentSize = this.size;
    }
    
    return this.life > 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    
    switch (this.shape) {
      case 'circle':
        ctx.beginPath();
        ctx.arc(0, 0, this.currentSize, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'square':
        ctx.fillRect(-this.currentSize, -this.currentSize, this.currentSize * 2, this.currentSize * 2);
        break;
      case 'line':
        ctx.strokeStyle = this.color;
        ctx.lineWidth = Math.max(1, this.currentSize / 2);
        ctx.beginPath();
        ctx.moveTo(-this.currentSize, 0);
        ctx.lineTo(this.currentSize, 0);
        ctx.stroke();
        break;
    }
    
    ctx.restore();
  }
}

export class VFXEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.effects = []; // Active non-particle effects (screen shake, flash)
    this.isRunning = false;
    this.lastTime = 0;
    
    // Screen shake state
    this.shakeIntensity = 0;
    this.shakeDecay = 0.95;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    
    // Screen flash state
    this.flashAlpha = 0;
    this.flashColor = '#fff';
    this.flashDecay = 0.92;
  }

  /**
   * Set canvas dimensions
   */
  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  /**
   * Trigger a jutsu VFX
   * @param {string} element - Element type
   * @param {string} side - 'player' or 'opponent' (determines position)
   */
  triggerJutsu(element, side) {
    // Determine spawn area based on side
    const isPlayer = side === 'player';
    const targetX = isPlayer ? this.canvas.width * 0.75 : this.canvas.width * 0.25;
    const targetY = this.canvas.height * 0.4;
    
    switch (element) {
      case 'fire':
        this._spawnFireEffect(targetX, targetY);
        break;
      case 'water':
        this._spawnWaterEffect(targetX, targetY);
        break;
      case 'lightning':
        this._spawnLightningEffect(targetX, targetY);
        break;
      case 'earth':
        this._spawnEarthEffect(targetX, targetY);
        break;
      case 'wind':
        this._spawnWindEffect(targetX, targetY);
        break;
    }
  }

  /**
   * Trigger hit feedback
   */
  triggerHit(side) {
    this.shakeIntensity = 12;
    this.flashAlpha = 0.4;
    this.flashColor = side === 'player' ? '#ff000066' : '#ff440066';
  }

  /**
   * Trigger charge visual
   */
  triggerChargeParticles(x, y, chargeLevel) {
    const colors = ['#FFD700', '#FFA500', '#FF6347'];
    const count = Math.floor(chargeLevel * 5) + 1;
    
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 30 + Math.random() * 30;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      
      this.particles.push(new Particle(px, py, {
        vx: (x - px) * 2,
        vy: (y - py) * 2,
        size: 2 + chargeLevel * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 400,
        shrink: true,
        shape: 'circle'
      }));
    }
  }

  // ===== Element-specific effects =====

  _spawnFireEffect(x, y) {
    const colors = [ELEMENT_COLORS.fire.primary, ELEMENT_COLORS.fire.secondary, '#FFFF00', '#FF1744'];
    
    // Main burst
    for (let i = 0; i < 40; i++) {
      const angle = (Math.random() - 0.5) * Math.PI;
      const speed = 100 + Math.random() * 200;
      
      this.particles.push(new Particle(x + (Math.random() - 0.5) * 30, y, {
        vx: Math.cos(angle) * speed * 0.3,
        vy: -(50 + Math.random() * speed),
        size: 3 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 600 + Math.random() * 800,
        gravity: -50, // Fire rises
        friction: 0.99,
        shape: Math.random() > 0.5 ? 'circle' : 'square',
        rotationSpeed: (Math.random() - 0.5) * 5
      }));
    }
    
    // Embers
    for (let i = 0; i < 20; i++) {
      this.particles.push(new Particle(x + (Math.random() - 0.5) * 60, y, {
        vx: (Math.random() - 0.5) * 80,
        vy: -(100 + Math.random() * 150),
        size: 1 + Math.random() * 3,
        color: '#FFD700',
        life: 1000 + Math.random() * 1000,
        gravity: -20,
        friction: 0.995,
        shape: 'circle'
      }));
    }
    
    // Flash
    this.flashAlpha = 0.25;
    this.flashColor = '#FF4500';
  }

  _spawnWaterEffect(x, y) {
    const colors = [ELEMENT_COLORS.water.primary, ELEMENT_COLORS.water.secondary, '#87CEEB', '#000080'];
    
    // Water droplets/splash
    for (let i = 0; i < 35; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 180;
      
      this.particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        size: 2 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 500 + Math.random() * 700,
        gravity: 200,
        friction: 0.98,
        shape: 'circle'
      }));
    }
    
    // Wave ripple effect (larger, slower particles)
    for (let i = 0; i < 10; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 0.8;
      this.particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * (50 + Math.random() * 60),
        vy: Math.sin(angle) * 30 - 20,
        size: 8 + Math.random() * 12,
        color: '#1E90FF44',
        life: 800 + Math.random() * 400,
        gravity: 20,
        friction: 0.97,
        shrink: false,
        shape: 'circle'
      }));
    }
    
    this.flashAlpha = 0.15;
    this.flashColor = '#1E90FF';
  }

  _spawnLightningEffect(x, y) {
    // Lightning bolts (line particles)
    for (let i = 0; i < 15; i++) {
      const startX = x + (Math.random() - 0.5) * 100;
      const startY = y - 200 + Math.random() * 100;
      
      this.particles.push(new Particle(startX, startY, {
        vx: (Math.random() - 0.5) * 300,
        vy: 200 + Math.random() * 300,
        size: 15 + Math.random() * 25,
        color: '#FFD700',
        life: 150 + Math.random() * 250,
        friction: 0.9,
        shrink: false,
        shape: 'line',
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 20
      }));
    }
    
    // Sparks
    for (let i = 0; i < 25; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 150 + Math.random() * 250;
      
      this.particles.push(new Particle(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1 + Math.random() * 3,
        color: Math.random() > 0.5 ? '#FFFACD' : '#FFD700',
        life: 200 + Math.random() * 400,
        friction: 0.96,
        shape: 'circle'
      }));
    }
    
    // Big flash
    this.flashAlpha = 0.5;
    this.flashColor = '#FFFACD';
    this.shakeIntensity = 6;
  }

  _spawnEarthEffect(x, y) {
    const colors = [ELEMENT_COLORS.earth.primary, ELEMENT_COLORS.earth.secondary, '#556B2F', '#8B7355'];
    
    // Rock fragments
    for (let i = 0; i < 25; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.8;
      const speed = 100 + Math.random() * 200;
      
      this.particles.push(new Particle(x + (Math.random() - 0.5) * 40, y + 20, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 100,
        size: 4 + Math.random() * 10,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 600 + Math.random() * 600,
        gravity: 400,
        friction: 0.98,
        shape: 'square',
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 8
      }));
    }
    
    // Dust cloud
    for (let i = 0; i < 15; i++) {
      this.particles.push(new Particle(x + (Math.random() - 0.5) * 80, y, {
        vx: (Math.random() - 0.5) * 60,
        vy: -(20 + Math.random() * 40),
        size: 10 + Math.random() * 20,
        color: '#8B451322',
        life: 800 + Math.random() * 600,
        friction: 0.99,
        shrink: false,
        shape: 'circle'
      }));
    }
    
    this.shakeIntensity = 10;
  }

  _spawnWindEffect(x, y) {
    const colors = [ELEMENT_COLORS.wind.primary, ELEMENT_COLORS.wind.secondary, '#F0F8FF', '#E0E0E0'];
    
    // Swirling wind lines
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 80;
      const startX = x + Math.cos(angle) * radius;
      const startY = y + Math.sin(angle) * radius;
      
      this.particles.push(new Particle(startX, startY, {
        vx: Math.cos(angle + Math.PI / 2) * (100 + Math.random() * 150),
        vy: Math.sin(angle + Math.PI / 2) * (100 + Math.random() * 150),
        size: 10 + Math.random() * 20,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 400 + Math.random() * 500,
        friction: 0.97,
        shape: 'line',
        rotation: angle,
        rotationSpeed: 3 + Math.random() * 5
      }));
    }
    
    // Central gust
    for (let i = 0; i < 10; i++) {
      this.particles.push(new Particle(x, y, {
        vx: (Math.random() - 0.5) * 200,
        vy: (Math.random() - 0.5) * 200,
        size: 15 + Math.random() * 15,
        color: '#E0E0E044',
        life: 600 + Math.random() * 400,
        friction: 0.96,
        shrink: false,
        shape: 'circle'
      }));
    }
  }

  /**
   * Update all particles and effects
   */
  update(timestamp) {
    const dt = this.lastTime ? (timestamp - this.lastTime) / 1000 : 0.016;
    this.lastTime = timestamp;
    
    // Update particles
    this.particles = this.particles.filter(p => p.update(dt));
    
    // Update screen shake
    if (this.shakeIntensity > 0.1) {
      this.shakeOffsetX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.shakeOffsetY = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.shakeIntensity *= this.shakeDecay;
    } else {
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
    
    // Update screen flash
    if (this.flashAlpha > 0.01) {
      this.flashAlpha *= this.flashDecay;
    } else {
      this.flashAlpha = 0;
    }
  }

  /**
   * Draw all VFX
   */
  draw() {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Apply screen shake offset
    if (this.shakeIntensity > 0) {
      ctx.save();
      ctx.translate(this.shakeOffsetX, this.shakeOffsetY);
    }
    
    // Draw particles
    for (const particle of this.particles) {
      particle.draw(ctx);
    }
    
    if (this.shakeIntensity > 0) {
      ctx.restore();
    }
    
    // Draw screen flash overlay
    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  }

  /**
   * Get screen shake offset for other layers to use
   */
  getShakeOffset() {
    return { x: this.shakeOffsetX, y: this.shakeOffsetY };
  }

  /**
   * Check if any effects are currently active
   */
  isActive() {
    return this.particles.length > 0 || this.shakeIntensity > 0 || this.flashAlpha > 0;
  }

  /**
   * Clear all effects
   */
  clear() {
    this.particles = [];
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
  }
}
