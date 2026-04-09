/**
 * AIOpponent - Computer-controlled enemy player
 * 
 * Simulates a human-like opponent with:
 * - Imperfect decision making (weighted randomness)
 * - Reaction delays (not instant)
 * - Difficulty scaling (Easy / Medium / Hard)
 * - Same rules as the player (chakra, cooldowns)
 */

import { ELEMENTS } from './jutsuDatabase.js';

const DIFFICULTY_SETTINGS = {
  easy: {
    decisionInterval: [3000, 5000],   // Time between actions (ms)
    reactionDelay: [1200, 2000],       // Delay before executing
    counterChance: 0.2,                // Chance to counter player's element
    chargeChance: 0.1,                 // Chance to charge before attacking
    maxChargeDuration: 1500,           // Max time spent charging (ms)
    preferredElementChance: 0.5,       // Chance to use preferred element
    optimalJutsuChance: 0.3            // Chance to pick optimal jutsu (highest damage affordable)
  },
  medium: {
    decisionInterval: [2000, 4000],
    reactionDelay: [800, 1500],
    counterChance: 0.4,
    chargeChance: 0.25,
    maxChargeDuration: 2500,
    preferredElementChance: 0.3,
    optimalJutsuChance: 0.5
  },
  hard: {
    decisionInterval: [1500, 3000],
    reactionDelay: [500, 1000],
    counterChance: 0.65,
    chargeChance: 0.4,
    maxChargeDuration: 3000,
    preferredElementChance: 0.2,
    optimalJutsuChance: 0.7
  }
};

// Element counter map: what beats what
const COUNTER_ELEMENTS = {
  [ELEMENTS.FIRE]: ELEMENTS.WATER,
  [ELEMENTS.WATER]: ELEMENTS.LIGHTNING,
  [ELEMENTS.LIGHTNING]: ELEMENTS.EARTH,
  [ELEMENTS.EARTH]: ELEMENTS.WIND,
  [ELEMENTS.WIND]: ELEMENTS.FIRE
};

export class AIOpponent {
  /**
   * @param {CombatSystem} combatSystem 
   * @param {JutsuDatabase} jutsuDatabase 
   * @param {string} difficulty - 'easy', 'medium', 'hard'
   */
  constructor(combatSystem, jutsuDatabase, difficulty = 'medium') {
    this.combat = combatSystem;
    this.jutsuDB = jutsuDatabase;
    this.difficulty = difficulty;
    this.settings = DIFFICULTY_SETTINGS[difficulty] || DIFFICULTY_SETTINGS.medium;
    
    // AI state
    this.state = 'IDLE'; // IDLE, THINKING, CHARGING, CASTING
    this.nextActionTime = 0;
    this.pendingAction = null;
    this.preferredElement = this._pickRandomElement();
    
    // Action tracking
    this.lastActionTime = 0;
    this.chargeStartTime = 0;
    this.currentChargeLevel = 0;
    
    // Listeners
    this.actionListeners = [];
    
    this.isActive = false;
  }

  /**
   * Start the AI loop
   */
  start() {
    this.isActive = true;
    this.state = 'IDLE';
    this.nextActionTime = performance.now() + this._randomInRange(this.settings.decisionInterval);
  }

  /**
   * Stop the AI
   */
  stop() {
    this.isActive = false;
    this.state = 'IDLE';
    this.pendingAction = null;
  }

  /**
   * Update - call every frame
   */
  update(timestamp) {
    if (!this.isActive || !this.combat.isActive) return;
    
    switch (this.state) {
      case 'IDLE':
        this._handleIdle(timestamp);
        break;
      case 'THINKING':
        this._handleThinking(timestamp);
        break;
      case 'CHARGING':
        this._handleCharging(timestamp);
        break;
      case 'CASTING':
        this._handleCasting(timestamp);
        break;
    }
  }

  /**
   * IDLE: Wait for next decision time
   */
  _handleIdle(timestamp) {
    if (timestamp >= this.nextActionTime) {
      this.state = 'THINKING';
      this._makeDecision(timestamp);
    }
  }

  /**
   * THINKING: AI has decided, waiting for reaction delay
   */
  _handleThinking(timestamp) {
    if (this.pendingAction && timestamp >= this.pendingAction.executeAt) {
      if (this.pendingAction.shouldCharge) {
        this.state = 'CHARGING';
        this.chargeStartTime = timestamp;
      } else {
        this.state = 'CASTING';
        this._executeAction(timestamp);
      }
    }
  }

  /**
   * CHARGING: Building up charge before attacking
   */
  _handleCharging(timestamp) {
    const elapsed = timestamp - this.chargeStartTime;
    this.currentChargeLevel = Math.min(1.0, elapsed / 3000);
    
    if (elapsed >= this.pendingAction.chargeDuration) {
      this.state = 'CASTING';
      this._executeAction(timestamp);
    }
  }

  /**
   * CASTING: Execute the jutsu
   */
  _handleCasting(timestamp) {
    // After casting, return to idle
    this.state = 'IDLE';
    this.nextActionTime = timestamp + this._randomInRange(this.settings.decisionInterval);
    this.pendingAction = null;
    this.currentChargeLevel = 0;
  }

  /**
   * Make a decision about what jutsu to use
   */
  _makeDecision(timestamp) {
    const opponentState = this.combat.opponent; // AI is the "opponent" in combat
    
    // Pick which element to use
    let targetElement = this._chooseElement();
    
    // Pick which jutsu from that element
    let jutsu = this._chooseJutsu(targetElement, opponentState);
    
    // If no jutsu available for that element, try others
    if (!jutsu) {
      const allElements = Object.values(ELEMENTS);
      for (const el of allElements) {
        jutsu = this._chooseJutsu(el, opponentState);
        if (jutsu) break;
      }
    }
    
    // If still nothing available (all on cooldown / no chakra), wait
    if (!jutsu) {
      this.state = 'IDLE';
      this.nextActionTime = timestamp + 1000;
      return;
    }
    
    // Decide whether to charge
    const shouldCharge = Math.random() < this.settings.chargeChance;
    const chargeDuration = shouldCharge ? 
      Math.random() * this.settings.maxChargeDuration : 0;
    
    // Set reaction delay
    const reactionDelay = this._randomInRange(this.settings.reactionDelay);
    
    this.pendingAction = {
      jutsu,
      executeAt: timestamp + reactionDelay,
      shouldCharge,
      chargeDuration,
      chargeLevel: shouldCharge ? Math.min(1.0, chargeDuration / 3000) : 0
    };
  }

  /**
   * Choose which element to attack with
   */
  _chooseElement() {
    const playerLastElement = this.combat.player.lastElement;
    const rand = Math.random();
    
    if (playerLastElement && rand < this.settings.counterChance) {
      // Try to counter the player's last element
      return COUNTER_ELEMENTS[playerLastElement] || this._pickRandomElement();
    } else if (rand < this.settings.counterChance + this.settings.preferredElementChance) {
      // Use preferred element
      return this.preferredElement;
    } else {
      // Random element
      return this._pickRandomElement();
    }
  }

  /**
   * Choose a specific jutsu from the given element
   */
  _chooseJutsu(element, aiState) {
    const elementJutsus = this.jutsuDB.getByElement(element);
    
    // Filter to available jutsus (not on cooldown, enough chakra)
    const available = elementJutsus.filter(j => {
      return this.combat.isJutsuAvailable('opponent', j);
    });
    
    if (available.length === 0) return null;
    
    // Chance to pick the optimal (highest damage affordable) jutsu
    if (Math.random() < this.settings.optimalJutsuChance) {
      // Sort by damage descending, pick first
      available.sort((a, b) => b.baseDamage - a.baseDamage);
      return available[0];
    } else {
      // Random from available
      return available[Math.floor(Math.random() * available.length)];
    }
  }

  /**
   * Execute the pending action
   */
  _executeAction(timestamp) {
    if (!this.pendingAction) return;
    
    const { jutsu, chargeLevel } = this.pendingAction;
    
    // Simulate execution speed (AI varies)
    const executionTime = this._simulateExecutionSpeed();
    
    // Execute through combat system
    const result = this.combat.executeJutsu('opponent', jutsu, executionTime, chargeLevel);
    
    if (result.success) {
      this._emitAction({
        type: 'jutsu',
        jutsu,
        result,
        chargeLevel,
        executionTime,
        timestamp
      });
    }
    
    this.lastActionTime = timestamp;
  }

  /**
   * Simulate how fast the AI performs gestures
   * Better difficulty = faster execution
   */
  _simulateExecutionSpeed() {
    switch (this.difficulty) {
      case 'easy':   return 1500 + Math.random() * 800;   // 1500-2300ms
      case 'medium': return 900 + Math.random() * 700;    // 900-1600ms
      case 'hard':   return 500 + Math.random() * 600;    // 500-1100ms
      default:       return 1000 + Math.random() * 700;
    }
  }

  /**
   * Register listener for AI actions (for UI to show what AI is doing)
   */
  onAction(callback) {
    this.actionListeners.push(callback);
  }

  _emitAction(action) {
    for (const cb of this.actionListeners) {
      cb(action);
    }
  }

  _pickRandomElement() {
    const elements = Object.values(ELEMENTS);
    return elements[Math.floor(Math.random() * elements.length)];
  }

  _randomInRange([min, max]) {
    return min + Math.random() * (max - min);
  }

  /**
   * Get AI state for display
   */
  getState() {
    return {
      state: this.state,
      difficulty: this.difficulty,
      chargeLevel: this.currentChargeLevel,
      isCharging: this.state === 'CHARGING',
      preferredElement: this.preferredElement
    };
  }

  /**
   * Change difficulty mid-game
   */
  setDifficulty(difficulty) {
    this.difficulty = difficulty;
    this.settings = DIFFICULTY_SETTINGS[difficulty] || DIFFICULTY_SETTINGS.medium;
  }
}
