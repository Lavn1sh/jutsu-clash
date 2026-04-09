/**
 * ChargeSystem - Charge + Release mechanic
 * 
 * When the player holds a FIST gesture continuously, a charge meter builds up.
 * Releasing the charge (by switching to a different gesture) stores the charge
 * level, which applies as a damage multiplier to the next jutsu executed.
 * 
 * Charge fills 0 → 1.0 over 3 seconds linearly.
 * After 3.5s (overcharge), charge decays as a penalty.
 * Max effective charge: 1.0
 */

import { GESTURES } from '../ai/gestureClassifier.js';

const CHARGE_CONFIG = {
  chargeGesture: GESTURES.FIST,
  chargeTime: 3000,          // ms to reach full charge
  overchargeStart: 3500,     // ms when penalty begins
  decayRate: 0.3,            // charge decay per second during overcharge
  storedChargeDuration: 5000 // ms before stored charge expires
};

export class ChargeSystem {
  constructor() {
    this.config = { ...CHARGE_CONFIG };
    
    // Charge state
    this.isCharging = false;
    this.chargeStartTime = 0;
    this.currentCharge = 0;    // 0 to 1
    this.storedCharge = 0;     // Charge stored after release
    this.storedChargeExpiry = 0;
    
    // Visual state
    this.isOvercharging = false;
    
    // Listeners
    this.listeners = {
      chargeStart: [],
      chargeUpdate: [],
      chargeRelease: [],
      chargeExpired: [],
      overcharge: []
    };
  }

  /**
   * Called when gesture changes - starts/stops charging
   * @param {string} gesture - Current confirmed gesture
   * @param {number} timestamp - Current time
   */
  onGestureChanged(gesture, timestamp) {
    if (gesture === this.config.chargeGesture && !this.isCharging) {
      // Start charging
      this.isCharging = true;
      this.chargeStartTime = timestamp;
      this.currentCharge = 0;
      this.isOvercharging = false;
      this._emit('chargeStart', { timestamp });
    } else if (gesture !== this.config.chargeGesture && this.isCharging) {
      // Release charge
      this.isCharging = false;
      this.storedCharge = this.currentCharge;
      this.storedChargeExpiry = timestamp + this.config.storedChargeDuration;
      this._emit('chargeRelease', { charge: this.storedCharge, timestamp });
    }
  }

  /**
   * Update charge level - call every frame
   * @param {number} timestamp - Current time
   */
  update(timestamp) {
    // Update active charging
    if (this.isCharging) {
      const elapsed = timestamp - this.chargeStartTime;
      
      if (elapsed <= this.config.chargeTime) {
        // Linear charge buildup
        this.currentCharge = elapsed / this.config.chargeTime;
        this.isOvercharging = false;
      } else if (elapsed <= this.config.overchargeStart) {
        // Hold at max temporarily
        this.currentCharge = 1.0;
        this.isOvercharging = false;
      } else {
        // Overcharge penalty - charge starts decaying
        if (!this.isOvercharging) {
          this.isOvercharging = true;
          this._emit('overcharge', { timestamp });
        }
        const overchargeElapsed = (elapsed - this.config.overchargeStart) / 1000;
        this.currentCharge = Math.max(0, 1.0 - overchargeElapsed * this.config.decayRate);
      }
      
      this._emit('chargeUpdate', {
        charge: this.currentCharge,
        isOvercharging: this.isOvercharging,
        elapsed
      });
    }
    
    // Check stored charge expiry
    if (this.storedCharge > 0 && timestamp > this.storedChargeExpiry) {
      this.storedCharge = 0;
      this._emit('chargeExpired', { timestamp });
    }
  }

  /**
   * Consume stored charge for a jutsu
   * @returns {number} The charge level (0-1) to use as multiplier input
   */
  consumeCharge() {
    const charge = this.storedCharge;
    this.storedCharge = 0;
    return charge;
  }

  /**
   * Get current visual charge level (for UI display)
   */
  getDisplayCharge() {
    if (this.isCharging) {
      return this.currentCharge;
    }
    return this.storedCharge;
  }

  /**
   * Check if currently charging
   */
  getState() {
    return {
      isCharging: this.isCharging,
      currentCharge: this.currentCharge,
      storedCharge: this.storedCharge,
      isOvercharging: this.isOvercharging,
      hasStoredCharge: this.storedCharge > 0
    };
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

  /**
   * Reset
   */
  reset() {
    this.isCharging = false;
    this.chargeStartTime = 0;
    this.currentCharge = 0;
    this.storedCharge = 0;
    this.storedChargeExpiry = 0;
    this.isOvercharging = false;
  }
}
