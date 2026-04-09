/**
 * ComboSystem - Combo Streak damage multiplier
 * 
 * Replaces the charge mechanic with a simpler, non-gesture-based system:
 * - Each consecutive hit the player lands increases a combo counter
 * - Higher combos = more damage
 * - Combo resets when the player takes damage
 * - Bonus multiplier for hitting with elemental advantage
 * 
 * Combo multipliers:
 *   1 hit  → 1.0× (base)
 *   2 hits → 1.1×
 *   3 hits → 1.25×
 *   4 hits → 1.4×
 *   5+ hits → 1.6× (cap)
 */

const COMBO_MULTIPLIERS = [1.0, 1.0, 1.1, 1.25, 1.4, 1.6];

export class ComboSystem {
  constructor() {
    this.comboCount = 0;
    this.maxCombo = 0;
    this.lastHitTime = 0;
    this.comboTimeout = 8000; // Combo resets after 8s of no hits
    
    // Listeners
    this.listeners = {
      comboChanged: [],
      comboReset: [],
      comboMilestone: []
    };
  }

  /**
   * Register a successful hit
   * @param {number} timestamp - Current time
   * @returns {number} The current combo multiplier to apply
   */
  registerHit(timestamp) {
    // Check for combo timeout
    if (this.comboCount > 0 && timestamp - this.lastHitTime > this.comboTimeout) {
      this._resetCombo('timeout');
    }
    
    this.comboCount++;
    this.lastHitTime = timestamp;
    
    if (this.comboCount > this.maxCombo) {
      this.maxCombo = this.comboCount;
    }
    
    const multiplier = this.getMultiplier();
    
    this._emit('comboChanged', {
      combo: this.comboCount,
      multiplier,
      timestamp
    });
    
    // Milestone notifications
    if (this.comboCount === 3) {
      this._emit('comboMilestone', { combo: 3, label: '🔥 3-HIT COMBO!' });
    } else if (this.comboCount === 5) {
      this._emit('comboMilestone', { combo: 5, label: '⚡ 5-HIT COMBO!' });
    } else if (this.comboCount === 7) {
      this._emit('comboMilestone', { combo: 7, label: '💀 UNSTOPPABLE!' });
    }
    
    return multiplier;
  }

  /**
   * Called when the player takes damage — resets combo
   */
  onDamageTaken() {
    if (this.comboCount > 0) {
      this._resetCombo('hit');
    }
  }

  /**
   * Get current combo damage multiplier
   */
  getMultiplier() {
    const index = Math.min(this.comboCount, COMBO_MULTIPLIERS.length - 1);
    return COMBO_MULTIPLIERS[index];
  }

  /**
   * Get display state
   */
  getState() {
    return {
      comboCount: this.comboCount,
      maxCombo: this.maxCombo,
      multiplier: this.getMultiplier(),
      isActive: this.comboCount >= 2
    };
  }

  /**
   * Reset combo
   */
  _resetCombo(reason) {
    const prevCombo = this.comboCount;
    this.comboCount = 0;
    this._emit('comboReset', { prevCombo, reason });
  }

  /**
   * Reset everything
   */
  reset() {
    this.comboCount = 0;
    this.maxCombo = 0;
    this.lastHitTime = 0;
  }

  /**
   * Register event listener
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
}
