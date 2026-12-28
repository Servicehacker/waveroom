const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(PUBLIC_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

const audioStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.mp3';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  }
});

const ALLOWED_AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.webm']);
const uploadAudio = multer({
  storage: audioStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype.startsWith('audio/') || ALLOWED_AUDIO_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only audio files are supported.'));
    }
  }
});

const uploadGif = multer({
  storage: audioStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype === 'image/gif' || file.mimetype === 'image/webp' || ext === '.gif' || ext === '.webp') {
      cb(null, true);
    } else {
      cb(new Error('Only GIF or WebP images are supported.'));
    }
  }
});

const DEFAULT_TRACKS = [
  {
    id: 'builtin-midnight-pulse',
    title: 'Midnight Pulse',
    artist: 'Ammoi-sync Synth',
    type: 'synth',
    preset: 'midnight',
    duration: 180,
    palette: { primary: '#1e120c', secondary: '#e07a3d', tertiary: '#c9a679' },
    lrc: `[00:00.00]♪ Midnight Pulse — Ammoi-sync Synth
[00:08.00]Warm analog chords drifting through the dark
[00:18.00]Two screens, one room, synced beat by beat
[00:30.00]Let the low-end settle in the quiet
[00:44.00]Amber lights humming along the glass
[01:00.00]Every echo locked to the same second
[01:18.00]Hold the pause, breathe, let it float
[01:36.00]Click any line to jump together
[01:55.00]Share a song, drop a GIF, stay a while
[02:18.00]Fade out slow into the late night`
  },
  {
    id: 'builtin-amber-drift',
    title: 'Amber Drift',
    artist: 'Ammoi-sync Synth',
    type: 'synth',
    preset: 'amber',
    duration: 210,
    palette: { primary: '#1d160c', secondary: '#d9a152', tertiary: '#8ea8a1' },
    lrc: `[00:00.00]♪ Amber Drift — Ammoi-sync Synth
[00:10.00]Golden horizon stretching wide
[00:24.00]Soft keys floating on slow waves
[00:42.00]No rush, just rhythm in the room
[01:05.00]Colors shifting with every bar
[01:30.00]Warm static humming in the background
[02:00.00]Drifting gently toward the quiet`
  },
  {
    id: 'builtin-analog-rain',
    title: 'Analog Rain',
    artist: 'Ammoi-sync Synth',
    type: 'synth',
    preset: 'analog',
    duration: 195,
    palette: { primary: '#0d191b', secondary: '#4fb3aa', tertiary: '#d49a6a' },
    lrc: `[00:00.00]♪ Analog Rain — Ammoi-sync Synth
[00:12.00]Raindrops tapping on a midnight window
[00:28.00]Deep teal shadows across the glass
[00:48.00]Tape loops spinning in perfect time
[01:12.00]Stay synced, stay listening together
[01:40.00]Soft echoes fading into morning`
  }
];

const MEMBER_COLORS = ['#e07a3d', '#4fb3aa', '#d9a152', '#c26b7a', '#7c9ed9', '#88b07b'];
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function getOrCreateRoom(roomId) {
  const normalized = (roomId || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || generateRoomCode();
  if (!rooms.has(normalized)) {
    rooms.set(normalized, {
      id: normalized,
      queue: DEFAULT_TRACKS.map((t) => ({ ...t, palette: { ...t.palette } })),
      currentIndex: 0,
      isPlaying: false,
      positionSec: 0,
      updatedAt: Date.now(),
      hostId: null,
      hostOnly: false,
      clients: new Map(),
      messages: [
        {
          id: crypto.randomUUID(),
          system: true,
          msgType: 'text',
          text: `Room ${normalized} is ready. Share the link so others can listen in sync.`,
          ts: Date.now()
        }
      ]
    });
  }
  return rooms.get(normalized);
}

function getCurrentPosition(room, now = Date.now()) {
  const currentTrack = room.queue[room.currentIndex];
  if (!currentTrack) return 0;
  let pos = room.positionSec;
  if (room.isPlaying) {
    pos += (now - room.updatedAt) / 1000;
  }
  if (currentTrack.duration > 0 && pos >= currentTrack.duration) {
    return currentTrack.duration;
  }
  return Math.max(0, pos);
}

function serializeMembers(room) {
  return Array.from(room.clients.entries()).map(([id, info]) => ({
    id,
    name: info.name,
    color: info.color,
    isHost: id === room.hostId,
    joinedAt: info.joinedAt
  }));
}

function serializeRoom(room, now = Date.now()) {
  return {
    id: room.id,
    queue: room.queue,
    currentIndex: room.currentIndex,
    isPlaying: room.isPlaying,
    positionSec: getCurrentPosition(room, now),
    updatedAt: now,
    hostId: room.hostId,
    hostOnly: room.hostOnly,
    members: serializeMembers(room),
    messages: room.messages.slice(-80)
  };
}

function broadcast(room, payload, excludeClientId = null) {
  const raw = JSON.stringify(payload);
  for (const [id, client] of room.clients) {
    if (excludeClientId && id === excludeClientId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

function broadcastState(room) {
  const now = Date.now();
  broadcast(room, {
    type: 'state',
    state: serializeRoom(room, now),
    serverTime: now
  });
}

function isSafeMediaUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// REST Endpoints
app.post('/api/upload', uploadAudio.single('audio'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file uploaded.' });
  const originalName = path.basename(req.file.originalname, path.extname(req.file.originalname));
  const title = (req.body.title || originalName || 'Uploaded Track').slice(0, 80);
  const artist = (req.body.artist || 'Shared File').slice(0, 60);
  return res.json({
    track: {
      id: `upload-${crypto.randomBytes(5).toString('hex')}`,
      title,
      artist,
      type: 'url',
      url: `/uploads/${req.file.filename}`,
      duration: Math.max(0, Number(req.body.duration) || 0),
      palette: { primary: '#1b1411', secondary: '#e07a3d', tertiary: '#a8927c' }
    }
  });
});

app.post('/api/upload-gif', uploadGif.single('gif'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No GIF file uploaded.' });
  return res.json({ gifUrl: `/uploads/${req.file.filename}` });
});

app.get('/api/lyrics', async (req, res) => {
  const q = String(req.query.q || `${req.query.title || ''} ${req.query.artist || ''}`).trim().slice(0, 150);
  if (!q) return res.json({ lrc: '' });
  try {
    const r = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(8000) });
    const list = r.ok ? await r.json() : [];
    const hit = list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics);
    res.json({ lrc: (hit && (hit.syncedLyrics || hit.plainLyrics)) || '' });
  } catch {
    res.json({ lrc: '' });
  }
});

// Song search. Needs a YouTube Data API key in YT_API_KEY.
const searchCache = new Map();
const unescapeHtml = (t) => String(t).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  if (!q) return res.json({ items: [] });
  if (!process.env.YT_API_KEY) return res.status(503).json({ error: 'Search is not set up yet: add YT_API_KEY in Render.' });
  const key = q.toLowerCase();
  if (searchCache.has(key)) return res.json({ items: searchCache.get(key) });
  try {
    const params = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', videoCategoryId: '10', maxResults: '6', q, key: process.env.YT_API_KEY });
    const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return res.status(502).json({ error: r.status === 403 ? 'YouTube refused the search: check the key or daily limit.' : 'Search failed. Try again.' });
    const items = ((await r.json()).items || []).map((x) => ({
      videoId: x.id.videoId,
      title: unescapeHtml(x.snippet.title),
      artist: unescapeHtml(x.snippet.channelTitle).replace(/ - Topic$|VEVO$/i, ''),
      thumb: `/api/art?v=${x.id.videoId}`
    }));
    if (searchCache.size > 200) searchCache.clear();
    searchCache.set(key, items);
    res.json({ items });
  } catch {
    res.status(502).json({ error: 'Search failed. Try again.' });
  }
});

// Songs of a public playlist (first 50)
app.get('/api/playlist', async (req, res) => {
  const list = String(req.query.list || '');
  const key = process.env.YT_API_KEY;
  if (!/^[\w-]{10,64}$/.test(list)) return res.status(400).json({ error: 'That playlist link is not valid.' });
  if (!key) return res.status(503).json({ error: 'Add YT_API_KEY in Render first.' });
  const call = async (path, params) => {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key })}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()).items || [];
  };
  try {
    const entries = await call('playlistItems', { part: 'snippet', maxResults: '50', playlistId: list });
    const ids = entries.map((x) => x.snippet.resourceId.videoId);
    const videos = ids.length ? await call('videos', { part: 'snippet,status', id: ids.join(',') }) : [];
    const items = videos.filter((v) => v.status.embeddable).map((v) => ({
      videoId: v.id,
      title: v.snippet.title,
      artist: v.snippet.channelTitle.replace(/ - Topic$|VEVO$/i, '')
    }));
    res.json({ items });
  } catch (err) {
    res.status(502).json({ error: err.message === '404' ? 'Playlist not found. Make it Public or Unlisted.' : 'Could not load the playlist.' });
  }
});

// Cover art served from our own address so the page can read its colours
app.get('/api/art', async (req, res) => {
  const yt = String(req.query.v || '');
  try {
    let url;
    if (/^[\w-]{11}$/.test(yt)) url = `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`;
    if (!url) return res.sendStatus(404);
    const img = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!img.ok) return res.sendStatus(404);
    res.set('Content-Type', img.headers.get('content-type') || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(Buffer.from(await img.arrayBuffer()));
  } catch {
    res.sendStatus(502);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', rooms: rooms.size, serverTime: Date.now() });
});

app.use((err, _req, res, _next) => {
  if (err) return res.status(400).json({ error: err.message || 'Request error.' });
  return res.status(500).json({ error: 'Internal server error.' });
});

// WebSocket Server
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  let activeRoom = null;
  let clientId = null;

  function canControl() {
    if (!activeRoom) return false;
    if (!activeRoom.hostOnly) return true;
    return clientId === activeRoom.hostId;
  }

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const now = Date.now();

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', clientSent: msg.clientSent, serverTime: now }));
      return;
    }

    if (msg.type === 'join') {
      if (activeRoom && clientId) {
        activeRoom.clients.delete(clientId);
        if (activeRoom.hostId === clientId) {
          activeRoom.hostId = activeRoom.clients.keys().next().value || null;
        }
        broadcastState(activeRoom);
      }

      activeRoom = getOrCreateRoom(msg.roomId);
      clientId = crypto.randomUUID();
      const name = String(msg.name || `Listener ${activeRoom.clients.size + 1}`).trim().slice(0, 28) || 'Listener';
      const color = MEMBER_COLORS[activeRoom.clients.size % MEMBER_COLORS.length];

      if (!activeRoom.hostId) {
        activeRoom.hostId = clientId;
      }

      activeRoom.clients.set(clientId, { ws, name, color, joinedAt: now });
      const joinMsg = {
        id: crypto.randomUUID(),
        system: true,
        msgType: 'text',
        text: `${name} joined the room.`,
        ts: now
      };
      activeRoom.messages.push(joinMsg);

      ws.send(JSON.stringify({
        type: 'welcome',
        clientId,
        roomId: activeRoom.id,
        state: serializeRoom(activeRoom, now),
        serverTime: now
      }));

      broadcast(activeRoom, {
        type: 'members',
        members: serializeMembers(activeRoom),
        hostId: activeRoom.hostId,
        message: joinMsg
      }, clientId);
      return;
    }

    if (!activeRoom || !clientId) return;
    const member = activeRoom.clients.get(clientId);
    const memberName = member ? member.name : 'Listener';
    const memberColor = member ? member.color : '#e07a3d';

    switch (msg.type) {
      case 'play':
        if (!canControl()) return;
        activeRoom.positionSec = typeof msg.positionSec === 'number'
          ? Math.max(0, msg.positionSec)
          : getCurrentPosition(activeRoom, now);
        activeRoom.isPlaying = true;
        activeRoom.updatedAt = now;
        broadcastState(activeRoom);
        break;

      case 'pause':
        if (!canControl()) return;
        activeRoom.positionSec = typeof msg.positionSec === 'number'
          ? Math.max(0, msg.positionSec)
          : getCurrentPosition(activeRoom, now);
        activeRoom.isPlaying = false;
        activeRoom.updatedAt = now;
        broadcastState(activeRoom);
        break;

      case 'seek': {
        if (!canControl()) return;
        const currentTrack = activeRoom.queue[activeRoom.currentIndex];
        const maxDur = currentTrack && currentTrack.duration > 0 ? currentTrack.duration : 86400;
        activeRoom.positionSec = Math.max(0, Math.min(maxDur, Number(msg.positionSec) || 0));
        activeRoom.updatedAt = now;
        broadcastState(activeRoom);
        break;
      }

      case 'select': {
        if (!canControl()) return;
        const idx = Number(msg.index);
        if (Number.isInteger(idx) && idx >= 0 && idx < activeRoom.queue.length) {
          activeRoom.currentIndex = idx;
          activeRoom.positionSec = 0;
          activeRoom.isPlaying = typeof msg.autoPlay === 'boolean' ? msg.autoPlay : activeRoom.isPlaying;
          activeRoom.updatedAt = now;
          broadcastState(activeRoom);
        }
        break;
      }

      case 'next':
        if (!canControl() || activeRoom.queue.length === 0) return;
        activeRoom.currentIndex = (activeRoom.currentIndex + 1) % activeRoom.queue.length;
        activeRoom.positionSec = 0;
        activeRoom.updatedAt = now;
        broadcastState(activeRoom);
        break;

      case 'prev': {
        if (!canControl() || activeRoom.queue.length === 0) return;
        const pos = getCurrentPosition(activeRoom, now);
        if (pos > 3) {
          activeRoom.positionSec = 0;
        } else {
          activeRoom.currentIndex = (activeRoom.currentIndex - 1 + activeRoom.queue.length) % activeRoom.queue.length;
          activeRoom.positionSec = 0;
        }
        activeRoom.updatedAt = now;
        broadcastState(activeRoom);
        break;
      }

      case 'setHostOnly':
        if (clientId !== activeRoom.hostId) return;
        activeRoom.hostOnly = Boolean(msg.hostOnly);
        activeRoom.messages.push({
          id: crypto.randomUUID(),
          system: true,
          msgType: 'text',
          text: activeRoom.hostOnly
            ? `${memberName} enabled Host-only playback controls.`
            : `${memberName} enabled open playback controls.`,
          ts: now
        });
        broadcastState(activeRoom);
        break;

      case 'setLyrics': {
        const track = activeRoom.queue[activeRoom.currentIndex];
        if (!track || typeof msg.lrc !== 'string') return;
        track.lrc = msg.lrc.slice(0, 20000);
        broadcastState(activeRoom);
        break;
      }

      case 'addTrack': {
        const t = msg.track;
        if (!t || !t.title) return;
        const cleanType = ['synth', 'url', 'youtube'].includes(t.type) ? t.type : 'url';
        if (cleanType === 'url' && !isSafeMediaUrl(t.url)) return;
        const cleanTrack = {
          id: t.id || `track-${crypto.randomBytes(5).toString('hex')}`,
          title: String(t.title).slice(0, 80),
          artist: String(t.artist || `Added by ${memberName}`).slice(0, 60),
          type: cleanType,
          preset: t.preset || undefined,
          url: cleanType === 'url' ? String(t.url).trim() : undefined,
          videoId: cleanType === 'youtube' ? String(t.videoId || '').slice(0, 20) : undefined,
          artworkUrl: isSafeMediaUrl(t.artworkUrl) ? String(t.artworkUrl).trim() : undefined,
          liveArtworkUrl: isSafeMediaUrl(t.liveArtworkUrl) ? String(t.liveArtworkUrl).trim() : undefined,
          duration: Math.max(0, Number(t.duration) || 0),
          palette: t.palette || { primary: '#1b1411', secondary: '#e07a3d', tertiary: '#a8927c' },
          lrc: typeof t.lrc === 'string' ? t.lrc.slice(0, 20000) : ''
        };
        activeRoom.queue.push(cleanTrack);
        activeRoom.messages.push({
          id: crypto.randomUUID(),
          system: true,
          msgType: 'text',
          text: `${memberName} added "${cleanTrack.title}" to the queue.`,
          ts: now
        });
        if (msg.playNow && canControl()) {
          activeRoom.currentIndex = activeRoom.queue.length - 1;
          activeRoom.positionSec = 0;
          activeRoom.isPlaying = true;
          activeRoom.updatedAt = now;
        }
        broadcastState(activeRoom);
        break;
      }

      case 'addMany': {
        if (!Array.isArray(msg.tracks)) return;
        msg.tracks.slice(0, Math.max(0, Math.min(50, 200 - activeRoom.queue.length)))
          .filter((t) => t && /^[\w-]{11}$/.test(t.videoId))
          .forEach((t) => activeRoom.queue.push({
            id: `track-${crypto.randomBytes(5).toString('hex')}`,
            title: String(t.title || 'YouTube song').slice(0, 120),
            artist: String(t.artist || 'YouTube').slice(0, 80),
            type: 'youtube',
            videoId: t.videoId,
            duration: 0
          }));
        broadcastState(activeRoom);
        break;
      }

      case 'moveTrack':
      case 'shuffle':
      case 'clearQueue': {
        if (!canControl()) return;
        const queue = activeRoom.queue;
        const current = queue[activeRoom.currentIndex];
        if (!current) return;
        if (msg.type === 'clearQueue') {
          activeRoom.queue = [current];
        } else if (msg.type === 'shuffle') {
          // Only the songs still to come
          for (let i = queue.length - 1; i > activeRoom.currentIndex + 1; i--) {
            const j = activeRoom.currentIndex + 1 + Math.floor(Math.random() * (i - activeRoom.currentIndex));
            [queue[i], queue[j]] = [queue[j], queue[i]];
          }
        } else {
          const from = queue.findIndex((t) => t.id === msg.id);
          if (from < 0 || from === activeRoom.currentIndex) return;
          const [track] = queue.splice(from, 1);
          let to = msg.to === 'next' ? queue.indexOf(current) + 1 : from + (msg.to === 'up' ? -1 : 1);
          to = Math.max(0, Math.min(queue.length, to));
          queue.splice(to, 0, track);
        }
        activeRoom.currentIndex = activeRoom.queue.indexOf(current);
        broadcastState(activeRoom);
        break;
      }

      case 'removeTrack': {
        if (!canControl()) return;
        const idx = Number(msg.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= activeRoom.queue.length) return;
        if (activeRoom.queue.length <= 1) return;
        activeRoom.queue.splice(idx, 1);
        if (idx < activeRoom.currentIndex) {
          activeRoom.currentIndex -= 1;
        } else if (idx === activeRoom.currentIndex) {
          activeRoom.currentIndex = activeRoom.currentIndex % activeRoom.queue.length;
          activeRoom.positionSec = 0;
          activeRoom.updatedAt = now;
        }
        broadcastState(activeRoom);
        break;
      }

      case 'typing':
        broadcast(activeRoom, {
          type: 'typing',
          senderId: clientId,
          senderName: memberName,
          isTyping: Boolean(msg.isTyping)
        }, clientId);
        break;

      case 'chat': {
        const msgType = msg.msgType === 'gif' ? 'gif' : 'text';
        if (msgType === 'gif') {
          if (!isSafeMediaUrl(msg.gifUrl)) return;
          const chatMsg = {
            id: crypto.randomUUID(),
            system: false,
            msgType: 'gif',
            senderId: clientId,
            senderName: memberName,
            senderColor: memberColor,
            gifUrl: msg.gifUrl.trim(),
            text: String(msg.text || '').trim().slice(0, 120),
            ts: now
          };
          activeRoom.messages.push(chatMsg);
          if (activeRoom.messages.length > 100) activeRoom.messages.shift();
          broadcast(activeRoom, { type: 'chat', message: chatMsg });
        } else {
          const text = String(msg.text || '').trim().slice(0, 280);
          if (!text) return;
          const chatMsg = {
            id: crypto.randomUUID(),
            system: false,
            msgType: 'text',
            senderId: clientId,
            senderName: memberName,
            senderColor: memberColor,
            text,
            ts: now
          };
          activeRoom.messages.push(chatMsg);
          if (activeRoom.messages.length > 100) activeRoom.messages.shift();
          broadcast(activeRoom, { type: 'chat', message: chatMsg });
        }
        break;
      }

      case 'reaction': {
        const emoji = String(msg.emoji || '').slice(0, 4);
        if (!emoji) return;
        broadcast(activeRoom, { type: 'reaction', emoji, senderName: memberName });
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', () => {
    if (!activeRoom || !clientId) return;
    const info = activeRoom.clients.get(clientId);
    activeRoom.clients.delete(clientId);
    if (activeRoom.hostId === clientId) {
      activeRoom.hostId = activeRoom.clients.keys().next().value || null;
    }
    if (info) {
      activeRoom.messages.push({
        id: crypto.randomUUID(),
        system: true,
        msgType: 'text',
        text: `${info.name} left the room.`,
        ts: Date.now()
      });
      broadcastState(activeRoom);
    }
    if (activeRoom.clients.size === 0) {
      const rid = activeRoom.id;
      setTimeout(() => {
        const r = rooms.get(rid);
        if (r && r.clients.size === 0) rooms.delete(rid);
      }, 15 * 60 * 1000);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Ammoi-sync listening on http://localhost:${PORT}`);
});
