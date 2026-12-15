import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import type { OpponentProfile, TrackId } from './src/game/types.ts';

const PORT = Number(process.env.PORT) || 3000;

interface QueuedPlayer {
  id: string;
  ws: WebSocket;
  profile: OpponentProfile;
  trackId: TrackId;
  queuedAt: number;
}

interface PvPRoom {
  roomId: string;
  trackId: TrackId;
  host: QueuedPlayer;
  guest: QueuedPlayer;
}

interface PrivateRoomEntry {
  code: string;
  trackId: TrackId;
  host: QueuedPlayer;
}

interface OnlineDriverEntry {
  ws: WebSocket;
  friendCode: string;
  profile: OpponentProfile;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  const queue: QueuedPlayer[] = [];
  const rooms = new Map<string, PvPRoom>();
  const privateRooms = new Map<string, PrivateRoomEntry>();
  const onlineByFriendCode = new Map<string, OnlineDriverEntry>();
  const socketToFriendCode = new Map<WebSocket, string>();
  const socketToRoom = new Map<WebSocket, string>();
  const socketToId = new Map<WebSocket, string>();

  const send = (ws: WebSocket, payload: Record<string, unknown>) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const removeFromQueue = (ws: WebSocket) => {
    const idx = queue.findIndex((q) => q.ws === ws);
    if (idx !== -1) queue.splice(idx, 1);
  };

  const removePrivateRoomsBySocket = (ws: WebSocket) => {
    for (const [code, entry] of privateRooms.entries()) {
      if (entry.host.ws === ws) {
        privateRooms.delete(code);
      }
    }
  };

  const leaveRoom = (ws: WebSocket) => {
    const roomId = socketToRoom.get(ws);
    if (!roomId) return;
    socketToRoom.delete(ws);
    const room = rooms.get(roomId);
    if (!room) return;
    const peer = room.host.ws === ws ? room.guest : room.host;
    socketToRoom.delete(peer.ws);
    rooms.delete(roomId);
    send(peer.ws, { type: 'pvp:opponent_left' });
  };

  const pairPlayers = (host: QueuedPlayer, guest: QueuedPlayer, trackId: TrackId) => {
    const roomId = `room-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const room: PvPRoom = { roomId, trackId, host, guest };
    rooms.set(roomId, room);
    socketToRoom.set(host.ws, roomId);
    socketToRoom.set(guest.ws, roomId);

    send(host.ws, {
      type: 'pvp:matched',
      roomId,
      trackId,
      role: 'host',
      opponent: guest.profile,
    });
    send(guest.ws, {
      type: 'pvp:matched',
      roomId,
      trackId,
      role: 'guest',
      opponent: host.profile,
    });
  };

  app.get('/api/pvp/status', (_req, res) => {
    res.json({
      queued: queue.length,
      activeRooms: rooms.size,
      privateRooms: privateRooms.size,
      onlineDrivers: onlineByFriendCode.size,
    });
  });

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `racer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    socketToId.set(ws, clientId);
    send(ws, { type: 'pvp:welcome', clientId, onlineCount: wss.clients.size });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'pvp:register') {
        const friendCode = String(msg.friendCode || '').trim().toUpperCase();
        const profile = msg.profile as OpponentProfile | undefined;
        if (!friendCode || !profile) return;
        const oldCode = socketToFriendCode.get(ws);
        if (oldCode && oldCode !== friendCode) {
          onlineByFriendCode.delete(oldCode);
        }
        socketToFriendCode.set(ws, friendCode);
        onlineByFriendCode.set(friendCode, {
          ws,
          friendCode,
          profile: { ...profile, id: clientId, friendCode, isHuman: true },
        });
      } else if (type === 'pvp:check_friends') {
        const codes = Array.isArray(msg.codes) ? msg.codes.map((c) => String(c).trim().toUpperCase()) : [];
        const onlineCodes: string[] = [];
        for (const c of codes) {
          const entry = onlineByFriendCode.get(c);
          if (entry && entry.ws.readyState === WebSocket.OPEN) {
            onlineCodes.push(c);
          }
        }
        send(ws, { type: 'pvp:friends_status', onlineCodes });
      } else if (type === 'pvp:lookup_friend') {
        const code = String(msg.friendCode || '').trim().toUpperCase();
        const entry = onlineByFriendCode.get(code);
        if (entry && entry.ws.readyState === WebSocket.OPEN) {
          send(ws, {
            type: 'pvp:friend_lookup_result',
            requestId: msg.requestId,
            found: true,
            online: true,
            profile: entry.profile,
          });
        } else {
          send(ws, {
            type: 'pvp:friend_lookup_result',
            requestId: msg.requestId,
            found: false,
            online: false,
          });
        }
      } else if (type === 'pvp:create_room') {
        removeFromQueue(ws);
        removePrivateRoomsBySocket(ws);
        leaveRoom(ws);

        const profile = msg.profile as OpponentProfile | undefined;
        const trackId = (msg.trackId as TrackId) || 'coastal';
        if (!profile || !profile.name) return;

        let code = generateRoomCode();
        while (privateRooms.has(code)) {
          code = generateRoomCode();
        }
        const host: QueuedPlayer = {
          id: clientId,
          ws,
          profile: { ...profile, id: clientId, isHuman: true },
          trackId,
          queuedAt: Date.now(),
        };
        privateRooms.set(code, { code, trackId, host });
        send(ws, { type: 'pvp:room_created', code, trackId });
      } else if (type === 'pvp:cancel_room') {
        removePrivateRoomsBySocket(ws);
      } else if (type === 'pvp:join_room') {
        const code = String(msg.code || '').trim().toUpperCase();
        const profile = msg.profile as OpponentProfile | undefined;
        if (!code || !profile || !profile.name) {
          send(ws, { type: 'pvp:room_error', message: 'Invalid room code.' });
          return;
        }
        const roomEntry = privateRooms.get(code);
        if (!roomEntry || roomEntry.host.ws.readyState !== WebSocket.OPEN) {
          privateRooms.delete(code);
          send(ws, { type: 'pvp:room_error', message: 'Room not found or host disconnected.' });
          return;
        }
        if (roomEntry.host.ws === ws) {
          send(ws, { type: 'pvp:room_error', message: 'You cannot join your own room.' });
          return;
        }
        privateRooms.delete(code);
        removeFromQueue(ws);
        leaveRoom(ws);

        const guest: QueuedPlayer = {
          id: clientId,
          ws,
          profile: { ...profile, id: clientId, isHuman: true },
          trackId: roomEntry.trackId,
          queuedAt: Date.now(),
        };
        pairPlayers(roomEntry.host, guest, roomEntry.trackId);
      } else if (type === 'pvp:challenge_friend') {
        const targetCode = String(msg.targetFriendCode || '').trim().toUpperCase();
        const profile = msg.profile as OpponentProfile | undefined;
        const trackId = (msg.trackId as TrackId) || 'coastal';
        if (!targetCode || !profile) return;

        removeFromQueue(ws);
        removePrivateRoomsBySocket(ws);
        leaveRoom(ws);

        let code = generateRoomCode();
        while (privateRooms.has(code)) {
          code = generateRoomCode();
        }
        const host: QueuedPlayer = {
          id: clientId,
          ws,
          profile: { ...profile, id: clientId, isHuman: true },
          trackId,
          queuedAt: Date.now(),
        };
        privateRooms.set(code, { code, trackId, host });

        const friendEntry = onlineByFriendCode.get(targetCode);
        const isOnline = Boolean(friendEntry && friendEntry.ws.readyState === WebSocket.OPEN && friendEntry.ws !== ws);
        if (friendEntry && isOnline) {
          send(friendEntry.ws, {
            type: 'pvp:incoming_invite',
            code,
            trackId,
            from: host.profile,
          });
        }
        send(ws, { type: 'pvp:challenge_sent', code, trackId, online: isOnline });
      } else if (type === 'pvp:queue') {
        removeFromQueue(ws);
        removePrivateRoomsBySocket(ws);
        leaveRoom(ws);

        const profile = msg.profile as OpponentProfile | undefined;
        const trackId = (msg.trackId as TrackId) || 'metropolis';
        if (!profile || !profile.name) return;

        const entrant: QueuedPlayer = {
          id: clientId,
          ws,
          profile: { ...profile, id: clientId, isHuman: true },
          trackId,
          queuedAt: Date.now(),
        };

        // Pair with waiting human player if available
        const opponentIdx = queue.findIndex((q) => q.ws !== ws && q.ws.readyState === WebSocket.OPEN);
        if (opponentIdx !== -1) {
          const host = queue.splice(opponentIdx, 1)[0];
          pairPlayers(host, entrant, host.trackId);
        } else {
          queue.push(entrant);
          send(ws, { type: 'pvp:queued', position: queue.length });
        }
      } else if (type === 'pvp:cancel') {
        removeFromQueue(ws);
      } else if (type === 'pvp:state') {
        const roomId = socketToRoom.get(ws);
        if (!roomId) return;
        const room = rooms.get(roomId);
        if (!room) return;
        const peer = room.host.ws === ws ? room.guest : room.host;
        send(peer.ws, {
          type: 'pvp:opponent_state',
          payload: msg.payload,
        });
      } else if (type === 'pvp:leave_room') {
        leaveRoom(ws);
        removePrivateRoomsBySocket(ws);
      }
    });

    ws.on('close', () => {
      removeFromQueue(ws);
      removePrivateRoomsBySocket(ws);
      leaveRoom(ws);
      const fc = socketToFriendCode.get(ws);
      if (fc) {
        const existing = onlineByFriendCode.get(fc);
        if (existing?.ws === ws) onlineByFriendCode.delete(fc);
        socketToFriendCode.delete(ws);
      }
      socketToId.delete(ws);
    });
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-store');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Apex Street Racing 3D Server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    wss.close();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

void startServer();
