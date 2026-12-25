import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type ManeuverType = 'right' | 'left' | 'straight' | 'slight-right' | 'slight-left' | 'arrive';
type NavProvider = 'waze' | 'gmaps';
type MediaSource = 'spotify' | 'bluetooth' | 'youtube_music';
type WazeAlertType = 'police' | 'hazard' | 'traffic' | 'camera';

interface LiveGpsPayload {
  speedKmh: number;
  headingDeg: number;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  updatedAt: number;
}

interface LiveNavigationPayload {
  provider: NavProvider;
  maneuver: ManeuverType;
  instructionPrefix: string;
  street: string;
  distanceMeters: number;
  etaMinutes: number;
  remainingKm: number;
  destinationName: string;
  updatedAt: number;
}

interface LiveWazeAlertPayload {
  id: string;
  alertType: WazeAlertType;
  label: string;
  distanceMeters: number;
  updatedAt: number;
}

interface LiveMediaPayload {
  source: MediaSource;
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  coverUrl?: string;
  updatedAt: number;
}

interface BridgeRoomState {
  code: string;
  phoneConnected: boolean;
  phoneName: string | null;
  transport: 'wifi' | 'hotspot' | 'webhook' | null;
  lastSeenAt: number;
  gps: LiveGpsPayload | null;
  navigation: LiveNavigationPayload | null;
  wazeAlert: LiveWazeAlertPayload | null;
  media: LiveMediaPayload | null;
}

interface BridgeClient {
  ws: WebSocket;
  role: 'headunit' | 'phone';
  deviceName: string;
  transport: 'wifi' | 'hotspot';
}

interface BridgeRoom {
  code: string;
  token: string;
  createdAt: number;
  state: BridgeRoomState;
  clients: Set<BridgeClient>;
}

const rooms = new Map<string, BridgeRoom>();
const MAX_ROOMS = 500;
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function cleanString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen) || fallback;
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeCoverUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function validateManeuver(value: unknown): ManeuverType {
  const allowed: ManeuverType[] = ['right', 'left', 'straight', 'slight-right', 'slight-left', 'arrive'];
  return allowed.includes(value as ManeuverType) ? (value as ManeuverType) : 'straight';
}

function validateGps(raw: Record<string, unknown>): LiveGpsPayload {
  const lat = raw.lat !== undefined ? clampNum(raw.lat, -90, 90, 0) : undefined;
  const lng = raw.lng !== undefined ? clampNum(raw.lng, -180, 180, 0) : undefined;
  const accuracyM = raw.accuracyM !== undefined ? clampNum(raw.accuracyM, 0, 5000, 10) : undefined;
  return {
    speedKmh: Number(clampNum(raw.speedKmh, 0, 320, 0).toFixed(1)),
    headingDeg: Math.round(clampNum(raw.headingDeg, 0, 360, 0) % 360),
    lat,
    lng,
    accuracyM,
    updatedAt: Date.now(),
  };
}

function validateNavigation(raw: Record<string, unknown>): LiveNavigationPayload {
  const provider: NavProvider = raw.provider === 'waze' ? 'waze' : 'gmaps';
  return {
    provider,
    maneuver: validateManeuver(raw.maneuver),
    instructionPrefix: cleanString(raw.instructionPrefix, 60, 'continue on'),
    street: cleanString(raw.street, 90, 'Main Road'),
    distanceMeters: Math.round(clampNum(raw.distanceMeters, 0, 250000, 300)),
    etaMinutes: Math.round(clampNum(raw.etaMinutes, 0, 999, 10)),
    remainingKm: Number(clampNum(raw.remainingKm, 0, 5000, 3.2).toFixed(1)),
    destinationName: cleanString(raw.destinationName, 80, 'Destination'),
    updatedAt: Date.now(),
  };
}

function validateWazeAlert(raw: Record<string, unknown>): LiveWazeAlertPayload {
  const allowed: WazeAlertType[] = ['police', 'hazard', 'traffic', 'camera'];
  const alertType: WazeAlertType = allowed.includes(raw.alertType as WazeAlertType)
    ? (raw.alertType as WazeAlertType)
    : 'hazard';
  return {
    id: cleanString(raw.id, 40, `alert-${Date.now()}`),
    alertType,
    label: cleanString(raw.label, 80, 'Road hazard reported ahead'),
    distanceMeters: Math.round(clampNum(raw.distanceMeters, 0, 25000, 400)),
    updatedAt: Date.now(),
  };
}

function validateMedia(raw: Record<string, unknown>): LiveMediaPayload {
  const allowedSources: MediaSource[] = ['spotify', 'bluetooth', 'youtube_music'];
  const source: MediaSource = allowedSources.includes(raw.source as MediaSource)
    ? (raw.source as MediaSource)
    : 'spotify';
  const durationSec = Math.round(clampNum(raw.durationSec, 1, 7200, 210));
  const positionSec = Math.round(clampNum(raw.positionSec, 0, durationSec, 0));
  return {
    source,
    title: cleanString(raw.title, 100, 'Unknown Track'),
    artist: cleanString(raw.artist, 100, 'Unknown Artist'),
    album: cleanString(raw.album, 100, source === 'spotify' ? 'Spotify' : 'Phone Audio'),
    isPlaying: Boolean(raw.isPlaying),
    positionSec,
    durationSec,
    coverUrl: sanitizeCoverUrl(raw.coverUrl),
    updatedAt: Date.now(),
  };
}

function broadcastToRoom(room: BridgeRoom, payload: unknown, filterRole?: 'headunit' | 'phone') {
  const serialized = JSON.stringify(payload);
  for (const client of room.clients) {
    if (filterRole && client.role !== filterRole) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function syncPresence(room: BridgeRoom) {
  let phoneClient: BridgeClient | null = null;
  for (const c of room.clients) {
    if (c.role === 'phone' && c.ws.readyState === WebSocket.OPEN) {
      phoneClient = c;
      break;
    }
  }
  room.state.phoneConnected = Boolean(phoneClient);
  if (phoneClient) {
    room.state.phoneName = phoneClient.deviceName;
    room.state.transport = phoneClient.transport;
    room.state.lastSeenAt = Date.now();
  }
  broadcastToRoom(room, {
    type: 'bridge:presence',
    phoneConnected: room.state.phoneConnected,
    phoneName: room.state.phoneName,
    transport: room.state.transport,
    lastSeenAt: room.state.lastSeenAt,
  });
}

function pruneExpiredRooms() {
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [code, room] of rooms.entries()) {
    if (room.clients.size === 0 && room.state.lastSeenAt < cutoff) {
      rooms.delete(code);
    }
  }
}

setInterval(pruneExpiredRooms, 15 * 60 * 1000).unref();

function getLocalIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const addresses: string[] = [];
  for (const iface of Object.values(nets)) {
    if (!iface) continue;
    for (const entry of iface) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Create or resume a pairing session for a Car Headunit
  app.post('/api/bridge/session', (req, res) => {
    const requestedCode = typeof req.body?.code === 'string' ? req.body.code.toUpperCase().trim() : '';
    const requestedToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

    if (requestedCode && requestedToken) {
      const existing = rooms.get(requestedCode);
      if (existing && safeTokenEquals(existing.token, requestedToken)) {
        existing.state.lastSeenAt = Date.now();
        res.json({
          code: existing.code,
          token: existing.token,
          localIps: getLocalIpv4Addresses(),
          state: existing.state,
        });
        return;
      }
    }

    if (rooms.size >= MAX_ROOMS) {
      pruneExpiredRooms();
      if (rooms.size >= MAX_ROOMS) {
        const oldestKey = rooms.keys().next().value;
        if (oldestKey) rooms.delete(oldestKey);
      }
    }

    let code = generateRoomCode();
    while (rooms.has(code)) {
      code = generateRoomCode();
    }
    const token = crypto.randomBytes(16).toString('hex');
    const now = Date.now();
    const room: BridgeRoom = {
      code,
      token,
      createdAt: now,
      clients: new Set(),
      state: {
        code,
        phoneConnected: false,
        phoneName: null,
        transport: null,
        lastSeenAt: now,
        gps: null,
        navigation: null,
        wazeAlert: null,
        media: null,
      },
    };
    rooms.set(code, room);

    res.json({
      code,
      token,
      localIps: getLocalIpv4Addresses(),
      state: room.state,
    });
  });

  // HTTP Webhook endpoint for Tasker / MacroDroid / Android NotificationListener over Wi-Fi or Hotspot
  app.post('/api/bridge/:code/push', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Bridge room not found' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!bearer || !safeTokenEquals(room.token, bearer)) {
      res.status(401).json({ error: 'Invalid bridge token' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const eventType = cleanString(body.type, 30);
    const deviceName = cleanString(body.deviceName, 40, 'Android Phone (Webhook)');

    room.state.lastSeenAt = Date.now();
    room.state.phoneName = deviceName;
    room.state.transport = 'webhook';
    room.state.phoneConnected = true;

    if (eventType === 'gps') {
      room.state.gps = validateGps(body);
      broadcastToRoom(room, { type: 'bridge:gps', payload: room.state.gps, deviceName }, 'headunit');
    } else if (eventType === 'navigation') {
      room.state.navigation = validateNavigation(body);
      broadcastToRoom(room, { type: 'bridge:navigation', payload: room.state.navigation, deviceName }, 'headunit');
    } else if (eventType === 'waze_alert') {
      room.state.wazeAlert = body.clear ? null : validateWazeAlert(body);
      broadcastToRoom(room, { type: 'bridge:waze_alert', payload: room.state.wazeAlert, deviceName }, 'headunit');
    } else if (eventType === 'media') {
      room.state.media = validateMedia(body);
      broadcastToRoom(room, { type: 'bridge:media', payload: room.state.media, deviceName }, 'headunit');
    } else {
      res.status(400).json({ error: 'Unsupported payload type. Use gps, navigation, waze_alert, or media.' });
      return;
    }

    broadcastToRoom(
      room,
      {
        type: 'bridge:presence',
        phoneConnected: true,
        phoneName: room.state.phoneName,
        transport: room.state.transport,
        lastSeenAt: room.state.lastSeenAt,
      },
      'headunit',
    );

    res.json({ ok: true, code: room.code, receivedAt: room.state.lastSeenAt });
  });

  // Mount Vite dev middleware or serve static production build
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws/bridge') {
      socket.destroy();
      return;
    }

    const code = (reqUrl.searchParams.get('code') || '').toUpperCase().trim();
    const token = (reqUrl.searchParams.get('token') || '').trim();
    const roleParam = reqUrl.searchParams.get('role');
    const role: 'headunit' | 'phone' = roleParam === 'phone' ? 'phone' : 'headunit';
    const deviceName = cleanString(reqUrl.searchParams.get('device'), 48, role === 'phone' ? 'Mobile Phone' : 'KuroDrive Headunit');
    const transport: 'wifi' | 'hotspot' = reqUrl.searchParams.get('transport') === 'hotspot' ? 'hotspot' : 'wifi';

    const room = rooms.get(code);
    if (!room || !token || !safeTokenEquals(room.token, token)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      const client: BridgeClient = { ws, role, deviceName, transport };
      room.clients.add(client);
      room.state.lastSeenAt = Date.now();

      // Send authoritative initial state to joining client
      ws.send(JSON.stringify({ type: 'bridge:init', state: room.state }));
      syncPresence(room);

      ws.on('message', (rawData) => {
        if (typeof rawData !== 'string' && !(rawData instanceof Buffer)) return;
        const text = rawData.toString('utf8');
        if (text.length > 32768) return;

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(text) as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = typeof msg.type === 'string' ? msg.type : '';
        const payload = (msg.payload && typeof msg.payload === 'object' ? msg.payload : {}) as Record<string, unknown>;
        room.state.lastSeenAt = Date.now();

        if (role === 'phone') {
          if (msgType === 'phone:gps') {
            room.state.gps = validateGps(payload);
            broadcastToRoom(room, { type: 'bridge:gps', payload: room.state.gps, deviceName }, 'headunit');
          } else if (msgType === 'phone:navigation') {
            room.state.navigation = validateNavigation(payload);
            broadcastToRoom(room, { type: 'bridge:navigation', payload: room.state.navigation, deviceName }, 'headunit');
          } else if (msgType === 'phone:waze_alert') {
            room.state.wazeAlert = payload.clear ? null : validateWazeAlert(payload);
            broadcastToRoom(room, { type: 'bridge:waze_alert', payload: room.state.wazeAlert, deviceName }, 'headunit');
          } else if (msgType === 'phone:media') {
            room.state.media = validateMedia(payload);
            broadcastToRoom(room, { type: 'bridge:media', payload: room.state.media, deviceName }, 'headunit');
          } else if (msgType === 'phone:ping') {
            ws.send(JSON.stringify({ type: 'bridge:pong', ts: Date.now() }));
          }
        } else if (role === 'headunit') {
          if (msgType === 'headunit:command') {
            const action = cleanString(payload.action, 32);
            const allowedCommands = ['play', 'pause', 'next', 'prev', 'volume', 'clear_alert'];
            if (allowedCommands.includes(action)) {
              if (action === 'clear_alert') {
                room.state.wazeAlert = null;
              }
              broadcastToRoom(
                room,
                {
                  type: 'headunit:command',
                  payload: {
                    action,
                    value: payload.value !== undefined ? clampNum(payload.value, 0, 100, 50) : undefined,
                  },
                },
                'phone',
              );
            }
          }
        }
      });

      ws.on('close', () => {
        room.clients.delete(client);
        syncPresence(room);
      });

      ws.on('error', () => {
        room.clients.delete(client);
        syncPresence(room);
      });
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`KuroDrive Cockpit + Phone Bridge listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KuroDrive server:', err);
  process.exit(1);
});
