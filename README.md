# Scrobble Wrapped

A Spotify Wrapped-style audiovisual web app built with **Vite + React + TypeScript + Tailwind CSS + Framer Motion**, supporting **Last.fm**, **ListenBrainz**, **Libre.fm**, **custom GNU FM / AudioScrobbler 2.0 servers**, and **local listening history imports**, enriched with 30-second audio previews and high-resolution artwork via the **iTunes Search API** & **MusicBrainz**.

## Supported Services

- **Last.fm**: Official AudioScrobbler 2.0 API (requires a Last.fm API key or `VITE_LASTFM_API_KEY`).
- **ListenBrainz**: Native public REST API (`api.listenbrainz.org`) — **no API key required**, supports precomputed Year in Music stats, Spark charts, and full timestamp-bounded listen history.
- **Libre.fm**: Public AudioScrobbler 2.0 API (`libre.fm/2.0/`) — **no API key required**.
- **Custom GNU FM / AudioScrobbler 2.0 URL**: Connect any self-hosted GNU FM or Last.fm-compatible server with CORS enabled (optional API key).
- **Local File Import**: 100% client-side parsing with zero uploads — drag & drop multiple files at once:
  - Spotify Extended Streaming History (`Streaming_History_Audio_*.json`) with exact listening duration (`ms_played`)
  - Spotify Account Data (`StreamingHistory_music_*.json`)
  - ListenBrainz JSON / JSONL exports
  - Last.fm / Libre.fm CSV exports (with or without headers)

## Features

- **Instant Demo Mode**: Click **Preview Demo** to explore immediately with real 30-second track previews and cover art.
- **Custom Year & Timeframe Picker**: Explore exact calendar years (`2026`, `2025`, `2024`, `2023`) or rolling windows (`Last 12 Months`, `Last 6 Months`, `Last 90 Days`, `All Time`).
- **10 Animated Story Slides**:
  1. Kinetic Cover Intro
  2. Total Minutes, Hours, Days & Discovery Counts
  3. 24-Hour Listening Clock, Time Persona, Longest Streak & Biggest Listening Day
  4. Top Genres / Sonic DNA
  5. Audio Aura & Listening Personality Archetype (with 4 trait meters)
  6. #1 Top Artist Spotlight (with 30s audio preview)
  7. Top 5 Artists Ranked List (click any artist to preview)
  8. #1 Song ("Your Anthem") with Spinning Vinyl & 30s Preview Player
  9. Top 5 Songs & Top 5 Albums Interactive Switcher
  10. Shareable Wrapped Summary Card (4 themes, 9:16 Story & 4:5 Poster formats, HD PNG download + copy text)

## Getting Started

```bash
npm install
npm run dev
```

### Optional Environment Variable (Last.fm)

To pre-configure a Last.fm API key so users don't need to enter one in the UI, copy `.env.example` to `.env` and set:

```env
VITE_LASTFM_API_KEY=your_32_char_api_key
```

You can create a Last.fm API account at https://www.last.fm/api/account/create.

## Production Build

```bash
npm run build
```

Deploy the `dist/` folder to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages).
