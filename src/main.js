/**
 * Main.js - Jutsu Clash Game Orchestrator
 * 
 * Initializes and connects all game systems:
 * HandTracker → GestureClassifier → Stabilizer → SequenceDetector → CombatSystem
 * Plus: ComboSystem, AIOpponent, VFX, Sound, HUD
 */

import { HandTracker } from './ai/handTracker.js';
import { GestureClassifier, GESTURES } from './ai/gestureClassifier.js';
import { GestureStabilizer } from './ai/gestureStabilizer.js';
import { SequenceDetector } from './ai/sequenceDetector.js';
import { AIDebugOverlay } from './ai/aiDebugOverlay.js';
import { JutsuDatabase, ELEMENT_COLORS } from './game/jutsuDatabase.js';
import { CombatSystem } from './game/combatSystem.js';
import { ComboSystem } from './game/comboSystem.js';
import { AIOpponent } from './game/aiOpponent.js';
import { VFXEngine } from './vfx/vfxEngine.js';
import { SoundManager } from './audio/soundManager.js';
import { HUD } from './ui/hud.js';
import { MenuScreens } from './ui/menuScreens.js';
import { PvPClient } from './network/pvpClient.js';

class JutsuClash {
  constructor() {
    // Core AI pipeline
    this.handTracker = new HandTracker();
    this.gestureClassifier = new GestureClassifier();
    this.gestureStabilizer = new GestureStabilizer();
    this.jutsuDB = new JutsuDatabase();
    this.sequenceDetector = new SequenceDetector(this.jutsuDB);

    // Game systems
    this.combatSystem = new CombatSystem(this.jutsuDB);
    this.comboSystem = new ComboSystem();
    this.aiOpponent = null; // Created on game start
    
    // PvP System
    this.pvpClient = new PvPClient();

    // Visual + Audio
    this.debugOverlay = null; // Initialized after DOM
    this.vfxEngine = null;
    this.soundManager = new SoundManager();

    // UI
    this.hud = new HUD();
    this.menuScreens = new MenuScreens();

    // State
    this.gameMode = null; // 'pve', 'practice', 'pvp'
    this.difficulty = 'medium';
    this.isGameRunning = false;
    this.isPipelineReady = false;
    this.lastDifficulty = 'medium';

    // Debug
    this.isDebugVisible = true;
  }

  /**
   * Initialize everything
   */
  async init() {
    this._setLoadingStatus('Initializing UI...');

    // Init UI components
    this.hud.init();
    this.menuScreens.init();

    // Init canvases
    const debugCanvas = document.getElementById('debug-canvas');
    const vfxCanvas = document.getElementById('vfx-canvas');

    this.debugOverlay = new AIDebugOverlay(debugCanvas);
    this.vfxEngine = new VFXEngine(vfxCanvas);

    // Bind menu callbacks
    this.menuScreens.onStartPvE((difficulty) => this._startGame('pve', difficulty));
    this.menuScreens.onStartPractice(() => this._startGame('practice'));
    this.menuScreens.onStartPvP(() => this._initPvP());
    this.menuScreens.onRestart(() => {
      if (this.gameMode === 'pvp') {
        this.menuScreens.showScreen('pvpLobby');
      } else {
        this._startGame(this.gameMode, this.lastDifficulty);
      }
    });
    this.menuScreens.onBackToMenu(() => {
      this._stopGame();
      if (this.gameMode === 'pvp') {
        this.pvpClient.disconnect();
      }
    });

    // Wire PvP Client
    this._wirePvPEvents();

    // Bind UI controls
    this._bindControls();

    // Build jutsu reference panel
    this._buildJutsuReference();

    // Initialize AI pipeline
    this._setLoadingStatus('Loading AI model (this may take a moment)...');

    try {
      const videoElement = document.getElementById('webcam-video');
      await this.handTracker.init(videoElement);

      // Set canvas sizes to match video
      const videoWidth = videoElement.videoWidth || 640;
      const videoHeight = videoElement.videoHeight || 480;
      this.debugOverlay.resize(videoWidth, videoHeight);
      this.vfxEngine.resize(videoWidth, videoHeight);

      this.isPipelineReady = true;
      this._setLoadingStatus('AI pipeline ready!');
    } catch (err) {
      console.error('Failed to init hand tracker:', err);
      this._setLoadingStatus(`Error: ${err.message}`);
      // Still show the UI so user can see the error
      setTimeout(() => this._hideLoading(), 2000);
      return;
    }

    // Wire up the AI pipeline
    this._wireUpPipeline();

    // Wire up game events
    this._wireUpGameEvents();

    // Hide loading, show title
    this._hideLoading();

    console.log('[JutsuClash] Initialization complete');
  }

  /**
   * Connect: HandTracker → Classifier → Stabilizer → SequenceDetector
   */
  _wireUpPipeline() {
    // HandTracker emits raw landmarks
    this.handTracker.onResults((data) => {
      const now = data.timestamp;

      if (data.hasHand && data.landmarks) {
        // Classify gesture from landmarks
        const { gesture, confidence, fingerStates } = this.gestureClassifier.classify(data.landmarks);

        // Stabilize
        const stable = this.gestureStabilizer.update(gesture, confidence, now);

        // Update debug overlay
        this.debugOverlay.update({
          landmarks: data.landmarks,
          gesture: stable.gesture,
          confidence,
          fingerStates,
          stability: stable.stability,
          bufferState: this.sequenceDetector.getBufferState(),
          fps: this.handTracker.getFPS()
        });

        // Update HUD gesture display
        this.hud.updateGesture(stable.gesture, confidence);

      } else {
        // No hand detected
        const stable = this.gestureStabilizer.update(GESTURES.NEUTRAL, 0, now);

        this.debugOverlay.update({
          landmarks: null,
          gesture: GESTURES.NEUTRAL,
          confidence: 0,
          fingerStates: [false, false, false, false, false],
          stability: 0,
          bufferState: this.sequenceDetector.getBufferState(),
          fps: this.handTracker.getFPS()
        });

        this.hud.updateGesture(GESTURES.NEUTRAL, 0);
      }
    });

    // Stabilizer confirmed gesture → sequence detector
    this.gestureStabilizer.onGestureChanged((newGesture, prevGesture, timestamp, stability) => {
      // Sound feedback for gesture change
      if (newGesture !== GESTURES.NEUTRAL) {
        this.soundManager.playGestureConfirm();
      }

      // Feed to sequence detector (only during active game)
      if (this.isGameRunning) {
        this.sequenceDetector.onGesture(newGesture, timestamp);
      }
    });

    // Also continuously check for re-seed opportunity in the HandTracker results
    // This handles the case where a jutsu ends with gesture X, and the next
    // jutsu starts with the same gesture X — the user goes NEUTRAL then back to X,
    // but the cooldown was still active when the stabilizer emitted the change.
    this._lastStableGesture = GESTURES.NEUTRAL;

    // Sequence detector events
    this.sequenceDetector.onProgress((gestures, remaining) => {
      this.hud.updateSequenceBuffer(gestures);
    });

    this.sequenceDetector.onReset((reason) => {
      this.hud.updateSequenceBuffer([]);
    });

    // Jutsu detected → execute through combat system
    this.sequenceDetector.onJutsuDetected((jutsu, executionTimeMs, sequence) => {
      if (!this.isGameRunning) return;
      if (this.gameMode === 'practice') {
        // In practice mode, just show the notification without combat
        this.soundManager.playSequenceComplete();
        this.soundManager.playJutsu(jutsu.element);
        this.vfxEngine.triggerJutsu(jutsu.element, 'player');
        this.hud.showJutsuNotification(jutsu, 0, 'normal', 'player');
        return;
      }

      // Get combo multiplier
      const comboMultiplier = this.comboSystem.getMultiplier();

      // Route to appropriate combat system
      if (this.gameMode === 'pvp') {
        // Send to server instead of executing locally
        this.pvpClient.sendJutsu(jutsu.id, executionTimeMs);
        return; // Server will broadcast the result back
      }

      // Execute through local combat (pass combo multiplier as charge level)
      const result = this.combatSystem.executeJutsu('player', jutsu, executionTimeMs, comboMultiplier - 1);

      if (result.success) {
        // Register hit in combo system
        this.comboSystem.registerHit(performance.now());

        this.soundManager.playSequenceComplete();
        this.soundManager.playJutsu(jutsu.element);
        this.vfxEngine.triggerJutsu(jutsu.element, 'player');
        this.hud.showJutsuNotification(jutsu, result.damage, result.effectiveness, 'player');

        // Hit effect on opponent side
        setTimeout(() => {
          this.soundManager.playHit();
          this.vfxEngine.triggerHit('opponent');
        }, 300);
      } else {
        this.hud.showBlocked(result.reason, result);
      }
    });
  }

  /**
   * Wire up combat system events
   */
  _wireUpGameEvents() {
    // Game over
    this.combatSystem.on('gameOver', (data) => {
      this.isGameRunning = false;
      this.soundManager.playGameOver(data.winner === 'player');

      if (this.aiOpponent) {
        this.aiOpponent.stop();
      }

      // Show game over screen after a brief delay for effects
      setTimeout(() => {
        this.menuScreens.showGameOver(
          data.winner,
          data.playerStats,
          data.opponentStats,
          data.duration
        );
      }, 1500);
    });

    // Blocked jutsu
    this.combatSystem.on('blocked', (data) => {
      if (data.who === 'player') {
        this.hud.showBlocked(data.reason, data);
      }
    });

    // Player takes damage → reset combo
    this.combatSystem.on('damage', (data) => {
      if (data.who === 'player') {
        this.comboSystem.onDamageTaken();
      }
    });

    // Combo milestone notifications
    this.comboSystem.on('comboMilestone', (data) => {
      this.hud.showOpponentAction(data.label); // Reuse for player feedback
    });
  }

  /**
   * Initialize PvP Mode Logic & Wiring
   */
  async _initPvP() {
    // Init sound early — this is user-triggered so AudioContext will work
    this.soundManager.init();

    // If already connected, just show the options
    if (this.pvpClient.isConnected) {
      this.menuScreens.setPvPLobbyState('options');
      this.menuScreens.setConnectionStatus(true);
      return;
    }

    this.menuScreens.setPvPLobbyState('waiting');
    this.menuScreens.setConnectionStatus(false);
    
    const waitingText = document.getElementById('pvp-waiting-text');
    if (waitingText) waitingText.textContent = 'Connecting to server...';

    try {
      await this.pvpClient.connect();
      this.menuScreens.setPvPLobbyState('options');
      this.menuScreens.setConnectionStatus(true);
    } catch (e) {
      console.error(e);
      if (waitingText) waitingText.textContent = 'Connection failed. Try again.';
      setTimeout(() => this.menuScreens.setPvPLobbyState('options'), 2000);
    }
  }

  /**
   * Wire up PvP WebSocket Events
   */
  _wirePvPEvents() {
    // Menu events -> PvP Client
    this.menuScreens.onPvP('pvp:createRoom', () => {
      const name = this.menuScreens.getPlayerName();
      this.pvpClient.createRoom(name);
      this.menuScreens.setPvPLobbyState('waiting');
    });

    this.menuScreens.onPvP('pvp:joinRoom', (code) => {
      const name = this.menuScreens.getPlayerName();
      this.pvpClient.joinRoom(code, name);
      this.menuScreens.setPvPLobbyState('waiting');
    });

    this.menuScreens.onPvP('pvp:findMatch', () => {
      const name = this.menuScreens.getPlayerName();
      this.pvpClient.findMatch(name);
      this.menuScreens.setPvPLobbyState('waiting');
    });

    this.menuScreens.onPvP('pvp:cancel', () => {
      if (this.pvpClient.isConnected) {
        this.pvpClient.leave();
      }
    });

    this.menuScreens.onPvP('pvp:ready', () => {
      this.pvpClient.setReady();
      const readyBtn = document.getElementById('btn-pvp-ready');
      if (readyBtn) {
        readyBtn.textContent = 'WAITING FOR OPPONENT...';
        readyBtn.classList.remove('btn-ready-pulse');
        readyBtn.style.opacity = '0.5';
        readyBtn.disabled = true;
      }
    });

    // PvP Client events -> Menu UI
    this.pvpClient.on('room_created', (data) => {
      this.menuScreens.showRoomCode(data.code);
    });

    this.pvpClient.on('room_joined', (data) => {
      this.menuScreens.showMatchup(this.menuScreens.getPlayerName(), data.opponentName);
      this._resetPvPReadyButton();
    });

    this.pvpClient.on('opponent_joined', (data) => {
      this.menuScreens.showMatchup(this.menuScreens.getPlayerName(), data.opponentName);
      this._resetPvPReadyButton();
    });

    this.pvpClient.on('match_found', (data) => {
      this.menuScreens.showMatchup(this.menuScreens.getPlayerName(), data.opponentName);
      this._resetPvPReadyButton();
    });

    this.pvpClient.on('queue_joined', () => {
      document.getElementById('pvp-room-display')?.classList.add('hidden');
      document.getElementById('pvp-waiting-text').textContent = 'Searching for opponent...';
    });

    this.pvpClient.on('error', (data) => {
      alert(`Server Error: ${data.message}`);
      this.menuScreens.setPvPLobbyState('options');
    });

    // Game lifecycle events
    this.pvpClient.on('game_init_sync', () => {
      this._startPvPGameInit();
    });

    this.pvpClient.on('countdown', (data) => {
      // If we're already in the battle screen syncing phase
      if (this.gameMode === 'pvp') {
        const countdownEl = document.getElementById('battle-sync-countdown');
        const statusEl = document.getElementById('battle-sync-status');
        if (countdownEl && statusEl) {
          statusEl.classList.add('hidden');
          countdownEl.classList.remove('hidden');
          countdownEl.textContent = data.count;
          
          countdownEl.style.animation = 'none';
          countdownEl.offsetHeight; // force reflow
          countdownEl.style.animation = 'countdownPulse 1s ease-in-out';
          
          this.soundManager.playHit(); // small tick
        }
      } else {
        // Fallback for old lobby loop (just in case)
        this.menuScreens.showCountdown(data.count);
        this.soundManager.init();
      }
    });

    this.pvpClient.on('game_start', (data) => {
      // Hide the sync overlay
      document.getElementById('battle-sync-overlay')?.classList.add('hidden');
      
      this.isGameRunning = true;
      this._updatePvPHUD(data.state);
      this._gameLoop(performance.now());
    });

    this.pvpClient.on('state_update', (data) => {
      if (this.isGameRunning && this.gameMode === 'pvp') {
        this._updatePvPHUD(data.state);
      }
    });

    this.pvpClient.on('jutsu_result', (data) => {
      if (!this.isGameRunning || this.gameMode !== 'pvp') return;
      this._handlePvPJutsuResult(data.result, data.state);
    });

    this.pvpClient.on('game_over', (data) => {
      if (!this.isGameRunning || this.gameMode !== 'pvp') return;
      this._handlePvPGameOver(data.winner, data.state);
    });

    this.pvpClient.on('opponent_disconnected', () => {
      if (this.isGameRunning && this.gameMode === 'pvp') {
        this.hud.showOpponentAction('OPPONENT DISCONNECTED');
      } else {
        alert('Opponent disconnected.');
        this.menuScreens.setPvPLobbyState('options');
      }
    });

    // Latency / connection quality badge
    this.pvpClient.on('latency_update', (data) => {
      this._updateConnectionBadge(data.latency, data.quality);
    });
  }

  _resetPvPReadyButton() {
    const readyBtn = document.getElementById('btn-pvp-ready');
    if (readyBtn) {
      readyBtn.textContent = '⚔️ READY';
      readyBtn.classList.add('btn-ready-pulse');
      readyBtn.style.opacity = '1';
      readyBtn.disabled = false;
    }
  }

  /**
   * Initialize PvP Game phase (moving to battle screen, waiting for sync)
   */
  _startPvPGameInit() {
    this.gameMode = 'pvp';
    this.isGameRunning = false; // explicitly false until game_start

    // Reset systems
    this.combatSystem.startBattle();
    this.comboSystem.reset();
    this.sequenceDetector.reset();
    this.gestureStabilizer.reset();
    this.vfxEngine.clear();
    this.hud.reset();

    // Start hand tracker (if not already running)
    this.handTracker.start();

    // Show battle screen
    this.menuScreens.showScreen('battle');
    
    // Show battle sync overlay
    const overlay = document.getElementById('battle-sync-overlay');
    const syncBtn = document.getElementById('btn-battle-sync-ready');
    const syncStatus = document.getElementById('battle-sync-status');
    const countdownEl = document.getElementById('battle-sync-countdown');
    
    if (overlay) overlay.classList.remove('hidden');
    if (syncBtn) {
      syncBtn.classList.remove('hidden');
      syncBtn.onclick = () => {
        // Essential for AudioContext initialization in PvP
        this.soundManager.init();
        
        // Essential for VFX scaling
        const videoElement = document.getElementById('webcam-video');
        if (videoElement && videoElement.videoWidth > 0) {
          this.debugOverlay.resize(videoElement.videoWidth, videoElement.videoHeight);
          this.vfxEngine.resize(videoElement.videoWidth, videoElement.videoHeight);
        }
        
        syncBtn.classList.add('hidden');
        if (syncStatus) {
          syncStatus.classList.remove('hidden');
          syncStatus.textContent = 'Waiting for opponent...';
        }
        this.pvpClient.sendBattleReady();
      };
    }
    if (syncStatus) syncStatus.classList.add('hidden');
    if (countdownEl) countdownEl.classList.add('hidden');
    
    // Show connection badge
    this._showConnectionBadge();
  }

  /**
   * Update HUD from Server State
   */
  _updatePvPHUD(serverState) {
    const mySlot = this.pvpClient.mySlot;
    const oppSlot = mySlot === 'player1' ? 'player2' : 'player1';
    
    const myState = serverState.players[mySlot];
    const oppState = serverState.players[oppSlot];
    
    if (!myState || !oppState) return;

    // HP
    this.hud.updateHealth(myState.hp, myState.maxHp, oppState.hp, oppState.maxHp);
    
    // Chakra
    this.hud.updateChakra(myState.chakra, myState.maxChakra);
    
    // Timer
    this.hud.updateTimer(serverState.elapsed);
    
    // We keep local combo state visual (server computes actual dmg, but we want fast UI updates)
    // Server state will snap it if out of sync
    const comboState = this.comboSystem.getState();
    if (comboState.comboCount !== myState.comboCount) {
       // Only sync if server says it dropped
       if (myState.comboCount === 0) {
         this.comboSystem.reset();
       }
    }
    
    // Handle opponent disconnected visually
    if (!oppState.connected) {
       this.hud.showOpponentAction('RECONNECTING...');
    }
  }

  /**
   * Handle jutsu result broadcast from server
   */
  _handlePvPJutsuResult(result, serverState) {
    const isMe = result.attackerSlot === this.pvpClient.mySlot;
    const jutsu = this.jutsuDB.getById(result.jutsuName);
    
    if (!jutsu) return;

    if (isMe) {
      if (result.success) {
        this.soundManager.playSequenceComplete();
        this.soundManager.playJutsu(jutsu.element);
        this.vfxEngine.triggerJutsu(jutsu.element, 'player');
        this.hud.showJutsuNotification(jutsu, result.damage, result.effectiveness, 'player');
        
        setTimeout(() => {
          this.soundManager.playHit();
          this.vfxEngine.triggerHit('opponent');
        }, 300);
      } else {
        // Failed jutsu
        this.hud.showBlocked(result.reason, { id: result.reason });
      }
    } else {
      // Opponent casted jutsu
      if (result.success) {
        this.soundManager.playJutsu(jutsu.element);
        this.vfxEngine.triggerJutsu(jutsu.element, 'opponent');
        this.hud.showOpponentAction(`⚔️ ${jutsu.name}!`);
        this.hud.showJutsuNotification(jutsu, result.damage, result.effectiveness, 'opponent');

        setTimeout(() => {
          this.soundManager.playHit();
          this.vfxEngine.triggerHit('player');
          // Take damage resets local combo indicator
          this.comboSystem.onDamageTaken();
        }, 300);
      }
    }
    
    // Update HUD
    this._updatePvPHUD(serverState);
  }

  /**
   * PvP Game Over
   */
  _handlePvPGameOver(winnerSlot, serverState) {
    this.isGameRunning = false;
    
    const isWin = winnerSlot === this.pvpClient.mySlot;
    this.soundManager.playGameOver(isWin);

    // Stop hand tracking
    this.handTracker.stop();
    this.vfxEngine.clear();

    // Reconstruct stats object for the game over screen
    const mySlot = this.pvpClient.mySlot;
    const oppSlot = mySlot === 'player1' ? 'player2' : 'player1';
    
    const myStats = { ...serverState.players[mySlot] };
    const oppStats = { ...serverState.players[oppSlot] };
    
    setTimeout(() => {
      this.menuScreens.showGameOver(
        isWin ? 'player' : 'opponent',
        myStats.stats || { jutsusUsed: 0, damageDealt: 0, damageTaken: 0, perfectExecutions: 0 },
        oppStats.stats || { jutsusUsed: 0, damageDealt: 0, damageTaken: 0, perfectExecutions: 0 },
        serverState.elapsed || 0
      );
      
      // Hide connection badge
      this._hideConnectionBadge();
      
      // Cleanup game room from client side
      this.pvpClient.leave();
    }, 1500);
  }

  /**
   * Start a PvE game
   */
  _startGame(mode, difficulty = 'medium') {
    this.gameMode = mode;
    this.difficulty = difficulty;
    this.lastDifficulty = difficulty;
    this.isGameRunning = true;

    // Init sound on first user interaction
    this.soundManager.init();

    // Reset systems
    this.combatSystem.startBattle();
    this.comboSystem.reset();
    this.sequenceDetector.reset();
    this.gestureStabilizer.reset();
    this.vfxEngine.clear();
    this.hud.reset();

    // Start hand tracker
    this.handTracker.start();

    // Start AI opponent for PvE
    if (mode === 'pve') {
      this.aiOpponent = new AIOpponent(this.combatSystem, this.jutsuDB, difficulty);

      this.aiOpponent.onAction((action) => {
        if (action.type === 'jutsu' && action.result.success) {
          const jutsu = action.jutsu;
          this.soundManager.playJutsu(jutsu.element);
          this.vfxEngine.triggerJutsu(jutsu.element, 'opponent');
          this.hud.showOpponentAction(`⚔️ ${jutsu.name}!`);
          this.hud.showJutsuNotification(jutsu, action.result.damage, action.result.effectiveness, 'opponent');

          setTimeout(() => {
            this.soundManager.playHit();
            this.vfxEngine.triggerHit('player');
          }, 300);
        }
      });

      this.aiOpponent.start();
    }

    // Show battle screen
    this.menuScreens.showScreen('battle');

    // Start game loop
    this._gameLoop(performance.now());

    console.log(`[JutsuClash] Game started: ${mode} (${difficulty})`);
  }

  /**
   * Stop the current game
   */
  _stopGame() {
    this.isGameRunning = false;
    this.handTracker.stop();

    if (this.aiOpponent) {
      this.aiOpponent.stop();
      this.aiOpponent = null;
    }

    this.vfxEngine.clear();
    this._hideConnectionBadge();
  }

  /**
   * Main game loop
   */
  _gameLoop(timestamp) {
    if (!this.isGameRunning && !this.vfxEngine.isActive()) {
      return; // Stop loop if game is over and no active effects
    }

    // Update game systems
    if (this.isGameRunning) {
      if (this.gameMode !== 'pvp') {
        this.combatSystem.update(timestamp);
      }

      if (this.aiOpponent) {
        this.aiOpponent.update(timestamp);
      }

      // Re-seed check: after jutsu cooldown, if holding a gesture, inject it
      const currentGesture = this.gestureStabilizer.confirmedGesture;
      if (this.sequenceDetector._pendingReseed &&
          this.sequenceDetector.buffer.length === 0 &&
          timestamp >= this.sequenceDetector.cooldownUntil &&
          currentGesture !== GESTURES.NEUTRAL) {
        this.sequenceDetector._pendingReseed = null;
        this.sequenceDetector.onGesture(currentGesture, timestamp);
      }
    }

    // Update VFX
    this.vfxEngine.update(timestamp);

    // Draw overlays
    this.debugOverlay.draw();
    this.vfxEngine.draw();

    // Update HUD
    this._updateHUD(timestamp);

    // Continue loop
    requestAnimationFrame((t) => this._gameLoop(t));
  }

  /**
   * Update all HUD elements
   */
  _updateHUD(timestamp) {
    if (this.gameMode === 'pvp') {
      // PvP HUD is updated event-based, but we still need timer + sequence updates
      const bufferState = this.sequenceDetector.getBufferState();
      this.hud.updateSequenceBuffer(bufferState.gestures);
      return;
    }

    const state = this.combatSystem.getState();
    const comboState = this.comboSystem.getState();

    // Health bars
    this.hud.updateHealth(
      state.player.hp, state.player.maxHp,
      state.opponent.hp, state.opponent.maxHp
    );

    // Chakra
    this.hud.updateChakra(state.player.chakra, state.player.maxChakra);

    // Combo
    this.hud.updateCombo(comboState.comboCount, comboState.multiplier);

    // Timer
    this.hud.updateTimer(state.elapsed);

    // Sequence buffer
    const bufferState = this.sequenceDetector.getBufferState();
    this.hud.updateSequenceBuffer(bufferState.gestures);
  }

  /**
   * Bind UI control buttons
   */
  _bindControls() {
    // Sound toggle
    document.getElementById('btn-sound')?.addEventListener('click', () => {
      this.soundManager.init();
      const enabled = this.soundManager.toggle();
      document.getElementById('btn-sound').textContent = enabled ? '🔊' : '🔇';
    });

    // Debug overlay toggle
    document.getElementById('btn-debug')?.addEventListener('click', () => {
      this.debugOverlay.toggle();
      this.isDebugVisible = !this.isDebugVisible;
      document.getElementById('btn-debug').style.color = this.isDebugVisible ? 'var(--accent-cyan)' : 'var(--text-dim)';
    });

    // Jutsu reference panel toggle
    document.getElementById('btn-jutsu-ref')?.addEventListener('click', () => {
      const panel = document.getElementById('jutsu-ref-panel');
      panel?.classList.toggle('show');
    });

    // Back to menu from battle screen
    document.getElementById('btn-back-battle')?.addEventListener('click', () => {
      this._stopGame();
      this.menuScreens.showScreen('title');
    });
  }

  /**
   * Build the jutsu reference panel content
   */
  _buildJutsuReference() {
    const panel = document.getElementById('jutsu-ref-panel');
    if (!panel) return;

    const elements = ['fire', 'water', 'lightning', 'earth', 'wind'];

    let html = '';
    for (const element of elements) {
      const jutsus = this.jutsuDB.getByElement(element);
      const colors = ELEMENT_COLORS[element];

      html += `<div class="jutsu-ref-element">`;
      html += `<div class="jutsu-ref-element-name" style="color: ${colors.primary}">${element.toUpperCase()}</div>`;

      for (const jutsu of jutsus) {
        const sequenceEmojis = jutsu.sequence.map(g => GestureClassifier.getGestureEmoji(g)).join(' → ');
        html += `
          <div class="jutsu-ref-item">
            <span>${jutsu.name} (${jutsu.baseDamage}dmg / ${jutsu.chakraCost}⚡)</span>
            <span class="jutsu-ref-sequence">${sequenceEmojis}</span>
          </div>
        `;
      }

      html += `</div>`;
    }

    panel.innerHTML = html;
  }

  /**
   * Update loading status text
   */
  _setLoadingStatus(text) {
    const el = document.getElementById('loading-status');
    if (el) el.textContent = text;
    console.log(`[Loading] ${text}`);
  }

  /**
   * Hide loading overlay and show title screen
   */
  _hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      overlay.classList.add('hidden');
    }
    // Only show title if menuScreens hasn't already restored a route
    if (!this.menuScreens.currentScreen || this.menuScreens.currentScreen === 'title') {
      this.menuScreens.showScreen('title');
    }
  }

  // === Connection Badge Helpers ===

  _showConnectionBadge() {
    const badge = document.getElementById('pvp-connection-badge');
    if (badge) badge.classList.add('visible');
  }

  _hideConnectionBadge() {
    const badge = document.getElementById('pvp-connection-badge');
    if (badge) {
      badge.classList.remove('visible', 'quality-good', 'quality-medium', 'quality-poor');
    }
  }

  _updateConnectionBadge(latency, quality) {
    const badge = document.getElementById('pvp-connection-badge');
    const text = document.getElementById('pvp-badge-text');
    if (!badge) return;

    // Only show during active PvP game
    if (this.gameMode !== 'pvp' || !this.isGameRunning) return;

    if (text) text.textContent = `${latency}ms`;
    badge.classList.remove('quality-good', 'quality-medium', 'quality-poor');
    badge.classList.add(`quality-${quality}`);
  }
}

// ===== Bootstrap =====
const game = new JutsuClash();

// Wait for DOM
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => game.init());
} else {
  game.init();
}
