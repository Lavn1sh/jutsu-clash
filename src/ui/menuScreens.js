/**
 * MenuScreens - Game flow screen management
 * 
 * Handles title screen, mode select, difficulty select, PvP lobby,
 * and game over screens. Includes hash-based routing for page refresh persistence.
 */

export class MenuScreens {
  constructor() {
    this.screens = {};
    this.currentScreen = null;
    this.callbacks = {
      onStartPvE: null,
      onStartPractice: null,
      onStartPvP: null,
      onRestart: null,
      onBackToMenu: null
    };
    
    // PvP lobby state
    this.pvpLobbyState = 'options'; // options | waiting | matched | countdown

    // Screen → hash route mapping
    this._routes = {
      title: '',
      modeSelect: 'mode',
      difficulty: 'difficulty',
      pvpLobby: 'pvp',
      battle: 'battle',
      gameOver: 'gameover'
    };

    // Reverse map: hash → screen name
    this._hashToScreen = {};
    for (const [screen, hash] of Object.entries(this._routes)) {
      this._hashToScreen[hash] = screen;
    }
  }

  init() {
    this.screens = {
      title: document.getElementById('screen-title'),
      modeSelect: document.getElementById('screen-mode-select'),
      difficulty: document.getElementById('screen-difficulty'),
      pvpLobby: document.getElementById('screen-pvp-lobby'),
      battle: document.getElementById('screen-battle'),
      gameOver: document.getElementById('screen-game-over')
    };

    this._bindEvents();
    this._bindRouting();
    
    // Restore screen from hash (or default to title)
    const restoredScreen = this._screenFromHash();
    if (restoredScreen && restoredScreen !== 'battle' && restoredScreen !== 'gameover') {
      // Can restore menus and PvP lobby; can't restore mid-game
      this.showScreen(restoredScreen, false);
    } else {
      this.showScreen('title', false);
    }
  }

  _bindEvents() {
    // Title screen
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.showScreen('modeSelect');
    });

    // Mode select
    document.getElementById('btn-pve')?.addEventListener('click', () => {
      this.showScreen('difficulty');
    });
    document.getElementById('btn-practice')?.addEventListener('click', () => {
      if (this.callbacks.onStartPractice) this.callbacks.onStartPractice();
      this.showScreen('battle');
    });
    document.getElementById('btn-pvp')?.addEventListener('click', () => {
      if (this.callbacks.onStartPvP) this.callbacks.onStartPvP();
      this.showScreen('pvpLobby');
    });
    document.getElementById('btn-back-mode')?.addEventListener('click', () => {
      this.showScreen('title');
    });

    // Difficulty select
    ['easy', 'medium', 'hard'].forEach(diff => {
      document.getElementById(`btn-${diff}`)?.addEventListener('click', () => {
        if (this.callbacks.onStartPvE) this.callbacks.onStartPvE(diff);
        this.showScreen('battle');
      });
    });
    document.getElementById('btn-back-diff')?.addEventListener('click', () => {
      this.showScreen('modeSelect');
    });

    // Game over
    document.getElementById('btn-rematch')?.addEventListener('click', () => {
      if (this.callbacks.onRestart) this.callbacks.onRestart();
    });
    document.getElementById('btn-menu')?.addEventListener('click', () => {
      if (this.callbacks.onBackToMenu) this.callbacks.onBackToMenu();
      this.showScreen('title');
    });

    // PvP lobby buttons
    document.getElementById('btn-create-room')?.addEventListener('click', () => {
      this._emit('pvp:createRoom');
    });
    document.getElementById('btn-join-room')?.addEventListener('click', () => {
      const code = document.getElementById('pvp-room-code')?.value?.trim();
      if (code && code.length === 4) {
        this._emit('pvp:joinRoom', code);
      }
    });
    document.getElementById('btn-find-match')?.addEventListener('click', () => {
      this._emit('pvp:findMatch');
    });
    document.getElementById('btn-cancel-pvp')?.addEventListener('click', () => {
      this._emit('pvp:cancel');
      this.setPvPLobbyState('options');
    });
    document.getElementById('btn-pvp-ready')?.addEventListener('click', () => {
      this._emit('pvp:ready');
    });
    document.getElementById('btn-copy-code')?.addEventListener('click', () => {
      const code = document.getElementById('pvp-room-code-value')?.textContent;
      if (code) {
        navigator.clipboard.writeText(code).then(() => {
          const btn = document.getElementById('btn-copy-code');
          if (btn) { btn.textContent = '✅'; setTimeout(() => btn.textContent = '📋', 1500); }
        });
      }
    });
    document.getElementById('btn-back-pvp')?.addEventListener('click', () => {
      this._emit('pvp:cancel');
      this.showScreen('modeSelect');
    });

    // Room code auto-uppercase
    document.getElementById('pvp-room-code')?.addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
  }

  // === Hash-Based Routing ===

  _bindRouting() {
    window.addEventListener('hashchange', () => {
      const targetScreen = this._screenFromHash();
      if (targetScreen && targetScreen !== this.currentScreen) {
        // Only allow restoring non-game screens via hash
        if (targetScreen === 'battle' || targetScreen === 'gameover') {
          // Redirect to title — can't restore mid-game
          this.showScreen('title');
          return;
        }
        this.showScreen(targetScreen, false); // Don't re-push hash
        
        // If navigating to PvP lobby via hash, trigger PvP init
        if (targetScreen === 'pvpLobby' && this.callbacks.onStartPvP) {
          this.callbacks.onStartPvP();
        }
      }
    });
  }

  _screenFromHash() {
    const hash = window.location.hash.replace('#', '');
    return this._hashToScreen[hash] || null;
  }

  _updateHash(screenName) {
    const hash = this._routes[screenName];
    if (hash !== undefined) {
      const newHash = hash ? `#${hash}` : '#';
      // Only update if different to avoid infinite loops
      if (window.location.hash !== newHash && `#${window.location.hash.replace('#', '')}` !== newHash) {
        history.replaceState(null, '', newHash === '#' ? window.location.pathname : newHash);
      }
    }
  }

  /**
   * Show a specific screen, hide all others
   */
  showScreen(name, updateHash = true) {
    Object.entries(this.screens).forEach(([key, el]) => {
      if (el) {
        if (key === name) {
          el.classList.remove('hidden');
          el.classList.add('visible');
        } else {
          el.classList.add('hidden');
          el.classList.remove('visible');
        }
      }
    });
    this.currentScreen = name;

    if (updateHash) {
      this._updateHash(name);
    }
  }

  /**
   * Show game over screen with results
   */
  showGameOver(winner, playerStats, opponentStats, duration) {
    const isPlayerWin = winner === 'player';
    
    const resultTitle = document.getElementById('result-title');
    const resultSubtitle = document.getElementById('result-subtitle');
    const statsContainer = document.getElementById('game-stats');
    
    if (resultTitle) {
      resultTitle.textContent = isPlayerWin ? 'VICTORY!' : 'DEFEATED';
      resultTitle.className = `result-title ${isPlayerWin ? 'victory' : 'defeat'}`;
    }
    
    if (resultSubtitle) {
      resultSubtitle.textContent = isPlayerWin 
        ? 'Your jutsu technique was superior!' 
        : 'Train harder and try again!';
    }
    
    if (statsContainer) {
      const mins = Math.floor(duration / 60);
      const secs = Math.floor(duration % 60);
      
      statsContainer.innerHTML = `
        <div class="stat-row">
          <span class="stat-label">Battle Duration</span>
          <span class="stat-value">${mins}:${secs.toString().padStart(2, '0')}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Jutsus Used</span>
          <span class="stat-value">${playerStats.jutsusUsed}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Damage Dealt</span>
          <span class="stat-value">${playerStats.damageDealt}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Damage Taken</span>
          <span class="stat-value">${playerStats.damageTaken}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Perfect Executions</span>
          <span class="stat-value">${playerStats.perfectExecutions}</span>
        </div>
      `;
    }
    
    this.showScreen('gameOver');
  }

  /**
   * Set callback functions
   */
  onStartPvE(cb) { this.callbacks.onStartPvE = cb; }
  onStartPractice(cb) { this.callbacks.onStartPractice = cb; }
  onStartPvP(cb) { this.callbacks.onStartPvP = cb; }
  onRestart(cb) { this.callbacks.onRestart = cb; }
  onBackToMenu(cb) { this.callbacks.onBackToMenu = cb; }

  // === PvP Lobby State Management ===

  /**
   * Set PvP lobby visual state with smooth transitions
   */
  setPvPLobbyState(state) {
    this.pvpLobbyState = state;
    const nameSection = document.querySelector('.pvp-name-section');
    const options = document.querySelector('.pvp-options');
    const waiting = document.getElementById('pvp-waiting');
    const matched = document.getElementById('pvp-matched');
    const countdown = document.getElementById('pvp-countdown');
    const backBtn = document.getElementById('btn-back-pvp');

    // Hide all PvP sub-sections
    [options, waiting, matched, countdown].forEach(el => {
      if (el) el.classList.add('hidden');
    });

    switch (state) {
      case 'options':
        if (nameSection) nameSection.classList.remove('hidden');
        if (options) options.classList.remove('hidden');
        if (backBtn) backBtn.classList.remove('hidden');
        // Reset room code display
        document.getElementById('pvp-room-display')?.classList.add('hidden');
        break;
      case 'waiting':
        if (nameSection) nameSection.classList.add('hidden');
        if (waiting) waiting.classList.remove('hidden');
        if (backBtn) backBtn.classList.add('hidden');
        break;
      case 'matched':
        if (nameSection) nameSection.classList.add('hidden');
        if (matched) matched.classList.remove('hidden');
        if (backBtn) backBtn.classList.add('hidden');
        break;
      case 'countdown':
        if (nameSection) nameSection.classList.add('hidden');
        if (countdown) countdown.classList.remove('hidden');
        if (backBtn) backBtn.classList.add('hidden');
        break;
    }
  }

  /**
   * Update connection status indicator
   */
  setConnectionStatus(connected) {
    const el = document.getElementById('pvp-connection-status');
    const text = document.getElementById('pvp-status-text');
    if (el) {
      el.classList.toggle('connected', connected);
      el.classList.toggle('disconnected', !connected);
    }
    if (text) {
      text.textContent = connected ? 'Connected to server' : 'Not connected';
    }
  }

  /**
   * Show room code in waiting state
   */
  showRoomCode(code) {
    const display = document.getElementById('pvp-room-display');
    const value = document.getElementById('pvp-room-code-value');
    const waitText = document.getElementById('pvp-waiting-text');
    
    if (display) display.classList.remove('hidden');
    if (value) value.textContent = code;
    if (waitText) waitText.textContent = 'Waiting for opponent...';
  }

  /**
   * Show VS screen with player names
   */
  showMatchup(myName, opponentName) {
    const myEl = document.getElementById('pvp-my-name');
    const oppEl = document.getElementById('pvp-opponent-name');
    if (myEl) myEl.textContent = myName;
    if (oppEl) oppEl.textContent = opponentName;
    this.setPvPLobbyState('matched');
  }

  /**
   * Show countdown number
   */
  showCountdown(count) {
    const el = document.getElementById('pvp-countdown-number');
    if (el) {
      el.textContent = count;
      // Re-trigger animation
      el.style.animation = 'none';
      el.offsetHeight; // Force reflow
      el.style.animation = 'countdownPulse 1s ease-in-out';
    }
    this.setPvPLobbyState('countdown');
  }

  /**
   * Get player name from input
   */
  getPlayerName() {
    return document.getElementById('pvp-name')?.value?.trim() || 'Player';
  }

  // === Simple Event System for PvP ===
  _pvpListeners = {};
  
  onPvP(event, callback) {
    if (!this._pvpListeners[event]) this._pvpListeners[event] = [];
    this._pvpListeners[event].push(callback);
  }

  _emit(event, data) {
    const listeners = this._pvpListeners[event];
    if (listeners) {
      for (const cb of listeners) cb(data);
    }
  }
}
