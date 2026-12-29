import anyAscii from 'any-ascii';
import romanise from './romanise.js';

// Room connection, playback, search and lyrics
export default function startRoom() {
(() => {
  'use strict';

  const audioEl = document.getElementById('audio-element');
  const appShell = document.getElementById('app-shell');
  const activeRoomCodeEl = document.getElementById('active-room-code');
  const syncDotEl = document.getElementById('sync-dot');
  const syncLabelEl = document.getElementById('sync-label');
  const syncOverlayBtn = document.getElementById('sync-overlay-btn');
  const trackArtistEl = document.getElementById('track-artist');
  const trackTitleEl = document.getElementById('track-title');
  const liveArtworkVideo = document.getElementById('live-artwork-video');
  const staticArtworkImg = document.getElementById('static-artwork-img');
  const seekSlider = document.getElementById('seek-slider');
  const currentTimeEl = document.getElementById('current-time');
  const totalTimeEl = document.getElementById('total-time');
  const playPauseBtn = document.getElementById('play-pause-btn');
  const playIcon = document.getElementById('play-icon');
  const pauseIcon = document.getElementById('pause-icon');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const muteBtn = document.getElementById('mute-btn');
  const volumeSlider = document.getElementById('volume-slider');
  const joinRoomForm = document.getElementById('join-room-form');
  const displayNameInput = document.getElementById('display-name-input');
  const roomCodeInput = document.getElementById('room-code-input');
  const copyLinkBtn = document.getElementById('copy-link-btn');
  const vibeModeBtn = document.getElementById('vibe-mode-btn');
  const settingsBtn = document.getElementById('settings-btn');
  const settingsPopover = document.getElementById('settings-popover');
  const hostOnlyToggle = document.getElementById('host-only-toggle');
  const sleepTimerSelect = document.getElementById('sleep-timer-select');
  const sleepBadge = document.getElementById('sleep-badge');
  const presenceDotsEl = document.getElementById('presence-dots');
  const queueListEl = document.getElementById('queue-list');
  const memberListEl = document.getElementById('member-list');
  const chatListEl = document.getElementById('chat-list');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const typingIndicatorEl = document.getElementById('typing-indicator');
  const emojiBtn = document.getElementById('emoji-btn');
  const emojiPopover = document.getElementById('emoji-popover');
  const gifBtn = document.getElementById('gif-btn');
  const gifPopover = document.getElementById('gif-popover');
  const gifGridEl = document.getElementById('gif-grid');
  const gifUrlForm = document.getElementById('gif-url-form');
  const gifUrlInput = document.getElementById('gif-url-input');
  const gifFileInput = document.getElementById('gif-file-input');
  const lyricsPanelEl = document.getElementById('side-lyrics');
  const lyricsStateBadge = document.getElementById('lyrics-state-badge');
  const lyricsScrollEl = document.getElementById('lyrics-scroll');
  const lyricsLinesEl = document.getElementById('lyrics-lines');
  const editLyricsBtn = document.getElementById('edit-lyrics-btn');
  const lyricsEditor = document.getElementById('lyrics-editor');
  const lyricsTextarea = document.getElementById('lyrics-textarea');
  const cancelLyricsBtn = document.getElementById('cancel-lyrics-btn');
  const queueCountEl = document.getElementById('queue-count');
  const memberCountEl = document.getElementById('member-count');
  const dropzone = document.getElementById('dropzone');
  const dropzoneLabel = document.getElementById('dropzone-label');
  const audioFileInput = document.getElementById('audio-file-input');
  const urlTrackForm = document.getElementById('url-track-form');
  const urlInput = document.getElementById('url-input');
  const urlTitleInput = document.getElementById('url-title-input');
  const playlistForm = document.getElementById('playlist-form');
  const playlistUrlInput = document.getElementById('playlist-url-input');
  const playlistTitleInput = document.getElementById('playlist-title-input');
  const reactionLayer = document.getElementById('reaction-layer');
  const toastEl = document.getElementById('toast');
  const canvas = document.getElementById('visualizer-canvas');
  const ctx = canvas.getContext('2d');

  // State
  let ws = null;
  let clientId = null;
  let roomId = new URLSearchParams(window.location.search).get('room') || '';
  let displayName = localStorage.getItem('waveroom_name') || `Listener ${Math.floor(Math.random() * 900 + 100)}`;
  let roomState = null;
  let clockOffsetMs = 0;
  let isSeeking = false;
  let currentTrackId = null;
  let parsedLyrics = [];
  let activeLyricIdx = -1;
  let toastTimer = null;
  let typingTimeout = null;
  let activeTypers = new Map();
  let sleepEndTime = 0;
  let activePalette = { primary: '#1e120c', secondary: '#e07a3d', tertiary: '#c9a679' };

  // Web Audio
  let audioCtx = null;
  let masterGain = null;
  let analyser = null;
  let mediaSourceNode = null;
  let synthTimer = null;
  let synthStep = 0;

  displayNameInput.value = displayName;
  audioEl.volume = Number(volumeSlider.value);

  const EMOJIS = [
    '😀','😄','😂','🥰','😎','🤩','😴','😭',
    '🔥','✨','🎧','🎵','🎶','🎤','🎸','🥁',
    '❤️','🧡','💛','💚','💙','💜','🤍','💯',
    '👏','🙌','👍','✌️','🤞','🫶','🎉','🌙'
  ];

  const CURATED_GIFS = [
    { alt: 'Vibing cat', url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2x0dzI5MGRvZ2R0Ynh2ZWNjOHZ4bjBxbmZpajR5OTQ1ZzZkNnF6byZlcD12MV9naWZzX3NlYXJjaCZjdD1n/GeimqsH0TLDt4tScGw/giphy.gif' },
    { alt: 'Headphones vibe', url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExYnhrbGNrZGRzZXNqOWs3N2I2azZkMnBqZzFpdGx5bmJ3dWl3Y282ZCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/l4FGpP4lxGGgK5CBW/giphy.gif' },
    { alt: 'Fire dance', url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExaXhyb3V5dm8ydXAzYWQxdGNnNnV5dWl1anR4Z3p6OWx0bHJpbjUxeiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/blSTtZehjAZ8I/giphy.gif' },
    { alt: 'Chill lofi', url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExanB4OWRxdmJyaXhjdXVyOXo3OWs1Y3B2dHN4bm0zOHV0ZnY3eHV5eiZlcD12MV9naWZzX3NlYXJjaCZjdD1n/XbJYBCi69nyVOffLIU/giphy.gif' }
  ];

  const SYNTH_PRESETS = {
    midnight: {
      bpm: 92,
      chords: [[220,261.63,329.63,392],[174.61,220,261.63,329.63],[196,246.94,293.66,392],[164.81,196,246.94,329.63]],
      bass: [110,87.31,98,82.41]
    },
    amber: {
      bpm: 84,
      chords: [[261.63,329.63,392,493.88],[220,261.63,329.63,392],[174.61,220,261.63,349.23],[196,246.94,293.66,349.23]],
      bass: [130.81,110,87.31,98]
    },
    analog: {
      bpm: 98,
      chords: [[196,233.08,293.66,349.23],[174.61,207.65,261.63,311.13],[155.56,196,233.08,293.66],[146.83,174.61,220,261.63]],
      bass: [98,87.31,77.78,73.42]
    }
  };

  function applyPalette(palette) {
    if (!palette) return;
    activePalette = {
      primary: palette.primary || '#1a120e',
      secondary: palette.secondary || '#e07a3d',
      tertiary: palette.tertiary || '#c9a679'
    };
    const root = document.documentElement.style;
    root.setProperty('--art-primary', activePalette.primary);
    root.setProperty('--art-secondary', activePalette.secondary);
    root.setProperty('--art-tertiary', activePalette.tertiary);
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = Number(volumeSlider.value);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);
      try {
        mediaSourceNode = audioCtx.createMediaElementSource(audioEl);
        mediaSourceNode.connect(masterGain);
      } catch {
        // Already attached or CORS restricted
      }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }

  function stopSynth() {
    if (synthTimer) { clearInterval(synthTimer); synthTimer = null; }
  }

  function playSynthChord(presetName) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const preset = SYNTH_PRESETS[presetName] || SYNTH_PRESETS.midnight;
    const now = audioCtx.currentTime;
    const chord = preset.chords[synthStep % preset.chords.length];
    const bassFreq = preset.bass[synthStep % preset.bass.length];
    const beatDur = 60 / preset.bpm;

    chord.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(880 + i * 190, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + beatDur * 3.8);
      osc.connect(filter); filter.connect(gain); gain.connect(masterGain);
      osc.start(now); osc.stop(now + beatDur * 4);
    });

    const bass = audioCtx.createOscillator();
    const bassGain = audioCtx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.exponentialRampToValueAtTime(0.14, now + 0.06);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + beatDur * 2.2);
    bass.connect(bassGain); bassGain.connect(masterGain);
    bass.start(now); bass.stop(now + beatDur * 2.4);

    synthStep += 1;
  }

  function startSynth(presetName, positionSec) {
    stopSynth();
    ensureAudioContext();
    const preset = SYNTH_PRESETS[presetName] || SYNTH_PRESETS.midnight;
    const barMs = (60 / preset.bpm) * 1000 * 2;
    synthStep = Math.floor((positionSec * 1000) / barMs);
    playSynthChord(presetName);
    synthTimer = setInterval(() => {
      if (roomState && roomState.isPlaying) playSynthChord(presetName);
    }, barMs);
  }

  function parseLrc(lrcText) {
    if (!lrcText) return [];
    const lines = lrcText.split(/\r?\n/);
    const result = [];
    const re = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
    for (const line of lines) {
      const m = line.match(re);
      if (m) {
        const min = Number(m[1]);
        const sec = Number(m[2]);
        const ms = m[3] ? Number(m[3].padEnd(3, '0')) : 0;
        const time = min * 60 + sec + ms / 1000;
        if (m[4].trim()) result.push({ time, text: m[4].trim() });
      }
    }
    return result.sort((a, b) => a.time - b.time);
  }

  function renderLyrics(lrcText) {
    parsedLyrics = parseLrc(lrcText);
    activeLyricIdx = -1;
    lyricsLinesEl.innerHTML = '';
    if (parsedLyrics.length === 0 && lrcText) {
      const plain = lyricsLinesEl.appendChild(document.createElement('div'));
      plain.style.whiteSpace = 'pre-wrap';
      plain.textContent = lrcText;
      return;
    }
    if (parsedLyrics.length === 0) {
      lyricsLinesEl.innerHTML = `<p class="helper-note" style="padding:20px 0;">No synced lyrics yet. Watch the live equalizer or click “Paste .LRC” above.</p>`;
      return;
    }
    parsedLyrics.forEach((line, idx) => {
      const el = document.createElement('div');
      el.className = 'lyric-line';
      el.dataset.idx = idx;
      line.text.split(/(?<=\s)/).forEach((word) => {
        el.appendChild(document.createElement('span')).textContent = word;
      });
      const roman = romanise(line.text, anyAscii);
      if (roman !== line.text) el.appendChild(document.createElement('small')).textContent = roman;
      el.addEventListener('click', () => {
        ensureAudioContext();
        send({ type: 'seek', positionSec: line.time });
      });
      lyricsLinesEl.appendChild(el);
    });
  }

  function updateActiveLyric(pos) {
    pos += lyricOffset;
    const isPlaying = Boolean(roomState && roomState.isPlaying);
    lyricsPanelEl.classList.toggle('is-paused', !isPlaying);
    lyricsStateBadge.textContent = isPlaying ? 'Synced' : 'Paused';

    if (parsedLyrics.length === 0) return;
    let idx = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (parsedLyrics[i].time <= pos) idx = i;
      else break;
    }
    if (idx !== activeLyricIdx) {
      activeLyricIdx = idx;
      const children = lyricsLinesEl.querySelectorAll('.lyric-line');
      children.forEach((el, i) => {
        el.classList.toggle('is-active', i === idx);
        el.dataset.d = Math.min(3, Math.abs(i - idx));
      });
      if (idx >= 0 && children[idx] && isPlaying) {
        children[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  // Word highlight. The lyrics only time whole lines, so words are estimated by length.
  function sweep() {
    requestAnimationFrame(sweep);
    if (document.body.dataset.sheet !== 'lyrics') return;
    const line = parsedLyrics[activeLyricIdx];
    const el = lyricsLinesEl.querySelector('.lyric-line.is-active');
    if (!line || !el || !roomState) return;
    const words = el.querySelectorAll('span');
    const next = parsedLyrics[activeLyricIdx + 1];
    const length = Math.max(0.5, Math.min(next ? next.time - line.time : 5, words.length * 0.55 + 1));
    let done = ((getExpectedPosition() + lyricOffset - line.time) / length) * line.text.length;
    words.forEach((w) => {
      const fill = Math.max(0, Math.min(1, done / w.textContent.length));
      w.style.setProperty('--f', fill);
      w.classList.toggle('sung', fill > 0);
      done -= w.textContent.length;
    });
  }
  requestAnimationFrame(sweep);
  document.getElementById('roman-btn').addEventListener('click', (e) => {
    e.currentTarget.setAttribute('aria-pressed', lyricsPanelEl.classList.toggle('no-roman') ? 'false' : 'true');
  });

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
  }

  function getServerNow() { return Date.now() + clockOffsetMs; }

  function getExpectedPosition() {
    if (!roomState) return 0;
    const track = roomState.queue[roomState.currentIndex];
    if (!track) return 0;
    let pos = roomState.positionSec;
    if (roomState.isPlaying) pos += (getServerNow() - roomState.updatedAt) / 1000;
    if (track.duration > 0) pos = Math.min(pos, track.duration);
    return Math.max(0, pos);
  }

  function send(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
  }

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatChatTextWithTimestamps(text) {
    const safe = escapeHtml(text);
    return safe.replace(/\b(\d{1,2}):([0-5]\d)\b/g, (_m, min, sec) => {
      const total = Number(min) * 60 + Number(sec);
      return `<button type="button" class="chat-timestamp-link" data-seek="${total}">${min}:${sec}</button>`;
    });
  }

  let shownLrc = '';
  let lyricOffset = 0;
  const lyricsTried = new Set();
  async function findLyrics(track, force) {
    if (track.lrc || track.type === 'synth' || lyricsTried.has(track.id) || /^(YouTube|Spotify) Link$/.test(track.title)) return;
    lyricsTried.add(track.id);
    // Video titles carry extras that stop lyrics matching
    const title = track.title.replace(/[([{].*?[)\]}]/g, ' ').replace(/\|.*$|official|lyrics?|video|audio/gi, ' ');
    const artist = /\s[-–—]\s/.test(title) || /^(YouTube|Spotify)$|Added by/.test(track.artist) ? '' : track.artist;
    const q = `${title} ${artist}`.replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim();
    try {
      const data = await (await fetch(`/api/lyrics?q=${encodeURIComponent(q)}`)).json();
      const now = roomState.queue[roomState.currentIndex];
      if (data.lrc && now && now.id === track.id && (force || !now.lrc)) send({ type: 'setLyrics', lrc: data.lrc });
    } catch { /* lyrics are optional */ }
  }

  // Song search: tap a result to queue it
  const searchForm = document.getElementById('search-form');
  const searchResults = document.getElementById('search-results');
  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = document.getElementById('search-input').value.trim();
    if (!q) return;
    searchResults.textContent = 'Searching…';
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok || !data.items.length) { searchResults.textContent = data.error || 'No songs found.'; return; }
      searchResults.textContent = '';
      data.items.forEach((item) => {
        const row = searchResults.appendChild(document.createElement('button'));
        row.type = 'button';
        row.className = 'result';
        row.innerHTML = `<img src="${item.thumb}" alt=""><span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.artist)}</small></span><em>Add</em>`;
        row.addEventListener('click', () => {
          send({ type: 'addTrack', playNow: false, track: { title: item.title, artist: item.artist, type: 'youtube', videoId: item.videoId, duration: 0 } });
          row.querySelector('em').textContent = 'Added';
          row.disabled = true;
        });
      });
    } catch {
      searchResults.textContent = 'Search failed. Check your connection.';
    }
  });

  function syncAudioAndArtwork() {
    if (!roomState) return;
    const track = roomState.queue[roomState.currentIndex];
    if (!track) return;

    const expectedPos = getExpectedPosition();
    const isNewTrack = currentTrackId !== track.id;

    if (isNewTrack || shownLrc !== (track.lrc || '')) {
      shownLrc = track.lrc || '';
      renderLyrics(shownLrc);
    }
    findLyrics(track);

    if (isNewTrack) {
      currentTrackId = track.id;
      applyPalette(track.palette);
      stopSynth();

      // Live / static artwork
      if (track.liveArtworkUrl) {
        liveArtworkVideo.src = track.liveArtworkUrl;
        liveArtworkVideo.hidden = false;
        staticArtworkImg.hidden = true;
      } else if (track.artworkUrl) {
        staticArtworkImg.src = track.artworkUrl;
        staticArtworkImg.hidden = false;
        liveArtworkVideo.hidden = true;
        liveArtworkVideo.removeAttribute('src');
      } else {
        liveArtworkVideo.hidden = true;
        staticArtworkImg.hidden = true;
      }

      if (track.type === 'url') {
        audioEl.src = track.url;
        audioEl.load();
      } else {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      }
    }

    // Sync live artwork video playback
    if (!liveArtworkVideo.hidden) {
      if (roomState.isPlaying) liveArtworkVideo.play().catch(() => {});
      else liveArtworkVideo.pause();
    }

    paintBackground(track);
    syncEmbed(track, expectedPos);

    if (track.type === 'url') {
      stopSynth();
      if (roomState.isPlaying) {
        if (Math.abs(audioEl.currentTime - expectedPos) > 0.45 && audioEl.readyState >= 1) {
          audioEl.currentTime = expectedPos;
        }
        if (audioEl.paused) {
          audioEl.play().then(() => { syncOverlayBtn.hidden = true; }).catch(() => {
            syncOverlayBtn.hidden = false;
          });
        }
      } else {
        syncOverlayBtn.hidden = true;
        if (!audioEl.paused) audioEl.pause();
      }
    } else if (track.type === 'synth') {
      syncOverlayBtn.hidden = true;
      if (!audioEl.paused) audioEl.pause();
      if (roomState.isPlaying) {
        if (!synthTimer || isNewTrack) startSynth(track.preset, expectedPos);
        syncOverlayBtn.hidden = !!audioCtx && audioCtx.state === 'running';
      } else {
        stopSynth();
      }
    } else {
      // YouTube metadata entry queued without API keys
      syncOverlayBtn.hidden = true;
      stopSynth();
      if (!audioEl.paused) audioEl.pause();
    }
  }

  function renderUI() {
    if (!roomState) return;
    const track = roomState.queue[roomState.currentIndex];
    activeRoomCodeEl.textContent = roomState.id;
    roomCodeInput.value = roomState.id;
    hostOnlyToggle.checked = Boolean(roomState.hostOnly);
    hostOnlyToggle.disabled = clientId !== roomState.hostId;

    if (track) {
      trackTitleEl.textContent = track.title;
      trackArtistEl.textContent = track.artist;
      const dur = track.duration || (audioEl.duration && isFinite(audioEl.duration) ? audioEl.duration : 0);
      seekSlider.max = dur > 0 ? dur : 180;
      totalTimeEl.textContent = dur > 0 ? formatTime(dur) : '--:--';
    }

    if (track) {
      document.getElementById('np-state').textContent = roomState.isPlaying ? 'Now playing' : 'Paused';
      document.getElementById('now-playing').classList.toggle('is-playing', roomState.isPlaying);
    }
    playIcon.toggleAttribute('hidden', roomState.isPlaying);
    pauseIcon.toggleAttribute('hidden', !roomState.isPlaying);
    playPauseBtn.setAttribute('aria-label', roomState.isPlaying ? 'Pause' : 'Play');

    // Queue
    queueCountEl.textContent = String(roomState.queue.length);
    queueListEl.innerHTML = '';
    roomState.queue.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'queue-item' + (idx === roomState.currentIndex ? ' is-active' : '');
      li.innerHTML = `
        ${item.videoId ? `<img class="queue-art" src="/api/art?v=${item.videoId}" alt="">` : '<span class="queue-art">♪</span>'}
        <div class="queue-item-info">
          <div class="queue-item-title">${escapeHtml(item.title)}</div>
          <div class="queue-item-artist">${escapeHtml(item.artist)}</div>
        </div>
        ${idx === roomState.currentIndex ? '' : '<span class="queue-moves"><button type="button" data-to="next" aria-label="Play next">Next</button><button type="button" data-to="up" aria-label="Move up">↑</button><button type="button" data-to="down" aria-label="Move down">↓</button></span>'}
        ${roomState.queue.length > 1 ? `<button class="queue-remove" type="button" aria-label="Remove">&times;</button>` : ''}
      `;
      li.addEventListener('click', (e) => {
        const move = e.target.closest('[data-to]');
        if (move) {
          send({ type: 'moveTrack', id: item.id, to: move.dataset.to });
          return;
        } else if (e.target.closest('.queue-remove')) {
          send({ type: 'removeTrack', index: idx });
          return;
        }
        ensureAudioContext();
        send({ type: 'select', index: idx, autoPlay: true });
      });
      queueListEl.appendChild(li);
    });

    renderMembers(roomState.members || []);

    chatListEl.innerHTML = '';
    (roomState.messages || []).forEach(appendChatMessage);
  }

  function renderMembers(members) {
    memberCountEl.textContent = String(members.length);
    memberListEl.innerHTML = '';
    presenceDotsEl.innerHTML = '';
    members.forEach((m) => {
      const dot = document.createElement('span');
      dot.className = 'presence-dot';
      dot.style.background = m.color || '#e07a3d';
      dot.title = m.name;
      presenceDotsEl.appendChild(dot);

      const li = document.createElement('li');
      li.className = 'member-item';
      const initial = (m.name || 'L').charAt(0).toUpperCase();
      li.innerHTML = `
        <span class="member-avatar" style="background:${escapeHtml(m.color || '#e07a3d')}">${escapeHtml(initial)}</span>
        <span class="member-name">${escapeHtml(m.name)}</span>
        <span class="member-badge">${m.isHost ? 'host' : (m.id === clientId ? 'you' : '')}</span>
      `;
      memberListEl.appendChild(li);
    });
  }

  function appendChatMessage(msg) {
    const li = document.createElement('li');
    if (msg.system) {
      li.className = 'chat-msg is-system';
      li.textContent = msg.text;
    } else if (msg.msgType === 'gif') {
      li.className = 'chat-msg';
      li.innerHTML = `<span class="chat-sender" style="color:${escapeHtml(msg.senderColor || 'var(--art-tertiary)')}">${escapeHtml(msg.senderName)}</span>${msg.text ? `<span>${escapeHtml(msg.text)}</span>` : ''}<img class="chat-gif" src="${escapeHtml(msg.gifUrl)}" alt="Shared GIF" loading="lazy" />`;
    } else {
      li.className = 'chat-msg';
      li.innerHTML = `<span class="chat-sender" style="color:${escapeHtml(msg.senderColor || 'var(--art-tertiary)')}">${escapeHtml(msg.senderName)}</span><span>${formatChatTextWithTimestamps(msg.text)}</span>`;
    }
    chatListEl.appendChild(li);
    chatListEl.scrollTop = chatListEl.scrollHeight;
  }

  chatListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.chat-timestamp-link');
    if (btn) {
      ensureAudioContext();
      send({ type: 'seek', positionSec: Number(btn.dataset.seek) });
    }
  });

  function spawnReaction(emoji) {
    const el = document.createElement('span');
    el.className = 'floating-reaction';
    el.textContent = emoji;
    el.style.left = `${15 + Math.random() * 70}%`;
    reactionLayer.appendChild(el);
    setTimeout(() => el.remove(), 2000);
  }

  function connectWebSocket(targetRoom) {
    if (ws) { ws.close(); ws = null; }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${window.location.host}`);
    const socket = ws;

    ws.addEventListener('open', () => {
      syncDotEl.classList.add('is-synced');
      syncLabelEl.textContent = 'Synced';
      send({ type: 'join', roomId: targetRoom, name: displayName });
      send({ type: 'ping', clientSent: Date.now() });
    });

    ws.addEventListener('message', (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }

      if (msg.type === 'pong') {
        const now = Date.now();
        const rtt = now - msg.clientSent;
        clockOffsetMs = msg.serverTime + rtt / 2 - now;
        syncLabelEl.textContent = `Synced · ${Math.round(rtt)}ms`;
        return;
      }
      if (msg.type === 'welcome') {
        clientId = msg.clientId;
        roomId = msg.roomId;
        const u = new URL(window.location.href);
        u.searchParams.set('room', roomId);
        window.history.replaceState({}, '', u.toString());
        roomState = msg.state;
        renderUI();
        syncAudioAndArtwork();
        return;
      }
      if (msg.type === 'state') {
        roomState = msg.state;
        renderUI();
        syncAudioAndArtwork();
        return;
      }
      if (msg.type === 'members') {
        if (roomState) { roomState.members = msg.members; roomState.hostId = msg.hostId; }
        renderMembers(msg.members || []);
        if (msg.message) appendChatMessage(msg.message);
        return;
      }
      if (msg.type === 'chat') {
        appendChatMessage(msg.message);
        return;
      }
      if (msg.type === 'typing') {
        if (msg.isTyping) activeTypers.set(msg.senderId, msg.senderName);
        else activeTypers.delete(msg.senderId);
        if (activeTypers.size > 0) {
          typingIndicatorEl.textContent = `${Array.from(activeTypers.values()).join(', ')} typing…`;
          typingIndicatorEl.hidden = false;
        } else {
          typingIndicatorEl.hidden = true;
        }
        return;
      }
      if (msg.type === 'reaction') spawnReaction(msg.emoji);
    });

    ws.addEventListener('close', () => {
      if (ws !== socket) return; // replaced on purpose, so don't reconnect
      syncDotEl.classList.remove('is-synced');
      syncLabelEl.textContent = 'Reconnecting…';
      setTimeout(() => { if (document.visibilityState !== 'hidden') connectWebSocket(roomId); }, 2000);
    });
  }

  // Periodic sync, lyrics update & sleep timer
  setInterval(() => { if (ws && ws.readyState === WebSocket.OPEN) send({ type: 'ping', clientSent: Date.now() }); }, 10000);

  setInterval(() => {
    if (!roomState || isSeeking) return;
    const pos = getExpectedPosition();
    const track = roomState.queue[roomState.currentIndex];
    const dur = track && track.duration > 0 ? track.duration : (audioEl.duration && isFinite(audioEl.duration) ? audioEl.duration : 0);

    seekSlider.value = pos;
    currentTimeEl.textContent = formatTime(pos);
    if (dur > 0) { seekSlider.max = dur; totalTimeEl.textContent = formatTime(dur); }
    updateActiveLyric(pos);

    if (roomState.isPlaying && track && track.type === 'url' && audioEl.readyState >= 1 && Math.abs(audioEl.currentTime - pos) > 0.6) {
      audioEl.currentTime = pos;
    }
    if (roomState.isPlaying && track && track.type === 'synth' && dur > 0 && pos >= dur) {
      send({ type: 'next' });
    }
    if (sleepEndTime > 0) {
      const remaining = Math.ceil((sleepEndTime - Date.now()) / 1000);
      if (remaining <= 0) {
        sleepEndTime = 0;
        sleepTimerSelect.value = '0';
        sleepBadge.hidden = true;
        if (roomState.isPlaying) send({ type: 'pause', positionSec: pos });
        showToast('Sleep timer paused playback');
      } else {
        sleepBadge.hidden = false;
        sleepBadge.textContent = `Sleep ${formatTime(remaining)}`;
      }
    }
  }, 200);

  audioEl.addEventListener('ended', () => { if (roomState && roomState.isPlaying) send({ type: 'next' }); });

  // Populate Emoji & GIF Pickers
  const emojiGrid = document.createElement('div');
  emojiGrid.className = 'emoji-grid';
  EMOJIS.forEach((em) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'emoji-item-btn';
    b.textContent = em;
    b.addEventListener('click', () => {
      const start = chatInput.selectionStart ?? chatInput.value.length;
      const end = chatInput.selectionEnd ?? start;
      chatInput.value = chatInput.value.slice(0, start) + em + chatInput.value.slice(end);
      chatInput.focus();
      chatInput.setSelectionRange(start + em.length, start + em.length);
    });
    emojiGrid.appendChild(b);
  });
  emojiPopover.appendChild(emojiGrid);

  CURATED_GIFS.forEach((g) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gif-pick-btn';
    b.title = g.alt;
    b.innerHTML = `<img src="${g.url}" alt="${escapeHtml(g.alt)}" loading="lazy" />`;
    b.addEventListener('click', () => {
      send({ type: 'chat', msgType: 'gif', gifUrl: g.url });
      gifPopover.hidden = true;
    });
    gifGridEl.appendChild(b);
  });

  // Event Listeners
  playPauseBtn.addEventListener('click', () => {
    ensureAudioContext();
    if (!roomState) return;
    send({ type: roomState.isPlaying ? 'pause' : 'play', positionSec: getExpectedPosition() });
  });
  syncOverlayBtn.addEventListener('click', () => {
    ensureAudioContext();
    audioCtx.resume().then(() => { syncOverlayBtn.hidden = true; }).catch(() => {});
    audioEl.play().catch(() => {});
  });
  prevBtn.addEventListener('click', () => { ensureAudioContext(); send({ type: 'prev' }); });
  nextBtn.addEventListener('click', () => { ensureAudioContext(); send({ type: 'next' }); });
  seekSlider.addEventListener('input', () => { isSeeking = true; currentTimeEl.textContent = formatTime(Number(seekSlider.value)); });
  seekSlider.addEventListener('change', () => { isSeeking = false; send({ type: 'seek', positionSec: Number(seekSlider.value) }); });
  volumeSlider.addEventListener('input', () => {
    const val = Number(volumeSlider.value);
    audioEl.volume = val;
    applyVolume();
    if (masterGain && audioCtx) masterGain.gain.setTargetAtTime(val, audioCtx.currentTime, 0.02);
  });
  muteBtn.addEventListener('click', () => {
    if (Number(volumeSlider.value) > 0) { volumeSlider.dataset.prev = volumeSlider.value; volumeSlider.value = 0; }
    else { volumeSlider.value = volumeSlider.dataset.prev || 0.75; }
    volumeSlider.dispatchEvent(new Event('input'));
  });

  joinRoomForm.addEventListener('submit', (e) => {
    e.preventDefault();
    displayName = displayNameInput.value.trim() || displayName;
    localStorage.setItem('waveroom_name', displayName);
    const newRoom = roomCodeInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (newRoom) { roomId = newRoom; connectWebSocket(roomId); showToast(`Joined room ${roomId}`); }
    else send({ type: 'join', roomId, name: displayName });
  });

  copyLinkBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(window.location.href); showToast('Invite link copied'); }
    catch { showToast(`Room code: ${roomId}`); }
  });

  vibeModeBtn.addEventListener('click', () => {
    const active = appShell.classList.toggle('is-vibe-mode');
    vibeModeBtn.textContent = active ? 'Exit Vibe' : 'Vibe';
  });

  settingsBtn.addEventListener('click', () => {
    const open = settingsPopover.hidden;
    settingsPopover.hidden = !open;
    settingsBtn.setAttribute('aria-expanded', String(open));
  });

  hostOnlyToggle.addEventListener('change', () => {
    send({ type: 'setHostOnly', hostOnly: hostOnlyToggle.checked });
  });

  sleepTimerSelect.addEventListener('change', () => {
    const mins = Number(sleepTimerSelect.value);
    if (mins > 0) { sleepEndTime = Date.now() + mins * 60000; showToast(`Sleep timer set for ${mins}m`); }
    else { sleepEndTime = 0; sleepBadge.hidden = true; }
  });

  // Lyrics Editor
  editLyricsBtn.addEventListener('click', () => {
    const track = roomState && roomState.queue[roomState.currentIndex];
    lyricsTextarea.value = (track && track.lrc) || '';
    lyricsEditor.hidden = false;
  });
  cancelLyricsBtn.addEventListener('click', () => { lyricsEditor.hidden = true; });
  lyricsEditor.addEventListener('submit', (e) => {
    e.preventDefault();
    send({ type: 'setLyrics', lrc: lyricsTextarea.value });
    lyricsEditor.hidden = true;
    showToast('Lyrics updated for room');
  });

  // Chat & Popovers
  emojiBtn.addEventListener('click', () => { emojiPopover.hidden = !emojiPopover.hidden; gifPopover.hidden = true; });
  gifBtn.addEventListener('click', () => { gifPopover.hidden = !gifPopover.hidden; emojiPopover.hidden = true; });
  chatInput.addEventListener('input', () => {
    send({ type: 'typing', isTyping: true });
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => send({ type: 'typing', isTyping: false }), 1500);
  });
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    send({ type: 'chat', msgType: 'text', text });
    chatInput.value = '';
    emojiPopover.hidden = true;
    send({ type: 'typing', isTyping: false });
  });
  gifUrlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const gifUrl = gifUrlInput.value.trim();
    if (!gifUrl) return;
    send({ type: 'chat', msgType: 'gif', gifUrl });
    gifUrlInput.value = '';
    gifPopover.hidden = true;
  });
  gifFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('gif', file);
    try {
      const r = await fetch('/api/upload-gif', { method: 'POST', body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'GIF upload failed');
      send({ type: 'chat', msgType: 'gif', gifUrl: data.gifUrl });
      gifPopover.hidden = true;
    } catch (err) {
      showToast(err.message || 'Could not upload GIF');
    } finally {
      gifFileInput.value = '';
    }
  });

  document.querySelectorAll('.react-btn').forEach((btn) => {
    btn.addEventListener('click', () => send({ type: 'reaction', emoji: btn.dataset.emoji }));
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.getElementById('panel-upload').hidden = target !== 'upload';
      urlTrackForm.hidden = target !== 'url';
      playlistForm.hidden = target !== 'playlist';
    });
  });
  document.querySelectorAll('.side-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.side;
      document.querySelectorAll('.side-tab').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.getElementById('side-lyrics').hidden = target !== 'lyrics';
      document.getElementById('side-queue').hidden = target !== 'queue';
      document.getElementById('side-listeners').hidden = target !== 'listeners';
      document.getElementById('side-chat').hidden = target !== 'chat';
    });
  });

  // Uploads & Links
  async function handleFileUpload(file) {
    if (!file) return;
    dropzoneLabel.textContent = `Uploading "${file.name}"…`;
    const fd = new FormData();
    fd.append('audio', file);
    fd.append('title', file.name.replace(/\.[^.]+$/, ''));
    try {
      const r = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Upload failed');
      ensureAudioContext();
      send({ type: 'addTrack', track: data.track, playNow: true });
      showToast(`Shared "${data.track.title}"`);
    } catch (err) {
      showToast(err.message || 'Upload failed');
    } finally {
      dropzoneLabel.textContent = 'Drop an MP3, WAV, or OGG file here — or click to browse';
      audioFileInput.value = '';
    }
  }
  audioFileInput.addEventListener('change', (e) => handleFileUpload(e.target.files[0]));
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('is-dragover'); handleFileUpload(e.dataTransfer.files[0]); });

  urlTrackForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = urlInput.value.trim();
    if (!url) return;
    let title = urlTitleInput.value.trim();
    if (!title) {
      try { title = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'Audio Stream').replace(/\.[^.]+$/, ''); }
      catch { title = 'Audio Stream'; }
    }
    ensureAudioContext();
    send({ type: 'addTrack', playNow: true, track: { title, artist: 'Stream URL', type: 'url', url, duration: 0 } });
    urlInput.value = ''; urlTitleInput.value = '';
    showToast(`Added "${title}"`);
  });

  // YouTube is kept in sync; 
  const embedHost = document.getElementById('embed-host');
  let embedKey = '', yt = null, ytReady = false, want = null;

  let artKey = '';
  function setColours(list) {
    list.forEach((c, i) => document.documentElement.style.setProperty(`--bg${i + 1}`, c));
  }

  function paintBackground(track) {
    const src = track.videoId ? `/api/art?v=${track.videoId}`
      : track.artworkUrl || '';
    const key = track.id + src;
    if (key === artKey) return;
    artKey = key;
    const p = track.palette || {};
    setColours([p.secondary || '#ff4d9d', p.tertiary || '#22d3ee', `color-mix(in srgb, ${p.secondary || '#8b5cf6'} 50%, #5b4dff)`]);
    if (!src) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (artKey !== key) return;
      try { const found = coverColours(img); if (found) setColours(found); } catch { /* keep the track palette */ }
    };
    img.src = src;
  }

  // Three common, colourful and clearly different colours from the cover
  function coverColours(img) {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data, bins = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max < 45 || min > 225) continue;
      const k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5);
      const bin = bins.get(k) || { r: 0, g: 0, b: 0, n: 0, w: 0 };
      bin.r += r; bin.g += g; bin.b += b; bin.n++; bin.w += 0.2 + (max - min) / max;
      bins.set(k, bin);
    }
    const picks = [];
    for (const bin of [...bins.values()].sort((a, b) => b.w - a.w)) {
      const rgb = [bin.r, bin.g, bin.b].map((v) => v / bin.n);
      if (picks.every((q) => Math.hypot(q[0] - rgb[0], q[1] - rgb[1], q[2] - rgb[2]) > 70)) picks.push(rgb);
      if (picks.length === 3) break;
    }
    if (!picks.length) return null;
    while (picks.length < 3) picks.push(picks[0].map((v) => v * 0.6));
    // Lift dark covers so the colours still show
    return picks.map((q) => {
      const lift = Math.max(1, 170 / Math.max(...q));
      return `rgb(${q.map((v) => Math.round(v * lift)).join(',')})`;
    });
  }

  function syncEmbed(track, pos) {
    const key = track.videoId || '';
    want = { pos, at: Date.now(), playing: roomState.isPlaying };
    if (key !== embedKey) {
      if (yt) { yt.destroy(); yt = null; }
      ytReady = false;
      embedKey = key;
      embedHost.innerHTML = '';
      embedHost.parentElement.classList.toggle('has-embed', !!key);
      if (track.videoId) loadYouTube(track.videoId, key);
    }
    applyYouTube();
  }

  function loadYouTube(videoId, key) {
    const make = () => {
      if (embedKey !== key || yt) return;
      const el = embedHost.appendChild(document.createElement('div'));
      yt = new YT.Player(el, {
        videoId,
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => { ytReady = true; applyVolume(); applyYouTube(); },
          onStateChange: (e) => { if (e.data === 0 && roomState.isPlaying) send({ type: 'next' }); },
          onError: () => showToast('This video can’t be played here')
        }
      });
    };
    if (window.YT && window.YT.Player) return make();
    window.onYouTubeIframeAPIReady = make;
    if (!document.getElementById('yt-api')) {
      const tag = document.createElement('script');
      tag.id = 'yt-api';
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  }

  function applyVolume() {
    if (!ytReady) return;
    const v = Math.round(Number(volumeSlider.value) * 100);
    yt.setVolume(v);
    if (v > 0) yt.unMute(); else yt.mute();
  }

  function applyYouTube() {
    if (!ytReady || !want) return;
    const target = want.pos + (want.playing ? (Date.now() - want.at) / 1000 : 0);
    if (Math.abs(yt.getCurrentTime() - target) > 1.5) yt.seekTo(target, true);
    if (want.playing) { if (yt.getPlayerState() !== 1) yt.playVideo(); }
    else if (yt.getPlayerState() === 1) yt.pauseVideo();
  }

  document.getElementById('shuffle-btn').addEventListener('click', () => send({ type: 'shuffle' }));
  document.getElementById('clear-btn').addEventListener('click', () => send({ type: 'clearQueue' }));
  // Runs before the single-song handler; "RD" mixes are not real playlists
  playlistForm.addEventListener('submit', async (e) => {
    const list = (playlistUrlInput.value.match(/[?&]list=([\w-]+)/) || [])[1];
    if (!list || list.startsWith('RD') || !/youtu/.test(playlistUrlInput.value)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    showToast('Loading playlist…');
    try {
      const res = await fetch(`/api/playlist?list=${list}`);
      const data = await res.json();
      if (!res.ok || !data.items.length) return showToast(data.error || 'No playable songs found');
      send({ type: 'addMany', tracks: data.items });
      playlistUrlInput.value = '';
      showToast(`Added ${data.items.length} songs`);
    } catch {
      showToast('Could not load the playlist');
    }
  });

  playlistForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = playlistUrlInput.value.trim();
    if (!raw) return;
    const isYoutube = raw.includes('youtube.com') || raw.includes('youtu.be');
    if (!isYoutube) {
      showToast('Paste a YouTube link');
      return;
    }
    const videoId = (raw.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1];
    if (!videoId) {
      showToast('Use a link to a single song or video');
      return;
    }
    const label = playlistTitleInput.value.trim() || 'YouTube Link';
    send({
      type: 'addTrack',
      playNow: true,
      track: {
        videoId,
        title: label,
        artist: 'YouTube',
        type: 'youtube',
        palette: { primary: '#1f0d0d', secondary: '#e04f4f', tertiary: '#d9a152' },
        duration: 0
      }
    });
    playlistUrlInput.value = '';
    playlistTitleInput.value = '';
    showToast(`Added ${label}`);
  });

  // Dynamic Artwork-Tinted Equalizer Loop
  function drawVisualizer() {
    requestAnimationFrame(drawVisualizer);
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
    }
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const isPlaying = Boolean(roomState && roomState.isPlaying);
    const barCount = Math.max(24, Math.min(52, Math.floor(rect.width / 14)));
    const gap = Math.max(2, Math.floor(w * 0.006));
    const barWidth = (w - gap * (barCount - 1)) / barCount;

    let data = null;
    if (analyser && isPlaying) {
      data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
    }

    const grad = ctx.createLinearGradient(0, h, 0, h * 0.15);
    grad.addColorStop(0, activePalette.secondary);
    grad.addColorStop(1, activePalette.tertiary);

    const t = Date.now() / 560;
    for (let i = 0; i < barCount; i++) {
      let amp = 0.05;
      if (data) amp = Math.max(0.06, data[i % data.length] / 255);
      else if (isPlaying) amp = 0.16 + 0.2 * Math.abs(Math.sin(t + i * 0.26));
      else amp = 0.04 + 0.025 * Math.sin(t * 0.6 + i * 0.35);

      const barHeight = amp * h * 0.72;
      const x = i * (barWidth + gap);
      const y = h - barHeight;
      ctx.globalAlpha = isPlaying ? (0.38 + amp * 0.56) : 0.14;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Player layout: bottom buttons open the side panel as a sheet
  // Song menu, lyric offset and full screen lyrics
  const menu = document.getElementById('more-menu');
  document.getElementById('more-btn').addEventListener('click', () => { menu.hidden = false; });
  document.getElementById('menu-close').addEventListener('click', () => { menu.hidden = true; });
  document.querySelectorAll('[data-offset]').forEach((b) => b.addEventListener('click', () => {
    lyricOffset = Math.round((lyricOffset + Number(b.dataset.offset)) * 10) / 10;
    document.getElementById('offset-val').textContent = `${lyricOffset * 1000} ms`;
  }));
  document.getElementById('copy-line').addEventListener('click', () => {
    const line = parsedLyrics[activeLyricIdx];
    if (line) navigator.clipboard.writeText(line.text).then(() => showToast('Line copied'), () => showToast('Could not copy'));
  });
  document.getElementById('refetch-btn').addEventListener('click', () => {
    const track = roomState?.queue[roomState.currentIndex];
    if (!track) return;
    lyricsTried.delete(track.id);
    findLyrics({ ...track, lrc: '' }, true);
    menu.hidden = true;
  });
  document.getElementById('full-btn').addEventListener('click', () => {
    if (document.body.dataset.sheet !== 'lyrics') { openSheet('lyrics'); return; }
    document.body.classList.toggle('lyrics-full');
  });
  // YouTube tells us the length once the video loads
  setInterval(() => {
    const track = roomState?.queue[roomState.currentIndex];
    if (track?.videoId && ytReady) {
      const length = yt.getDuration();
      if (length) { track.duration = length; document.getElementById('total-time').textContent = formatTime(length); }
    }
  }, 1000);

  // Artwork is the cover; the YouTube player stays visible underneath
  const cover = document.getElementById('cover-art');
  cover.addEventListener('load', () => {
    if (cover.naturalWidth <= 120) cover.src = cover.src.replace('maxresdefault', 'mqdefault');
  });
  setInterval(() => {
    const id = roomState?.queue[roomState.currentIndex]?.videoId;
    cover.hidden = !id;
    if (id && cover.dataset.id !== id) {
      cover.dataset.id = id;
      cover.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    }
  }, 300);

  // Top bar: back, Audio/Video and room controls
  document.getElementById('collapse-btn').addEventListener('click', () => { openSheet(''); document.body.classList.remove('show-room'); window.scrollTo(0, 0); });
  document.getElementById('room-btn').addEventListener('click', () => document.body.classList.toggle('show-room'));
  ['audio', 'video'].forEach((mode) => document.getElementById(`mode-${mode}`).addEventListener('click', () => {
    document.body.classList.toggle('video-mode', mode === 'video');
    document.getElementById('mode-audio').setAttribute('aria-pressed', mode === 'audio');
    document.getElementById('mode-video').setAttribute('aria-pressed', mode === 'video');
  }));
  document.getElementById('shuffle-main').addEventListener('click', () => { send({ type: 'shuffle' }); showToast('Shuffled upcoming songs'); });
  document.querySelector('.lyr-head').addEventListener('click', () => openSheet(''));
  setInterval(() => {
    if (!roomState) return;
    const known = roomState.queue.reduce((sum, t) => sum + (t.duration || 0), 0);
    const every = roomState.queue.every((t) => t.duration);
    document.getElementById('queue-summary').textContent = `${roomState.queue.length} tracks${every ? ` · ${formatTime(known)}` : ''}`;
  }, 1000);

  const openSheet = (name) => {
    if (name !== 'lyrics') document.body.classList.remove('lyrics-full');
    document.body.dataset.sheet = name;
    if (name) document.querySelector(`.side-tab[data-side="${name}"]`).click();
  };
  document.querySelectorAll('[data-sheet]').forEach((b) => b.addEventListener('click', () => openSheet(document.body.dataset.sheet === b.dataset.sheet ? '' : b.dataset.sheet)));
  document.getElementById('find-top').addEventListener('click', () => { openSheet(''); document.getElementById('search-input').focus(); });
  document.getElementById('sheet-close').addEventListener('click', () => openSheet(''));
  document.getElementById('sleep-btn').addEventListener('click', () => {
    sleepTimerSelect.selectedIndex = (sleepTimerSelect.selectedIndex + 1) % sleepTimerSelect.options.length;
    sleepTimerSelect.dispatchEvent(new Event('change'));
    showToast(`Sleep timer: ${sleepTimerSelect.selectedOptions[0].textContent}`);
  });
  setInterval(() => {
    const track = roomState?.queue[roomState.currentIndex];
    if (!track) return;
    document.getElementById('lyr-title').textContent = track.title;
    document.getElementById('lyr-artist').textContent = track.artist;
    const art = document.getElementById('lyr-art');
    const src = track.videoId ? `/api/art?v=${track.videoId}` : track.artworkUrl || '';
    art.hidden = !src;
    if (src && art.getAttribute('src') !== src) art.src = src;
  }, 400);
  const peek = document.getElementById('lyric-peek');
  setInterval(() => {
    peek.firstChild.textContent = parsedLyrics[activeLyricIdx]?.text || '';
    peek.lastChild.textContent = parsedLyrics[activeLyricIdx + 1]?.text || '';
  }, 250);

  connectWebSocket(roomId);
})();


(() => {
  // Jelly sliders: keep the coloured fill in step with the value
  const sliders = document.querySelectorAll('input[type=range]');
  const fill = () => sliders.forEach((s) => s.style.setProperty('--p', ((s.value - (+s.min || 0)) / ((+s.max || 100) - (+s.min || 0))) * 100 + '%'));
  setInterval(fill, 250);
  document.addEventListener('input', fill);
  fill();

})();

}
