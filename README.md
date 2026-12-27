# Waveroom

A real-time synchronized music listening web app built with Node.js, Express, WebSockets (`ws`), and vanilla HTML/CSS/JS.

## Features
- **Real-time room sync**: NTP-style clock offset (`ping`/`pong`) and drift correction keep playback locked across desktop, tablet, and mobile clients.
- **Audio sources**: Built-in Web Audio ambient synth tracks, shared file uploads (`POST /api/upload`), direct audio URLs, and optional YouTube / Spotify playlist links.
- **Dynamic artwork theming**: Dark ambient radial gradient (`--art-primary`), player controls (`--art-secondary`), and settings/tab accents (`--art-tertiary`) paired with subtle frosted glass panels.
- **Live artwork & equalizer**: Supports looping `<video>` cover art and static artwork behind a `devicePixelRatio`-scaled audio equalizer canvas.
- **Animated synced lyrics**: LRC parser with centered auto-scroll, paused pulse animation, click-to-seek, LRCLIB lookup proxy (`GET /api/lyrics`), and manual `.LRC` paste editor.
- **Rich chatbox**: Text messages with clickable timestamp seek links (e.g., `1:24`), inline emoji picker, GIF sharing (curated GIFs, direct URL, or local `.gif` upload), typing indicators, and floating reactions.
- **Room controls**: Host-only playback mode, sleep timer, fullscreen Vibe Mode, and smart autoplay sync prompt.

## Local Development

```bash
npm install
npm start
```

Open `http://localhost:3000` in two browser tabs (using the same `?room=CODE` URL) to test real-time sync.

## Optional OAuth Configuration

Copy `.env.example` to `.env` and configure your credentials to enable YouTube Data API v3 or Spotify OAuth login:

- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`

## Deployment

Because Waveroom uses persistent WebSockets (`ws`) and disk uploads (`/uploads`), deploy it as a persistent Node.js service (such as **Render**, **Railway**, or **Fly.io**) rather than serverless functions:

- **Build command**: `npm install`
- **Start command**: `npm start`
