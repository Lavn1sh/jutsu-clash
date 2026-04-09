/**
 * SequenceDetector - Matches gesture sequences to jutsu patterns
 * 
 * Maintains a rolling buffer of confirmed gestures and checks them
 * against the jutsu database for valid 3-gesture sequences.
 * 
 * Key behaviors:
 * - 3-gesture sequences with a 2-second completion window
 * - Deduplicates consecutive identical gestures
 * - Tracks execution speed for damage multiplier
 * - Emits events for sequence progress and jutsu detection
 */

import { GESTURES } from './gestureClassifier.js';

const SEQUENCE_LENGTH = 3;
const SEQUENCE_TIMEOUT = 2500; // ms - time window to complete a sequence

export class SequenceDetector {
  /**
   * @param {Object} jutsuDatabase - The jutsu registry to match against
   */
  constructor(jutsuDatabase) {
    this.jutsuDB = jutsuDatabase;
    
    // Gesture buffer
    this.buffer = [];        // Array of { gesture, timestamp }
    this.firstGestureTime = null;
    
    // Listeners
    this.jutsuListeners = [];
    this.progressListeners = [];
    this.resetListeners = [];
    
    // State
    this.isActive = true;
    this.cooldownUntil = 0;  // Prevent detection briefly after a jutsu fires
  }

  /**
   * Called when a new confirmed gesture is detected
   * @param {string} gesture - Confirmed gesture from stabilizer
   * @param {number} timestamp - Detection timestamp
   */
  onGesture(gesture, timestamp) {
    if (!this.isActive) return;
    
    // Ignore NEUTRAL gestures
    if (gesture === GESTURES.NEUTRAL) return;
    
    // Ignore during post-jutsu cooldown
    if (timestamp < this.cooldownUntil) return;
    
    // Check for timeout - reset if too much time has passed
    if (this.buffer.length > 0 && timestamp - this.firstGestureTime > SEQUENCE_TIMEOUT) {
      this._resetBuffer('timeout');
    }
    
    // Deduplicate: ignore if same as last gesture in buffer
    if (this.buffer.length > 0 && this.buffer[this.buffer.length - 1].gesture === gesture) {
      return;
    }
    
    // Add to buffer
    this.buffer.push({ gesture, timestamp });
    
    if (this.buffer.length === 1) {
      this.firstGestureTime = timestamp;
    }
    
    // Emit progress
    this._emitProgress();
    
    // Check for complete sequence
    if (this.buffer.length === SEQUENCE_LENGTH) {
      const sequence = this.buffer.map(b => b.gesture);
      const executionTime = timestamp - this.firstGestureTime;
      const lastGesture = gesture; // Save last gesture before reset
      
      // Try to match against jutsu database
      const matchedJutsu = this.jutsuDB.findBySequence(sequence);
      
      if (matchedJutsu) {
        this._emitJutsu(matchedJutsu, executionTime, sequence);
        this._resetBuffer('matched');
        // Brief cooldown to prevent accidental re-detection
        this.cooldownUntil = timestamp + 500;
        // Store the last gesture so it can be re-seeded when the user
        // starts a new sequence with the same gesture
        this._pendingReseed = { gesture: lastGesture, timestamp };
      } else {
        // No match - shift buffer: drop oldest, keep last 2 to allow overlapping sequences
        this.buffer.shift();
        this.firstGestureTime = this.buffer[0]?.timestamp || null;
        this._emitProgress();
      }
    }
  }

  /**
   * Called when gesture changes — allows re-seeding after jutsu completion
   * If the user's current gesture is different from what ended the last jutsu,
   * and the buffer is empty, seed it as the start of a new sequence.
   */
  checkReseed(currentGesture, timestamp) {
    if (this._pendingReseed && 
        this.buffer.length === 0 && 
        timestamp >= this.cooldownUntil &&
        currentGesture !== GESTURES.NEUTRAL) {
      // The user went to a different gesture (or NEUTRAL then back) — allow fresh start
      this._pendingReseed = null;
    }
  }

  /**
   * Register listener for successful jutsu detection
   * @param {Function} callback - Receives (jutsu, executionTimeMs, sequence)
   */
  onJutsuDetected(callback) {
    this.jutsuListeners.push(callback);
  }

  /**
   * Register listener for sequence progress updates
   * @param {Function} callback - Receives (currentBuffer, remainingSlots)
   */
  onProgress(callback) {
    this.progressListeners.push(callback);
  }

  /**
   * Register listener for sequence reset events
   * @param {Function} callback - Receives (reason: 'timeout' | 'no_match' | 'matched' | 'manual')
   */
  onReset(callback) {
    this.resetListeners.push(callback);
  }

  _emitJutsu(jutsu, executionTime, sequence) {
    for (const listener of this.jutsuListeners) {
      listener(jutsu, executionTime, sequence);
    }
  }

  _emitProgress() {
    const currentGestures = this.buffer.map(b => b.gesture);
    const remaining = SEQUENCE_LENGTH - this.buffer.length;
    
    for (const listener of this.progressListeners) {
      listener(currentGestures, remaining);
    }
  }

  _resetBuffer(reason) {
    this.buffer = [];
    this.firstGestureTime = null;
    
    for (const listener of this.resetListeners) {
      listener(reason);
    }
  }

  /**
   * Get current buffer state
   */
  getBufferState() {
    return {
      gestures: this.buffer.map(b => b.gesture),
      length: this.buffer.length,
      maxLength: SEQUENCE_LENGTH,
      timeRemaining: this.buffer.length > 0 
        ? Math.max(0, SEQUENCE_TIMEOUT - (performance.now() - this.firstGestureTime))
        : SEQUENCE_TIMEOUT,
      isActive: this.isActive
    };
  }

  /**
   * Manually reset the buffer
   */
  reset() {
    this._resetBuffer('manual');
  }

  /**
   * Enable/disable detection
   */
  setActive(active) {
    this.isActive = active;
    if (!active) {
      this._resetBuffer('manual');
    }
  }
}
