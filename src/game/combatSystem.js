/**
 * CombatSystem - Central game state manager for battles
 * 
 * Manages HP, chakra, cooldowns, and the damage formula:
 * damage = baseDamage × elementMultiplier × speedMultiplier × chargeMultiplier
 */

import { ELEMENT_ADVANTAGE, ELEMENTS } from './jutsuDatabase.js';

const DEFAULT_PLAYER_STATE = {
  hp: 100,
  maxHp: 100,
  chakra: 100,
  maxChakra: 100,
  chakraRegenRate: 5, // per second
  cooldowns: new Map(), // jutsuId → expiry timestamp
  lastElement: null, // Last element used (for AI countering)
  chargeLevel: 0,
  isAlive: true,
  stats: {
    jutsusUsed: 0,
    damageDealt: 0,
    damageTaken: 0,
    perfectExecutions: 0 // Speed multiplier >= 1.4
  }
};

export class CombatSystem {
  constructor(jutsuDatabase) {
    this.jutsuDB = jutsuDatabase;
    
    // Player states
    this.player = this._createPlayerState();
    this.opponent = this._createPlayerState();
    
    // Game state
    this.isActive = false;
    this.gameStartTime = 0;
    this.lastUpdateTime = 0;
    this.winner = null;
    
    // Listeners
    this.listeners = {
      damage: [],
      jutsuExecuted: [],
      chakraChanged: [],
      gameOver: [],
      blocked: [] // When jutsu can't be used
    };
  }

  _createPlayerState() {
    return {
      ...DEFAULT_PLAYER_STATE,
      cooldowns: new Map(),
      stats: { ...DEFAULT_PLAYER_STATE.stats }
    };
  }

  /**
   * Start a new battle
   */
  startBattle() {
    this.player = this._createPlayerState();
    this.opponent = this._createPlayerState();
    this.isActive = true;
    this.winner = null;
    this.gameStartTime = performance.now();
    this.lastUpdateTime = this.gameStartTime;
  }

  /**
   * Update tick - call every frame for chakra regen and cooldown management
   */
  update(timestamp) {
    if (!this.isActive) return;
    
    const dt = (timestamp - this.lastUpdateTime) / 1000; // Delta time in seconds
    this.lastUpdateTime = timestamp;
    
    // Clamp delta to avoid huge jumps
    const clampedDt = Math.min(dt, 0.1);
    
    // Regenerate chakra for both players
    this._regenChakra(this.player, clampedDt);
    this._regenChakra(this.opponent, clampedDt);
    
    // Clean expired cooldowns
    this._cleanCooldowns(this.player, timestamp);
    this._cleanCooldowns(this.opponent, timestamp);
  }

  /**
   * Attempt to execute a jutsu for a player
   * @param {string} who - 'player' or 'opponent'
   * @param {Object} jutsu - Jutsu definition from database
   * @param {number} executionTimeMs - Time taken to complete gesture sequence
   * @param {number} chargeLevel - Current charge level (0-1)
   * @returns {{ success: boolean, damage?: number, reason?: string }}
   */
  executeJutsu(who, jutsu, executionTimeMs, chargeLevel = 0) {
    const attacker = who === 'player' ? this.player : this.opponent;
    const defender = who === 'player' ? this.opponent : this.player;
    const now = performance.now();

    // Check if alive
    if (!attacker.isAlive) {
      return { success: false, reason: 'defeated' };
    }

    // Check cooldown
    if (attacker.cooldowns.has(jutsu.id)) {
      const remaining = attacker.cooldowns.get(jutsu.id) - now;
      if (remaining > 0) {
        this._emit('blocked', { who, jutsu, reason: 'cooldown', remaining });
        return { success: false, reason: 'cooldown', remaining: Math.ceil(remaining / 1000) };
      }
    }

    // Check chakra
    if (attacker.chakra < jutsu.chakraCost) {
      this._emit('blocked', { who, jutsu, reason: 'chakra', needed: jutsu.chakraCost, have: Math.floor(attacker.chakra) });
      return { success: false, reason: 'chakra', needed: jutsu.chakraCost, have: Math.floor(attacker.chakra) };
    }

    // Deduct chakra
    attacker.chakra -= jutsu.chakraCost;
    attacker.lastElement = jutsu.element;

    // Set cooldown
    attacker.cooldowns.set(jutsu.id, now + jutsu.cooldown);

    // Calculate damage
    const speedMultiplier = this._calcSpeedMultiplier(executionTimeMs);
    const chargeMultiplier = this._calcChargeMultiplier(chargeLevel);
    const elementMultiplier = this._calcElementMultiplier(jutsu.element, defender.lastElement);

    const rawDamage = jutsu.baseDamage * elementMultiplier * speedMultiplier * chargeMultiplier;
    const damage = Math.round(rawDamage);

    // Apply damage
    defender.hp = Math.max(0, defender.hp - damage);
    
    // Update stats
    attacker.stats.jutsusUsed++;
    attacker.stats.damageDealt += damage;
    defender.stats.damageTaken += damage;
    if (speedMultiplier >= 1.4) attacker.stats.perfectExecutions++;

    // Emit jutsu executed event
    const result = {
      success: true,
      damage,
      jutsu,
      who,
      multipliers: {
        speed: speedMultiplier,
        charge: chargeMultiplier,
        element: elementMultiplier
      },
      effectiveness: elementMultiplier > 1 ? 'super_effective' : elementMultiplier < 1 ? 'not_effective' : 'normal'
    };

    this._emit('jutsuExecuted', result);
    this._emit('damage', { who: who === 'player' ? 'opponent' : 'player', damage, newHp: defender.hp });
    this._emit('chakraChanged', { who, newChakra: attacker.chakra });

    // Check for game over
    if (defender.hp <= 0) {
      defender.isAlive = false;
      this.isActive = false;
      this.winner = who;
      this._emit('gameOver', {
        winner: who,
        duration: (now - this.gameStartTime) / 1000,
        playerStats: this.player.stats,
        opponentStats: this.opponent.stats
      });
    }

    return result;
  }

  /**
   * Speed multiplier based on how fast the sequence was performed
   * Fast (< 0.8s) → 1.5×, Normal (1.5s) → 1.0×, Slow (> 2.2s) → 0.7×
   */
  _calcSpeedMultiplier(executionTimeMs) {
    const t = executionTimeMs;
    if (t <= 500) return 1.5;          // Lightning fast
    if (t <= 800) return 1.3;          // Very fast
    if (t <= 1200) return 1.15;        // Fast
    if (t <= 1600) return 1.0;         // Normal
    if (t <= 2000) return 0.85;        // Slow
    return 0.7;                         // Very slow
  }

  /**
   * Charge multiplier based on charge level (0 to 1)
   * No charge → 1.0×, Max charge → 2.5×
   * Formula includes diminishing returns past 80%
   */
  _calcChargeMultiplier(chargeLevel) {
    if (chargeLevel <= 0) return 1.0;
    
    const clamped = Math.min(chargeLevel, 1.0);
    
    // Diminishing returns curve
    if (clamped <= 0.8) {
      return 1.0 + clamped * 1.5; // Linear up to 2.2×
    } else {
      // Slower growth past 80%
      return 2.2 + (clamped - 0.8) * 1.5; // Max 2.5×
    }
  }

  /**
   * Element multiplier based on advantage table
   */
  _calcElementMultiplier(attackElement, defenderLastElement) {
    if (!defenderLastElement) return 1.0;
    return ELEMENT_ADVANTAGE[attackElement]?.[defenderLastElement] ?? 1.0;
  }

  /**
   * Regenerate chakra over time
   */
  _regenChakra(state, dt) {
    if (state.chakra < state.maxChakra) {
      state.chakra = Math.min(state.maxChakra, state.chakra + state.chakraRegenRate * dt);
    }
  }

  /**
   * Remove expired cooldowns
   */
  _cleanCooldowns(state, now) {
    for (const [id, expiry] of state.cooldowns) {
      if (now >= expiry) {
        state.cooldowns.delete(id);
      }
    }
  }

  /**
   * Get remaining cooldown for a jutsu
   */
  getCooldownRemaining(who, jutsuId) {
    const state = who === 'player' ? this.player : this.opponent;
    if (!state.cooldowns.has(jutsuId)) return 0;
    return Math.max(0, state.cooldowns.get(jutsuId) - performance.now());
  }

  /**
   * Check if a jutsu is available (not on cooldown and enough chakra)
   */
  isJutsuAvailable(who, jutsu) {
    const state = who === 'player' ? this.player : this.opponent;
    const hasCooldown = state.cooldowns.has(jutsu.id) && state.cooldowns.get(jutsu.id) > performance.now();
    const hasChakra = state.chakra >= jutsu.chakraCost;
    return !hasCooldown && hasChakra && state.isAlive;
  }

  /**
   * Register event listeners
   */
  on(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event].push(callback);
    }
  }

  _emit(event, data) {
    if (this.listeners[event]) {
      for (const cb of this.listeners[event]) {
        cb(data);
      }
    }
  }

  /**
   * Get full game state (for syncing/display)
   */
  getState() {
    return {
      player: {
        hp: Math.round(this.player.hp),
        maxHp: this.player.maxHp,
        chakra: Math.round(this.player.chakra),
        maxChakra: this.player.maxChakra,
        chargeLevel: this.player.chargeLevel,
        isAlive: this.player.isAlive,
        lastElement: this.player.lastElement
      },
      opponent: {
        hp: Math.round(this.opponent.hp),
        maxHp: this.opponent.maxHp,
        chakra: Math.round(this.opponent.chakra),
        maxChakra: this.opponent.maxChakra,
        isAlive: this.opponent.isAlive,
        lastElement: this.opponent.lastElement
      },
      isActive: this.isActive,
      winner: this.winner,
      elapsed: this.isActive ? (performance.now() - this.gameStartTime) / 1000 : 0
    };
  }
}
