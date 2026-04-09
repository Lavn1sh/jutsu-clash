/**
 * GameRoom - Server-side authoritative game state for a PvP match
 * 
 * Mirrors CombatSystem logic but runs server-side for anti-cheat.
 * Manages two players, validates jutsu executions, calculates damage,
 * and broadcasts state updates.
 * 
 * PvP Balance (vs PvE):
 * - HP: 150 (vs 100)
 * - Chakra Regen: 3/s (vs 5/s)
 * - Same damage formula, but longer fights encourage strategy
 */

// Jutsu database (duplicated server-side for validation)
export const ELEMENTS = {
  FIRE: 'fire',
  WATER: 'water',
  LIGHTNING: 'lightning',
  EARTH: 'earth',
  WIND: 'wind'
};

export const ELEMENT_ADVANTAGE = {
  [ELEMENTS.FIRE]:      { [ELEMENTS.FIRE]: 1.0, [ELEMENTS.WATER]: 0.5, [ELEMENTS.LIGHTNING]: 1.0, [ELEMENTS.EARTH]: 1.0, [ELEMENTS.WIND]: 1.5 },
  [ELEMENTS.WATER]:     { [ELEMENTS.FIRE]: 1.5, [ELEMENTS.WATER]: 1.0, [ELEMENTS.LIGHTNING]: 0.5, [ELEMENTS.EARTH]: 1.0, [ELEMENTS.WIND]: 1.0 },
  [ELEMENTS.LIGHTNING]: { [ELEMENTS.FIRE]: 1.0, [ELEMENTS.WATER]: 1.5, [ELEMENTS.LIGHTNING]: 1.0, [ELEMENTS.EARTH]: 0.5, [ELEMENTS.WIND]: 1.0 },
  [ELEMENTS.EARTH]:     { [ELEMENTS.FIRE]: 1.0, [ELEMENTS.WATER]: 1.0, [ELEMENTS.LIGHTNING]: 1.5, [ELEMENTS.EARTH]: 1.0, [ELEMENTS.WIND]: 0.5 },
  [ELEMENTS.WIND]:      { [ELEMENTS.FIRE]: 0.5, [ELEMENTS.WATER]: 1.0, [ELEMENTS.LIGHTNING]: 1.0, [ELEMENTS.EARTH]: 1.5, [ELEMENTS.WIND]: 1.0 }
};

// All 15 jutsus for server-side validation
export const JUTSU_DB = {
  fireball:        { id: 'fireball',        element: ELEMENTS.FIRE,      baseDamage: 22, chakraCost: 20, cooldown: 3000 },
  fire_dragon:     { id: 'fire_dragon',     element: ELEMENTS.FIRE,      baseDamage: 35, chakraCost: 35, cooldown: 6000 },
  phoenix_flower:  { id: 'phoenix_flower',  element: ELEMENTS.FIRE,      baseDamage: 15, chakraCost: 12, cooldown: 2000 },
  water_dragon:    { id: 'water_dragon',    element: ELEMENTS.WATER,     baseDamage: 30, chakraCost: 30, cooldown: 5000 },
  water_bullet:    { id: 'water_bullet',    element: ELEMENTS.WATER,     baseDamage: 18, chakraCost: 15, cooldown: 2500 },
  water_prison:    { id: 'water_prison',    element: ELEMENTS.WATER,     baseDamage: 12, chakraCost: 25, cooldown: 8000 },
  lightning_bolt:  { id: 'lightning_bolt',  element: ELEMENTS.LIGHTNING,  baseDamage: 25, chakraCost: 22, cooldown: 3500 },
  chidori:         { id: 'chidori',         element: ELEMENTS.LIGHTNING,  baseDamage: 40, chakraCost: 40, cooldown: 8000 },
  lightning_net:   { id: 'lightning_net',   element: ELEMENTS.LIGHTNING,  baseDamage: 16, chakraCost: 18, cooldown: 3000 },
  earth_wall:      { id: 'earth_wall',      element: ELEMENTS.EARTH,     baseDamage: 14, chakraCost: 15, cooldown: 2500 },
  rock_avalanche:  { id: 'rock_avalanche',  element: ELEMENTS.EARTH,     baseDamage: 32, chakraCost: 32, cooldown: 6000 },
  earth_spear:     { id: 'earth_spear',     element: ELEMENTS.EARTH,     baseDamage: 20, chakraCost: 18, cooldown: 3000 },
  wind_blade:      { id: 'wind_blade',      element: ELEMENTS.WIND,      baseDamage: 20, chakraCost: 16, cooldown: 2500 },
  hurricane:       { id: 'hurricane',       element: ELEMENTS.WIND,      baseDamage: 28, chakraCost: 28, cooldown: 5000 },
  air_bullet:      { id: 'air_bullet',      element: ELEMENTS.WIND,      baseDamage: 17, chakraCost: 14, cooldown: 2000 }
};

// PvP balance constants
export const PVP_CONFIG = {
  maxHp: 150,
  maxChakra: 100,
  chakraRegenRate: 3, // per second (slower than PvE's 5/s)
  countdownSeconds: 3,
  disconnectGracePeriod: 30000, // 30 seconds
  tickRate: 20 // Server update ticks per second
};

export class GameRoom {
  constructor(roomCode) {
    this.roomCode = roomCode;
    this.players = new Map(); // playerId → { ws, state, name, ready, connected }
    this.state = 'waiting'; // waiting | countdown | active | finished
    this.createdAt = Date.now();
    this.startedAt = null;
    this.countdownTimer = null;
    this.tickInterval = null;
    this.winner = null;
    this.lastTickTime = null;
  }

  /**
   * Add a player to the room
   * @returns {{ success: boolean, slot: string, error?: string }}
   */
  addPlayer(playerId, ws, name = 'Player') {
    if (this.players.size >= 2) {
      return { success: false, error: 'Room is full' };
    }
    if (this.state !== 'waiting') {
      return { success: false, error: 'Game already started' };
    }

    const slot = this.players.size === 0 ? 'player1' : 'player2';
    
    this.players.set(playerId, {
      ws,
      slot,
      name: name || `Player ${this.players.size + 1}`,
      ready: false,
      connected: true,
      disconnectedAt: null,
      state: this._createPlayerState()
    });

    return { success: true, slot };
  }

  /**
   * Remove a player
   */
  removePlayer(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;
    
    if (this.state === 'active') {
      // Mark as disconnected, give grace period
      player.connected = false;
      player.disconnectedAt = Date.now();
    } else {
      this.players.delete(playerId);
    }
  }

  /**
   * Mark a player as reconnected
   */
  reconnectPlayer(playerId, ws) {
    const player = this.players.get(playerId);
    if (!player) return false;
    
    player.ws = ws;
    player.connected = true;
    player.disconnectedAt = null;
    return true;
  }

  /**
   * Set player ready state (from lobby)
   */
  setReady(playerId, ready = true) {
    const player = this.players.get(playerId);
    if (!player) return;
    
    player.ready = ready;
    
    // Check if both players are ready
    if (this.players.size === 2) {
      const allReady = [...this.players.values()].every(p => p.ready);
      if (allReady && this.state === 'waiting') {
        this.state = 'initializing';
        this._broadcast({ type: 'game_init_sync' });
      }
    }
  }

  /**
   * Set player battle ready state (from battle screen)
   */
  setBattleReady(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;
    
    player.battleReady = true;
    
    if (this.players.size === 2) {
      const allBattleReady = [...this.players.values()].every(p => p.battleReady);
      if (allBattleReady && this.state === 'initializing') {
        this._startCountdown();
      }
    }
  }

  /**
   * Process a jutsu execution from a player
   */
  executeJutsu(playerId, jutsuId, executionTimeMs) {
    if (this.state !== 'active') return null;
    
    const attacker = this.players.get(playerId);
    if (!attacker || !attacker.state.isAlive) return null;
    
    // Validate jutsu exists
    const jutsu = JUTSU_DB[jutsuId];
    if (!jutsu) {
      return { success: false, reason: 'unknown_jutsu' };
    }
    
    const now = Date.now();
    const attackerState = attacker.state;
    
    // Check cooldown
    if (attackerState.cooldowns[jutsuId] && attackerState.cooldowns[jutsuId] > now) {
      return { success: false, reason: 'cooldown' };
    }
    
    // Check chakra
    if (attackerState.chakra < jutsu.chakraCost) {
      return { success: false, reason: 'no_chakra' };
    }
    
    // Find defender
    const defender = [...this.players.values()].find(p => p !== attacker);
    if (!defender || !defender.state.isAlive) return null;
    
    const defenderState = defender.state;
    
    // Deduct chakra
    attackerState.chakra -= jutsu.chakraCost;
    attackerState.lastElement = jutsu.element;
    
    // Set cooldown
    attackerState.cooldowns[jutsuId] = now + jutsu.cooldown;
    
    // Calculate damage
    const speedMult = this._calcSpeedMultiplier(executionTimeMs);
    const elementMult = this._calcElementMultiplier(jutsu.element, defenderState.lastElement);
    const comboMult = this._calcComboMultiplier(attackerState.comboCount);
    
    const rawDamage = jutsu.baseDamage * elementMult * speedMult * comboMult;
    const damage = Math.round(rawDamage);
    
    // Apply damage
    defenderState.hp = Math.max(0, defenderState.hp - damage);
    
    // Update combo
    attackerState.comboCount++;
    attackerState.lastHitTime = now;
    defenderState.comboCount = 0; // Taking damage resets combo
    
    // Update stats
    attackerState.stats.jutsusUsed++;
    attackerState.stats.damageDealt += damage;
    defenderState.stats.damageTaken += damage;
    
    const result = {
      success: true,
      attackerId: playerId,
      attackerSlot: attacker.slot,
      jutsuId,
      jutsuName: jutsu.id,
      element: jutsu.element,
      damage,
      multipliers: { speed: speedMult, element: elementMult, combo: comboMult },
      effectiveness: elementMult > 1 ? 'super_effective' : elementMult < 1 ? 'not_effective' : 'normal'
    };
    
    // Check for game over
    if (defenderState.hp <= 0) {
      defenderState.isAlive = false;
      this._endGame(attacker.slot);
    }
    
    return result;
  }

  /**
   * Get full serializable game state
   */
  getGameState() {
    const state = {
      roomCode: this.roomCode,
      state: this.state,
      elapsed: this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0,
      winner: this.winner,
      players: {}
    };
    
    for (const [id, player] of this.players) {
      state.players[player.slot] = {
        name: player.name,
        connected: player.connected,
        hp: Math.round(player.state.hp),
        maxHp: PVP_CONFIG.maxHp,
        chakra: Math.round(player.state.chakra),
        maxChakra: PVP_CONFIG.maxChakra,
        lastElement: player.state.lastElement,
        comboCount: player.state.comboCount,
        isAlive: player.state.isAlive
      };
    }
    
    return state;
  }

  /**
   * Server tick — handles chakra regen, cooldown cleanup, disconnect timeout, combo timeout
   */
  tick() {
    if (this.state !== 'active') return;
    
    const now = Date.now();
    const dt = this.lastTickTime ? (now - this.lastTickTime) / 1000 : 0;
    this.lastTickTime = now;
    
    for (const [id, player] of this.players) {
      const s = player.state;
      
      // Chakra regen
      if (s.chakra < PVP_CONFIG.maxChakra) {
        s.chakra = Math.min(PVP_CONFIG.maxChakra, s.chakra + PVP_CONFIG.chakraRegenRate * dt);
      }
      
      // Clean expired cooldowns
      for (const [jutsuId, expiry] of Object.entries(s.cooldowns)) {
        if (now >= expiry) {
          delete s.cooldowns[jutsuId];
        }
      }
      
      // Combo timeout (8 seconds)
      if (s.comboCount > 0 && now - s.lastHitTime > 8000) {
        s.comboCount = 0;
      }
      
      // Disconnect timeout
      if (!player.connected && player.disconnectedAt) {
        if (now - player.disconnectedAt > PVP_CONFIG.disconnectGracePeriod) {
          const otherPlayer = [...this.players.values()].find(p => p !== player);
          if (otherPlayer) {
            this._endGame(otherPlayer.slot);
          }
        }
      }
    }
  }

  // === Private ===

  _createPlayerState() {
    return {
      hp: PVP_CONFIG.maxHp,
      maxHp: PVP_CONFIG.maxHp,
      chakra: PVP_CONFIG.maxChakra,
      maxChakra: PVP_CONFIG.maxChakra,
      lastElement: null,
      comboCount: 0,
      lastHitTime: 0,
      cooldowns: {},
      isAlive: true,
      stats: {
        jutsusUsed: 0,
        damageDealt: 0,
        damageTaken: 0
      }
    };
  }

  _startCountdown() {
    this.state = 'countdown';
    let count = PVP_CONFIG.countdownSeconds;
    
    this._broadcast({ type: 'countdown', count });
    
    this.countdownTimer = setInterval(() => {
      count--;
      if (count <= 0) {
        clearInterval(this.countdownTimer);
        this._startGame();
      } else {
        this._broadcast({ type: 'countdown', count });
      }
    }, 1000);
  }

  _startGame() {
    this.state = 'active';
    this.startedAt = Date.now();
    this.lastTickTime = Date.now();
    
    // Reset player states
    for (const player of this.players.values()) {
      player.state = this._createPlayerState();
    }
    
    this._broadcast({
      type: 'game_start',
      state: this.getGameState()
    });
    
    // Start server tick
    this.tickInterval = setInterval(() => {
      this.tick();
    }, 1000 / PVP_CONFIG.tickRate);
  }

  _endGame(winnerSlot) {
    this.state = 'finished';
    this.winner = winnerSlot;
    
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    
    this._broadcast({
      type: 'game_over',
      winner: winnerSlot,
      state: this.getGameState()
    });
  }

  _calcSpeedMultiplier(executionTimeMs) {
    if (executionTimeMs <= 500) return 1.5;
    if (executionTimeMs <= 800) return 1.3;
    if (executionTimeMs <= 1200) return 1.15;
    if (executionTimeMs <= 1600) return 1.0;
    if (executionTimeMs <= 2000) return 0.85;
    return 0.7;
  }

  _calcElementMultiplier(attackElement, defenderLastElement) {
    if (!defenderLastElement) return 1.0;
    return ELEMENT_ADVANTAGE[attackElement]?.[defenderLastElement] ?? 1.0;
  }

  _calcComboMultiplier(comboCount) {
    const multipliers = [1.0, 1.0, 1.1, 1.25, 1.4, 1.6];
    return multipliers[Math.min(comboCount, multipliers.length - 1)];
  }

  _broadcast(message) {
    const data = JSON.stringify(message);
    for (const player of this.players.values()) {
      if (player.connected && player.ws && player.ws.readyState === 1) {
        player.ws.send(data);
      }
    }
  }

  _sendTo(playerId, message) {
    const player = this.players.get(playerId);
    if (player?.connected && player.ws?.readyState === 1) {
      player.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Check if room should be cleaned up
   */
  isExpired() {
    if (this.state === 'finished') return true;
    if (this.players.size === 0 && Date.now() - this.createdAt > 60000) return true;
    return false;
  }

  /**
   * Clean up timers
   */
  destroy() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.tickInterval) clearInterval(this.tickInterval);
  }
}


