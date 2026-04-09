/**
 * Jutsu Clash — PvP WebSocket Server
 * 
 * Features:
 * - Room-based matchmaking with 4-character codes
 * - Auto-matchmaking queue (find random opponent)
 * - Server-authoritative game state
 * - Heartbeat / disconnect detection
 * - Room cleanup for stale games
 * 
 * Protocol (JSON messages):
 * 
 * Client → Server:
 *   { type: 'create_room', name }
 *   { type: 'join_room', code, name }
 *   { type: 'find_match', name }
 *   { type: 'cancel_match' }
 *   { type: 'ready' }
 *   { type: 'jutsu', jutsuId, executionTime }
 *   { type: 'leave' }
 *   { type: 'pong' }
 * 
 * Server → Client:
 *   { type: 'room_created', code, slot }
 *   { type: 'room_joined', code, slot, opponentName }
 *   { type: 'opponent_joined', opponentName }
 *   { type: 'match_found', code, slot, opponentName }
 *   { type: 'countdown', count }
 *   { type: 'game_start', state }
 *   { type: 'jutsu_result', result, state }
 *   { type: 'state_update', state }
 *   { type: 'game_over', winner, state }
 *   { type: 'opponent_disconnected' }
 *   { type: 'opponent_reconnected' }
 *   { type: 'error', message }
 *   { type: 'ping' }
 */

import { WebSocketServer } from 'ws';
import { GameRoom, PVP_CONFIG } from './gameRoom.js';

const PORT = process.env.PORT || 8080;

// === State ===
const rooms = new Map();        // roomCode → GameRoom
const playerRooms = new Map();  // playerId → roomCode
const matchQueue = [];          // Array of { playerId, ws, name }
let nextPlayerId = 1;

// === Server Setup ===
const wss = new WebSocketServer({ port: PORT });

console.log(`⚡ Jutsu Clash PvP Server running on port ${PORT}`);

wss.on('connection', (ws) => {
  const playerId = `player_${nextPlayerId++}`;
  ws._playerId = playerId;
  
  console.log(`[+] Player connected: ${playerId}`);
  
  ws.isAlive = true;
  
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  
  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      handleMessage(playerId, ws, msg);
    } catch (e) {
      sendError(ws, 'Invalid message format');
    }
  });
  
  ws.on('close', () => {
    console.log(`[-] Player disconnected: ${playerId}`);
    handleDisconnect(playerId);
  });
  
  ws.on('error', (err) => {
    console.error(`[!] WebSocket error for ${playerId}:`, err.message);
  });
});

// === Message Handler ===
function handleMessage(playerId, ws, msg) {
  switch (msg.type) {
    case 'create_room':
      handleCreateRoom(playerId, ws, msg.name);
      break;
      
    case 'join_room':
      handleJoinRoom(playerId, ws, msg.code, msg.name);
      break;
      
    case 'find_match':
      handleFindMatch(playerId, ws, msg.name);
      break;
      
    case 'cancel_match':
      handleCancelMatch(playerId);
      break;
      
    case 'ready':
      handleReady(playerId);
      break;

    case 'battle_ready':
      handleBattleReady(playerId);
      break;
      
    case 'jutsu':
      handleJutsu(playerId, msg.jutsuId, msg.executionTime);
      break;
      break;
      
    case 'leave':
      handleLeave(playerId);
      break;
      
    case 'pong':
      ws.isAlive = true;
      break;
      
    case 'ping_measure':
      // Client is measuring latency — echo back immediately
      send(ws, { type: 'pong_measure' });
      break;
      
    default:
      sendError(ws, `Unknown message type: ${msg.type}`);
  }
}

// === Room Management ===

function handleCreateRoom(playerId, ws, name) {
  // Remove from any existing room
  handleLeave(playerId);
  
  const code = generateRoomCode();
  const room = new GameRoom(code);
  rooms.set(code, room);
  
  const result = room.addPlayer(playerId, ws, name);
  if (result.success) {
    playerRooms.set(playerId, code);
    send(ws, {
      type: 'room_created',
      code,
      slot: result.slot
    });
    console.log(`[Room] Created: ${code} by ${name}`);
  } else {
    sendError(ws, result.error);
  }
}

function handleJoinRoom(playerId, ws, code, name) {
  handleLeave(playerId);
  
  const upperCode = code?.toUpperCase();
  const room = rooms.get(upperCode);
  
  if (!room) {
    sendError(ws, `Room '${code}' not found`);
    return;
  }
  
  const result = room.addPlayer(playerId, ws, name);
  if (result.success) {
    playerRooms.set(playerId, upperCode);
    
    // Notify joiner
    const otherPlayer = [...room.players.values()].find(p => p.slot !== result.slot);
    send(ws, {
      type: 'room_joined',
      code: upperCode,
      slot: result.slot,
      opponentName: otherPlayer?.name || 'Opponent'
    });
    
    // Notify existing player
    if (otherPlayer?.ws) {
      send(otherPlayer.ws, {
        type: 'opponent_joined',
        opponentName: name || 'Opponent'
      });
    }
    
    console.log(`[Room] ${name} joined: ${upperCode}`);
  } else {
    sendError(ws, result.error);
  }
}

function handleFindMatch(playerId, ws, name) {
  handleLeave(playerId);
  
  // Remove from queue if already there
  const existingIdx = matchQueue.findIndex(q => q.playerId === playerId);
  if (existingIdx !== -1) matchQueue.splice(existingIdx, 1);
  
  // Check if someone is already waiting
  if (matchQueue.length > 0) {
    const opponent = matchQueue.shift();
    
    // Create a room for the match
    const code = generateRoomCode();
    const room = new GameRoom(code);
    rooms.set(code, room);
    
    const r1 = room.addPlayer(opponent.playerId, opponent.ws, opponent.name);
    const r2 = room.addPlayer(playerId, ws, name);
    
    playerRooms.set(opponent.playerId, code);
    playerRooms.set(playerId, code);
    
    // Notify both players
    send(opponent.ws, {
      type: 'match_found',
      code,
      slot: r1.slot,
      opponentName: name || 'Opponent'
    });
    
    send(ws, {
      type: 'match_found',
      code,
      slot: r2.slot,
      opponentName: opponent.name || 'Opponent'
    });
    
    console.log(`[Match] Paired: ${opponent.name} vs ${name} → Room ${code}`);
  } else {
    // Add to queue
    matchQueue.push({ playerId, ws, name: name || 'Player' });
    send(ws, { type: 'queue_joined' });
    console.log(`[Queue] ${name} is waiting for a match...`);
  }
}

function handleCancelMatch(playerId) {
  const idx = matchQueue.findIndex(q => q.playerId === playerId);
  if (idx !== -1) {
    matchQueue.splice(idx, 1);
    console.log(`[Queue] Player left queue: ${playerId}`);
  }
}

function handleReady(playerId) {
  const code = playerRooms.get(playerId);
  if (!code) return;
  
  const room = rooms.get(code);
  if (!room) return;
  
  room.setReady(playerId);
  console.log(`[Room] ${playerId} is ready in ${code}`);
}

function handleBattleReady(playerId) {
  const code = playerRooms.get(playerId);
  if (!code) return;
  
  const room = rooms.get(code);
  if (!room) return;
  
  room.setBattleReady(playerId);
  console.log(`[Room] ${playerId} is battle-sync ready in ${code}`);
}

function handleJutsu(playerId, jutsuId, executionTime) {
  const code = playerRooms.get(playerId);
  if (!code) return;
  
  const room = rooms.get(code);
  if (!room) return;
  
  const result = room.executeJutsu(playerId, jutsuId, executionTime);
  if (!result) return;
  
  // Broadcast result + updated state to both players
  const gameState = room.getGameState();
  room._broadcast({
    type: 'jutsu_result',
    result,
    state: gameState
  });
}

function handleLeave(playerId) {
  // Remove from match queue
  const queueIdx = matchQueue.findIndex(q => q.playerId === playerId);
  if (queueIdx !== -1) matchQueue.splice(queueIdx, 1);
  
  // Leave room
  const code = playerRooms.get(playerId);
  if (!code) return;
  
  const room = rooms.get(code);
  if (room) {
    room.removePlayer(playerId);
    
    // Notify opponent
    for (const player of room.players.values()) {
      if (player.ws?.readyState === 1) {
        send(player.ws, { type: 'opponent_disconnected' });
      }
    }
    
    // Clean up empty rooms
    if (room.players.size === 0 || room.isExpired()) {
      room.destroy();
      rooms.delete(code);
      console.log(`[Room] Destroyed: ${code}`);
    }
  }
  
  playerRooms.delete(playerId);
}

function handleDisconnect(playerId) {
  const code = playerRooms.get(playerId);
  
  if (code) {
    const room = rooms.get(code);
    if (room) {
      room.removePlayer(playerId);
      
      // Notify opponent about disconnect
      for (const player of room.players.values()) {
        if (player.ws?.readyState === 1) {
          send(player.ws, { type: 'opponent_disconnected' });
        }
      }
    }
  }
  
  // Remove from match queue
  const queueIdx = matchQueue.findIndex(q => q.playerId === playerId);
  if (queueIdx !== -1) matchQueue.splice(queueIdx, 1);
  
  playerRooms.delete(playerId);
}

// === Utilities ===

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I/O/0/1 to avoid confusion
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function send(ws, msg) {
  if (ws?.readyState === 1) {
    ws.send(JSON.stringify(msg));
  }
}

function sendError(ws, message) {
  send(ws, { type: 'error', message });
}

// === Heartbeat ===
const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) {
      console.log(`[Heartbeat] Terminating dead connection: ${ws._playerId}`);
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

// === Room Cleanup ===
const cleanup = setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.isExpired()) {
      room.destroy();
      rooms.delete(code);
      console.log(`[Cleanup] Removed stale room: ${code}`);
    }
  }
}, 60000);

// === Graceful Shutdown ===
process.on('SIGINT', () => {
  console.log('\n[Server] Shutting down...');
  clearInterval(heartbeat);
  clearInterval(cleanup);
  
  for (const room of rooms.values()) {
    room.destroy();
  }
  
  wss.close(() => {
    console.log('[Server] Closed.');
    process.exit(0);
  });
});

// === Periodic State Broadcast ===
// Send state updates to active rooms every 500ms for smooth client sync
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.state === 'active') {
      const state = room.getGameState();
      room._broadcast({ type: 'state_update', state });
    }
  }
}, 500);
