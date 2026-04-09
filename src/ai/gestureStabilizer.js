/**
 * GestureStabilizer - Temporal smoothing filter for gesture classifications
 * 
 * Prevents flickering by requiring a gesture to be consistently detected
 * over a sliding window before accepting it as a confirmed gesture change.
 * 
 * Key behaviors:
 * - Uses a rolling window of recent classifications (~250ms)
 * - Requires ≥70% agreement within the window to emit
 * - Ignores brief NEUTRAL gaps (hand momentarily lost)
 * - Emits gesture changes only with high confidence
 */

import { GESTURES } from './gestureClassifier.js';

const DEFAULT_CONFIG = {
  windowSize: 10,          // Number of frames in the sliding window (~333ms at 30fps)
  agreementThreshold: 0.75,// 75% of frames must agree
  neutralGracePeriod: 200, // ms to ignore brief NEUTRAL transitions
  minConfidence: 0.55      // Minimum average confidence to accept a gesture
};

export class GestureStabilizer {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // Sliding window of recent raw classifications
    this.window = [];
    
    // Current confirmed gesture
    this.confirmedGesture = GESTURES.NEUTRAL;
    this.confirmedAt = 0;
    
    // Neutral tracking (for grace period)
    this.neutralStartTime = null;
    
    // Listeners
    this.changeListeners = [];
  }

  /**
   * Feed a new raw gesture classification into the stabilizer
   * @param {string} gesture - Raw gesture from classifier
   * @param {number} confidence - Classification confidence 0-1
   * @param {number} timestamp - Current time in ms
   * @returns {{ gesture: string, isStable: boolean, stability: number }}
   */
  update(gesture, confidence, timestamp) {
    // Add to sliding window
    this.window.push({ gesture, confidence, timestamp });
    
    // Trim window to configured size
    while (this.window.length > this.config.windowSize) {
      this.window.shift();
    }
    
    // Don't evaluate until we have enough frames
    if (this.window.length < Math.ceil(this.config.windowSize * 0.5)) {
      return { gesture: this.confirmedGesture, isStable: false, stability: 0 };
    }
    
    // Count occurrences of each gesture in window
    const counts = {};
    let totalConfidence = 0;
    
    for (const entry of this.window) {
      counts[entry.gesture] = (counts[entry.gesture] || 0) + 1;
      totalConfidence += entry.confidence;
    }
    
    const avgConfidence = totalConfidence / this.window.length;
    
    // Find the dominant gesture
    let dominantGesture = GESTURES.NEUTRAL;
    let maxCount = 0;
    
    for (const [g, count] of Object.entries(counts)) {
      if (count > maxCount) {
        maxCount = count;
        dominantGesture = g;
      }
    }
    
    const agreement = maxCount / this.window.length;
    const isStable = agreement >= this.config.agreementThreshold && avgConfidence >= this.config.minConfidence;
    
    // Handle NEUTRAL grace period
    if (dominantGesture === GESTURES.NEUTRAL && this.confirmedGesture !== GESTURES.NEUTRAL) {
      if (this.neutralStartTime === null) {
        this.neutralStartTime = timestamp;
      }
      
      // If within grace period, keep the previous gesture
      if (timestamp - this.neutralStartTime < this.config.neutralGracePeriod) {
        return { 
          gesture: this.confirmedGesture, 
          isStable: true, 
          stability: agreement 
        };
      }
    } else {
      this.neutralStartTime = null;
    }
    
    // Check for gesture change
    if (isStable && dominantGesture !== this.confirmedGesture) {
      const previousGesture = this.confirmedGesture;
      this.confirmedGesture = dominantGesture;
      this.confirmedAt = timestamp;
      
      // Emit change event
      this._emitChange(dominantGesture, previousGesture, timestamp, agreement);
    }
    
    return {
      gesture: this.confirmedGesture,
      isStable,
      stability: agreement
    };
  }

  /**
   * Register a listener for confirmed gesture changes
   * @param {Function} callback - Receives (newGesture, previousGesture, timestamp, stability)
   */
  onGestureChanged(callback) {
    this.changeListeners.push(callback);
  }

  /**
   * Remove a change listener
   */
  removeListener(callback) {
    this.changeListeners = this.changeListeners.filter(l => l !== callback);
  }

  /**
   * Emit gesture change to all listeners
   */
  _emitChange(newGesture, previousGesture, timestamp, stability) {
    for (const listener of this.changeListeners) {
      listener(newGesture, previousGesture, timestamp, stability);
    }
  }

  /**
   * Get current window state for debugging
   */
  getWindowState() {
    const counts = {};
    for (const entry of this.window) {
      counts[entry.gesture] = (counts[entry.gesture] || 0) + 1;
    }
    
    return {
      confirmedGesture: this.confirmedGesture,
      windowSize: this.window.length,
      distribution: counts,
      rawWindow: this.window.map(e => e.gesture)
    };
  }

  /**
   * Reset the stabilizer state
   */
  reset() {
    this.window = [];
    this.confirmedGesture = GESTURES.NEUTRAL;
    this.confirmedAt = 0;
    this.neutralStartTime = null;
  }
}
