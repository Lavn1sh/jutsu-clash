/**
 * PvPClient - WebSocket client for multiplayer battles
 * 
 * Handles connection management, room creation/joining,
 * matchmaking, and real-time game state synchronization.
 * Includes ping/latency tracking for connection quality display.
 */

export class PvPClient {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.roomCode = null;
    this.mySlot = null; // 'player1' or 'player2'
    this.opponentName = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;

    // Server URL — auto-detect localhost vs production
    this.serverUrl = this._getServerUrl();

    // Event listeners
    this._listeners = {};

    // Ping / latency tracking
    this.latency = 0;
    this._pingInterval = null;
    this._pingSentAt = 0;
  }

  /**
   * Connect to the PvP server
   * @returns {Promise<boolean>}
   */
  async connect() {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.serverUrl);

        this.ws.onopen = () => {
          console.log('[PvP] Connected to server');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this._emit('connected');
          this._startPing();
          resolve(true);
        };

        this.ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            this._handleMessage(msg);
          } catch (e) {
            console.error('[PvP] Invalid message:', e);
          }
        };

        this.ws.onclose = () => {
          console.log('[PvP] Disconnected from server');
          this.isConnected = false;
          this._stopPing();
          this._emit('disconnected');
          this._attemptReconnect();
        };

        this.ws.onerror = (err) => {
          console.error('[PvP] WebSocket error');
          if (!this.isConnected) {
            reject(new Error('Connection failed'));
          }
        };

        // Timeout
        setTimeout(() => {
          if (!this.isConnected) {
            this.ws?.close();
            reject(new Error('Connection timeout'));
          }
        }, 5000);

      } catch (e) {
        reject(e);
      }
    });
  }

  /**
   * Create a new room
   */
  createRoom(name = 'Player') {
    this._send({ type: 'create_room', name });
  }

  /**
   * Join an existing room by code
   */
  joinRoom(code, name = 'Player') {
    this._send({ type: 'join_room', code: code.toUpperCase(), name });
  }

  /**
   * Join the matchmaking queue
   */
  findMatch(name = 'Player') {
    this._send({ type: 'find_match', name });
  }

  /**
   * Cancel matchmaking
   */
  cancelMatch() {
    this._send({ type: 'cancel_match' });
  }

  /**
   * Signal ready to start
   */
  setReady() {
    this._send({ type: 'ready' });
  }

  /**
   * Signal ready to start combat from battle screen
   */
  sendBattleReady() {
    this._send({ type: 'battle_ready' });
  }

  /**
   * Send a jutsu execution to the server
   */
  sendJutsu(jutsuId, executionTime) {
    this._send({
      type: 'jutsu',
      jutsuId,
      executionTime: Math.round(executionTime)
    });
  }

  /**
   * Leave current room
   */
  leave() {
    this._send({ type: 'leave' });
    this.roomCode = null;
    this.mySlot = null;
    this.opponentName = null;
  }

  /**
   * Disconnect from server
   */
  disconnect() {
    this.maxReconnectAttempts = 0; // Prevent auto-reconnect
    this._stopPing();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }

  // === Ping / Latency ===

  /**
   * Start periodic ping measurement
   */
  _startPing() {
    this._stopPing();
    this._pingInterval = setInterval(() => {
      if (this.isConnected) {
        this._pingSentAt = performance.now();
        this._send({ type: 'ping_measure' });
      }
    }, 3000);
  }

  /**
   * Stop ping measurement
   */
  _stopPing() {
    if (this._pingInterval) {
      clearInterval(this._pingInterval);
      this._pingInterval = null;
    }
  }

  /**
   * Get current latency in ms
   */
  getLatency() {
    return this.latency;
  }

  /**
   * Get connection quality tier
   * @returns {'good' | 'medium' | 'poor'}
   */
  getConnectionQuality() {
    if (this.latency < 80) return 'good';
    if (this.latency < 200) return 'medium';
    return 'poor';
  }

  // === Event System ===

  /**
   * Register event listener
   * Events: connected, disconnected, room_created, room_joined, opponent_joined,
   *         match_found, queue_joined, countdown, game_start, jutsu_result,
   *         state_update, game_over, opponent_disconnected, error
   */
  on(event, callback) {
    if (!this._listeners[event]) {
      this._listeners[event] = [];
    }
    this._listeners[event].push(callback);
    return this; // Chainable
  }

  off(event, callback) {
    if (this._listeners[event]) {
      this._listeners[event] = this._listeners[event].filter(cb => cb !== callback);
    }
  }

  _emit(event, data) {
    const listeners = this._listeners[event];
    if (listeners) {
      for (const cb of listeners) {
        cb(data);
      }
    }
  }

  // === Message Handling ===

  _handleMessage(msg) {
    switch (msg.type) {
      case 'room_created':
        this.roomCode = msg.code;
        this.mySlot = msg.slot;
        this._emit('room_created', { code: msg.code, slot: msg.slot });
        break;

      case 'room_joined':
        this.roomCode = msg.code;
        this.mySlot = msg.slot;
        this.opponentName = msg.opponentName;
        this._emit('room_joined', { code: msg.code, slot: msg.slot, opponentName: msg.opponentName });
        break;

      case 'opponent_joined':
        this.opponentName = msg.opponentName;
        this._emit('opponent_joined', { opponentName: msg.opponentName });
        break;

      case 'match_found':
        this.roomCode = msg.code;
        this.mySlot = msg.slot;
        this.opponentName = msg.opponentName;
        this._emit('match_found', { code: msg.code, slot: msg.slot, opponentName: msg.opponentName });
        break;

      case 'queue_joined':
        this._emit('queue_joined');
        break;

      case 'game_init_sync':
        this._emit('game_init_sync');
        break;

      case 'countdown':
        this._emit('countdown', { count: msg.count });
        break;

      case 'game_start':
        this._emit('game_start', { state: msg.state });
        break;

      case 'jutsu_result':
        this._emit('jutsu_result', { result: msg.result, state: msg.state });
        break;

      case 'state_update':
        this._emit('state_update', { state: msg.state });
        break;

      case 'game_over':
        this._emit('game_over', { winner: msg.winner, state: msg.state });
        break;

      case 'opponent_disconnected':
        this._emit('opponent_disconnected');
        break;

      case 'opponent_reconnected':
        this._emit('opponent_reconnected');
        break;

      case 'error':
        console.error('[PvP] Server error:', msg.message);
        this._emit('error', { message: msg.message });
        break;

      case 'ping':
        this._send({ type: 'pong' });
        break;

      case 'pong_measure':
        // Response from our ping_measure — calculate RTT
        if (this._pingSentAt > 0) {
          this.latency = Math.round(performance.now() - this._pingSentAt);
          this._emit('latency_update', { latency: this.latency, quality: this.getConnectionQuality() });
        }
        break;
    }
  }

  // === Internals ===

  _send(msg) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  _attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1);

    console.log(`[PvP] Reconnecting in ${Math.round(delay)}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    setTimeout(async () => {
      try {
        await this.connect();
        // Re-join room if we were in one
        if (this.roomCode) {
          this.joinRoom(this.roomCode, 'Player');
        }
      } catch (e) {
        console.error('[PvP] Reconnect failed');
      }
    }, delay);
  }

  _getServerUrl() {
    // In production, use the same host
    // In development, the server runs on port 8080
    const hostname = window.location.hostname;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';

    if (isLocal) {
      return `ws://${hostname}:8080`;
    }

    // Production: assume server is on the same domain but different port
    // Or use an environment variable / config
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `wss://jutsu-clash.onrender.com`;
  }

  /**
   * Get connection status
   */
  getStatus() {
    return {
      connected: this.isConnected,
      roomCode: this.roomCode,
      mySlot: this.mySlot,
      opponentName: this.opponentName,
      latency: this.latency,
      quality: this.getConnectionQuality()
    };
  }
}
