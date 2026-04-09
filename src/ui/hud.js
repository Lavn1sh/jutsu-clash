/**
 * HUD - Heads Up Display for the battle screen
 * 
 * Renders and updates all in-game UI elements:
 * - Player & opponent health bars
 * - Chakra bar
 * - Combo streak display
 * - Current gesture display
 * - Sequence buffer slots
 * - Jutsu notification popup
 * - Cooldown indicators
 */

import { GestureClassifier, GESTURES } from '../ai/gestureClassifier.js';
import { ELEMENT_COLORS } from '../game/jutsuDatabase.js';

export class HUD {
  constructor() {
    // Cache DOM elements
    this.elements = {};
    this.notificationTimeout = null;
    this.damagePopups = [];
  }

  /**
   * Initialize HUD - find and cache all DOM elements
   */
  init() {
    // Health bars
    this.elements.playerHpBar = document.getElementById('player-hp-bar');
    this.elements.playerHpText = document.getElementById('player-hp-text');
    this.elements.opponentHpBar = document.getElementById('opponent-hp-bar');
    this.elements.opponentHpText = document.getElementById('opponent-hp-text');
    
    // Chakra
    this.elements.chakraBar = document.getElementById('chakra-bar');
    this.elements.chakraText = document.getElementById('chakra-text');
    
    // Combo
    this.elements.comboCount = document.getElementById('combo-count');
    this.elements.comboMultiplier = document.getElementById('combo-multiplier');
    this.elements.comboContainer = document.getElementById('combo-container');
    
    // Gesture & sequence
    this.elements.currentGesture = document.getElementById('current-gesture');
    this.elements.gestureLabel = document.getElementById('gesture-label');
    this.elements.sequenceSlots = document.querySelectorAll('.sequence-slot');
    
    // Notifications
    this.elements.notification = document.getElementById('jutsu-notification');
    this.elements.notifName = document.getElementById('notif-jutsu-name');
    this.elements.notifDamage = document.getElementById('notif-damage');
    this.elements.notifElement = document.getElementById('notif-element');
    
    // Opponent action  
    this.elements.opponentAction = document.getElementById('opponent-action');
    
    // Timer
    this.elements.battleTimer = document.getElementById('battle-timer');
    
    // Jutsu list reference
    this.elements.jutsuRef = document.getElementById('jutsu-reference');
  }

  /**
   * Update health bars
   */
  updateHealth(playerHp, playerMaxHp, opponentHp, opponentMaxHp) {
    // Player HP
    const playerPct = (playerHp / playerMaxHp) * 100;
    if (this.elements.playerHpBar) {
      this.elements.playerHpBar.style.width = `${playerPct}%`;
      this.elements.playerHpBar.className = 'hp-bar-fill';
      if (playerPct <= 25) this.elements.playerHpBar.classList.add('critical');
      else if (playerPct <= 50) this.elements.playerHpBar.classList.add('low');
    }
    if (this.elements.playerHpText) {
      this.elements.playerHpText.textContent = `${Math.round(playerHp)} / ${playerMaxHp}`;
    }
    
    // Opponent HP
    const oppPct = (opponentHp / opponentMaxHp) * 100;
    if (this.elements.opponentHpBar) {
      this.elements.opponentHpBar.style.width = `${oppPct}%`;
      this.elements.opponentHpBar.className = 'hp-bar-fill opponent';
      if (oppPct <= 25) this.elements.opponentHpBar.classList.add('critical');
      else if (oppPct <= 50) this.elements.opponentHpBar.classList.add('low');
    }
    if (this.elements.opponentHpText) {
      this.elements.opponentHpText.textContent = `${Math.round(opponentHp)} / ${opponentMaxHp}`;
    }
  }

  /**
   * Update chakra bar
   */
  updateChakra(chakra, maxChakra) {
    const pct = (chakra / maxChakra) * 100;
    if (this.elements.chakraBar) {
      this.elements.chakraBar.style.width = `${pct}%`;
      this.elements.chakraBar.classList.toggle('low-chakra', pct <= 20);
    }
    if (this.elements.chakraText) {
      this.elements.chakraText.textContent = `${Math.round(chakra)} / ${maxChakra}`;
    }
  }

  /**
   * Update combo streak display
   */
  updateCombo(comboCount, multiplier) {
    if (this.elements.comboCount) {
      this.elements.comboCount.textContent = comboCount;
    }
    if (this.elements.comboMultiplier) {
      this.elements.comboMultiplier.textContent = multiplier > 1 ? `${multiplier.toFixed(1)}×` : '';
    }
    if (this.elements.comboContainer) {
      this.elements.comboContainer.classList.toggle('active', comboCount >= 2);
      // Add intensity class
      this.elements.comboContainer.classList.toggle('hot', comboCount >= 4);
    }
  }

  /**
   * Update current gesture display
   */
  updateGesture(gesture, confidence) {
    if (this.elements.currentGesture) {
      this.elements.currentGesture.textContent = GestureClassifier.getGestureEmoji(gesture);
      this.elements.currentGesture.className = 'gesture-icon';
      if (gesture !== GESTURES.NEUTRAL) {
        this.elements.currentGesture.classList.add('active');
      }
    }
    if (this.elements.gestureLabel) {
      this.elements.gestureLabel.textContent = gesture.replace('_', ' ');
    }
  }

  /**
   * Update sequence buffer slots
   */
  updateSequenceBuffer(gestures, maxSlots = 3) {
    if (!this.elements.sequenceSlots) return;
    
    this.elements.sequenceSlots.forEach((slot, i) => {
      const emoji = slot.querySelector('.slot-emoji');
      if (i < gestures.length) {
        slot.classList.add('filled');
        slot.classList.remove('empty');
        if (emoji) emoji.textContent = GestureClassifier.getGestureEmoji(gestures[i]);
      } else {
        slot.classList.remove('filled');
        slot.classList.add('empty');
        if (emoji) emoji.textContent = '?';
      }
    });
  }

  /**
   * Show jutsu execution notification
   */
  showJutsuNotification(jutsu, damage, effectiveness, who) {
    if (!this.elements.notification) return;
    
    // Clear previous timeout
    if (this.notificationTimeout) clearTimeout(this.notificationTimeout);
    
    const isPlayer = who === 'player';
    const colors = ELEMENT_COLORS[jutsu.element] || { primary: '#fff', glow: '#fff' };
    
    // Set content
    if (this.elements.notifName) {
      this.elements.notifName.textContent = jutsu.name;
    }
    if (this.elements.notifDamage) {
      this.elements.notifDamage.textContent = `-${damage} HP`;
    }
    if (this.elements.notifElement) {
      this.elements.notifElement.textContent = `${jutsu.element.toUpperCase()} ${this._getEffectivenessText(effectiveness)}`;
      this.elements.notifElement.style.color = colors.primary;
    }
    
    // Show with element color
    this.elements.notification.style.borderColor = colors.primary;
    this.elements.notification.style.setProperty('--notif-glow', colors.glow);
    this.elements.notification.classList.remove('hidden', 'player-jutsu', 'opponent-jutsu');
    this.elements.notification.classList.add('show', isPlayer ? 'player-jutsu' : 'opponent-jutsu');
    
    // Auto hide
    this.notificationTimeout = setTimeout(() => {
      this.elements.notification.classList.remove('show');
      this.elements.notification.classList.add('hidden');
    }, 2000);
  }

  /**
   * Show opponent action text
   */
  showOpponentAction(text) {
    if (!this.elements.opponentAction) return;
    this.elements.opponentAction.textContent = text;
    this.elements.opponentAction.classList.add('show');
    
    setTimeout(() => {
      this.elements.opponentAction.classList.remove('show');
    }, 1500);
  }

  /**
   * Update battle timer
   */
  updateTimer(seconds) {
    if (!this.elements.battleTimer) return;
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    this.elements.battleTimer.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * Show a blocked jutsu reason
   */
  showBlocked(reason, details) {
    const msg = reason === 'cooldown' 
      ? `On cooldown (${details.remaining}s)` 
      : reason === 'chakra'
      ? `Not enough chakra (need ${details.needed})`
      : 'Cannot use jutsu';
    
    this.showOpponentAction(msg); // Reuse the action display for player feedback
  }

  _getEffectivenessText(effectiveness) {
    switch (effectiveness) {
      case 'super_effective': return '⚡ SUPER EFFECTIVE!';
      case 'not_effective': return '↓ Not effective...';
      default: return '';
    }
  }

  /**
   * Reset HUD to initial state
   */
  reset() {
    this.updateHealth(100, 100, 100, 100);
    this.updateChakra(100, 100);
    this.updateCombo(0, 1.0);
    this.updateGesture(GESTURES.NEUTRAL, 0);
    this.updateSequenceBuffer([]);
    
    if (this.elements.notification) {
      this.elements.notification.classList.add('hidden');
      this.elements.notification.classList.remove('show');
    }
  }
}
