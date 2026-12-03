# Last.fm Wrapped

A Spotify Wrapped-style audiovisual web app built with **Vite + React + TypeScript + Tailwind CSS + Framer Motion**, powered by the **Last.fm API** and **iTunes Search API** (for 30-second audio previews and high-resolution artwork).

## Features

- **Live Last.fm Data + Instant Demo Mode**: Enter any public Last.fm username and API key, or click **Preview Demo** to explore immediately with real 30-second track previews and cover art.
- **Custom Year & Timeframe Picker**: Explore exact calendar years (`2026`, `2025`, `2024`, `2023`) via full scrobble history aggregation, or Last.fm rolling windows (`Last 12 Months`, `Last 6 Months`, `Last 90 Days`, `All Time`).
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

### Optional Environment Variable

To pre-configure a Last.fm API key so users don't need to enter one in the UI, copy `.env.example` to `.env` and set:

```env
VITE_LASTFM_API_KEY=your_32_char_api_key
```

You can create a free Last.fm API account at https://www.last.fm/api/account/create.

## Production Build

```bash
npm run build
```

Deploy the `dist/` folder to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages).
