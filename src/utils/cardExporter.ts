import type { WrappedData } from '../types/wrapped';

export type CardThemeId = 'acid' | 'aurora' | 'editorial' | 'midnight';
export type CardFormatId = 'story' | 'poster';

export interface CardTheme {
  id: CardThemeId;
  name: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  secondary: string;
  blobA: string;
  blobB: string;
}

export function getCardThemes(data: WrappedData): CardTheme[] {
  const [a1, a2] = data.aura.colors;
  return [
    {
      id: 'acid',
      name: 'Acid Neon',
      bg: '#09090b',
      surface: 'rgba(255,255,255,0.07)',
      text: '#ffffff',
      muted: '#a1a1aa',
      accent: '#ccff00',
      secondary: '#00f5d4',
      blobA: 'rgba(204, 255, 0, 0.25)',
      blobB: 'rgba(0, 245, 212, 0.24)',
    },
    {
      id: 'aurora',
      name: 'My Aura',
      bg: '#10091f',
      surface: 'rgba(255,255,255,0.08)',
      text: '#ffffff',
      muted: '#d4d4d8',
      accent: a1,
      secondary: a2,
      blobA: `${a1}55`,
      blobB: `${a2}55`,
    },
    {
      id: 'editorial',
      name: 'Editorial',
      bg: '#f5efe6',
      surface: 'rgba(17,17,20,0.06)',
      text: '#111114',
      muted: '#52525b',
      accent: '#ff3b5c',
      secondary: '#111114',
      blobA: 'rgba(255, 59, 92, 0.22)',
      blobB: 'rgba(0, 187, 249, 0.20)',
    },
    {
      id: 'midnight',
      name: 'Midnight',
      bg: '#0a122a',
      surface: 'rgba(255,255,255,0.08)',
      text: '#ffffff',
      muted: '#cbd5e1',
      accent: '#ff4d8d',
      secondary: '#ffd60a',
      blobA: 'rgba(255, 77, 141, 0.28)',
      blobB: 'rgba(58, 134, 255, 0.30)',
    },
  ];
}

function loadCorsImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export async function renderWrappedCardBlob(
  data: WrappedData,
  themeId: CardThemeId,
  format: CardFormatId
): Promise<Blob> {
  const theme = getCardThemes(data).find((t) => t.id === themeId) ?? getCardThemes(data)[0];
  const width = 1080;
  const height = format === 'story' ? 1920 : 1350;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Ensure fonts loaded
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // 1. Background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Radial aura glows
  const drawBlob = (cx: number, cy: number, radius: number, color: string) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  };

  drawBlob(width * 0.85, height * 0.14, 580, theme.blobA);
  drawBlob(width * 0.16, height * 0.86, 620, theme.blobB);

  const pad = 76;
  const isStory = format === 'story';

  // 2. Top Header
  ctx.fillStyle = theme.accent;
  ctx.font = '700 28px "Space Mono", monospace';
  ctx.fillText(
    `${data.serviceLabel.toUpperCase()} WRAPPED  •  ${data.timeframe.shortLabel.toUpperCase()}`,
    pad,
    isStory ? 120 : 96
  );

  ctx.fillStyle = theme.text;
  ctx.font = '800 68px "Bricolage Grotesque", sans-serif';
  ctx.fillText(truncateText(ctx, `@${data.user.username}`, width - pad * 2), pad, isStory ? 202 : 168);

  // 3. Hero Artwork + Headline Stat Card
  const heroY = isStory ? 265 : 210;
  const artSize = isStory ? 330 : 250;

  const heroImageUrl = data.topArtists[0]?.imageUrl || data.topTracks[0]?.imageUrl;
  const heroImg = await loadCorsImage(heroImageUrl);

  ctx.save();
  drawRoundedRect(ctx, pad, heroY, artSize, artSize, 36);
  ctx.clip();
  if (heroImg) {
    ctx.drawImage(heroImg, pad, heroY, artSize, artSize);
  } else {
    const g = ctx.createLinearGradient(pad, heroY, pad + artSize, heroY + artSize);
    g.addColorStop(0, theme.accent);
    g.addColorStop(1, theme.secondary);
    ctx.fillStyle = g;
    ctx.fillRect(pad, heroY, artSize, artSize);
    ctx.fillStyle = theme.bg;
    ctx.font = '800 110px "Bricolage Grotesque", sans-serif';
    ctx.fillText('♪', pad + artSize / 2 - 32, heroY + artSize / 2 + 38);
  }
  ctx.restore();

  // Right of Artwork: Key Stats
  const statsX = pad + artSize + 44;
  const statsW = width - statsX - pad;

  ctx.fillStyle = theme.muted;
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText('MINUTES LISTENED', statsX, heroY + 46);

  ctx.fillStyle = theme.accent;
  ctx.font = '800 84px "Bricolage Grotesque", sans-serif';
  ctx.fillText(data.totalMinutes.toLocaleString(), statsX, heroY + 130);

  ctx.fillStyle = theme.muted;
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText('TOP GENRE', statsX, heroY + (isStory ? 205 : 185));

  ctx.fillStyle = theme.text;
  ctx.font = '800 44px "Bricolage Grotesque", sans-serif';
  ctx.fillText(
    truncateText(ctx, data.topGenres[0]?.name ?? 'Eclectic', statsW),
    statsX,
    heroY + (isStory ? 258 : 232)
  );

  if (isStory) {
    ctx.fillStyle = theme.muted;
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${data.totalScrobbles.toLocaleString()} ${data.playUnit} • ${data.timeAnalytics.longestStreak.days}d streak`,
      statsX,
      heroY + 314
    );
  }

  // 4. Two-Column Ranked Lists: Top 5 Artists & Top 5 Songs
  const listsY = heroY + artSize + (isStory ? 85 : 54);
  const colGap = 48;
  const colW = (width - pad * 2 - colGap) / 2;
  const rowH = isStory ? 96 : 78;
  const cardH = (isStory ? 92 : 76) + 5 * rowH;

  const drawListBox = (
    x: number,
    y: number,
    title: string,
    items: Array<{ primary: string; secondary: string }>
  ) => {
    ctx.save();
    drawRoundedRect(ctx, x, y, colW, cardH, 34);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = theme.accent;
    ctx.font = '700 24px "Space Mono", monospace';
    ctx.fillText(title, x + 32, y + 54);

    items.forEach((item, idx) => {
      const ry = y + (isStory ? 116 : 98) + idx * rowH;
      ctx.fillStyle = idx === 0 ? theme.accent : theme.muted;
      ctx.font = '800 32px "Bricolage Grotesque", sans-serif';
      ctx.fillText(`${idx + 1}`, x + 32, ry);

      ctx.fillStyle = theme.text;
      ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, item.primary, colW - 104), x + 76, ry - 2);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 21px "Space Mono", monospace';
      ctx.fillText(truncateText(ctx, item.secondary, colW - 104), x + 76, ry + 28);
    });
  };

  drawListBox(
    pad,
    listsY,
    'TOP ARTISTS',
    data.topArtists.slice(0, 5).map((a) => ({
      primary: a.name,
      secondary: `${a.playcount.toLocaleString()} plays`,
    }))
  );

  drawListBox(
    pad + colW + colGap,
    listsY,
    'TOP SONGS',
    data.topTracks.slice(0, 5).map((t) => ({
      primary: t.name,
      secondary: t.artist,
    }))
  );

  // 5. Personality & Aura Banner
  const bannerY = listsY + cardH + (isStory ? 56 : 40);
  const bannerH = isStory ? 260 : 185;

  ctx.save();
  drawRoundedRect(ctx, pad, bannerY, width - pad * 2, bannerH, 36);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.restore();

  // Aura orb inside banner
  const orbR = isStory ? 66 : 50;
  const orbCx = pad + 42 + orbR;
  const orbCy = bannerY + bannerH / 2;
  const orbGrad = ctx.createRadialGradient(
    orbCx - orbR * 0.3,
    orbCy - orbR * 0.3,
    10,
    orbCx,
    orbCy,
    orbR
  );
  orbGrad.addColorStop(0, data.aura.colors[0]);
  orbGrad.addColorStop(0.55, data.aura.colors[1]);
  orbGrad.addColorStop(1, data.aura.colors[2]);
  ctx.beginPath();
  ctx.arc(orbCx, orbCy, orbR, 0, Math.PI * 2);
  ctx.fillStyle = orbGrad;
  ctx.fill();

  const bTextX = orbCx + orbR + 36;
  const bTextW = width - bTextX - pad - 24;
  ctx.fillStyle = theme.accent;
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText(
    `AUDIO AURA: ${data.aura.title.toUpperCase()}  •  ${data.personality.code}`,
    bTextX,
    bannerY + (isStory ? 84 : 64)
  );

  ctx.fillStyle = theme.text;
  ctx.font = '800 44px "Bricolage Grotesque", sans-serif';
  ctx.fillText(
    truncateText(ctx, data.personality.archetype, bTextW),
    bTextX,
    bannerY + (isStory ? 142 : 114)
  );

  ctx.fillStyle = theme.muted;
  ctx.font = '500 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    truncateText(
      ctx,
      `Peak hour: ${data.timeAnalytics.peakHourLabel} (${data.timeAnalytics.timePersona}) • ${data.uniqueArtists.toLocaleString()} artists`,
      bTextW
    ),
    bTextX,
    bannerY + (isStory ? 196 : 154)
  );

  // 6. Footer Signature
  ctx.fillStyle = theme.muted;
  ctx.font = '700 24px "Space Mono", monospace';
  ctx.fillText(`${data.serviceLabel.toUpperCase()}-WRAPPED`, pad, height - 64);

  const rightLabel = `${data.totalScrobbles.toLocaleString()} ${data.playUnit.toUpperCase()}`;
  const rightW = ctx.measureText(rightLabel).width;
  ctx.fillText(rightLabel, width - pad - rightW, height - 64);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG blob'));
    }, 'image/png');
  });
}

export async function downloadWrappedCard(
  data: WrappedData,
  themeId: CardThemeId,
  format: CardFormatId
): Promise<void> {
  const blob = await renderWrappedCardBlob(data, themeId, format);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeService = data.service.replace(/[^a-z0-9_-]/gi, '');
  const safeUser = data.user.username.replace(/[^a-z0-9_-]/gi, '_') || 'wrapped';
  a.download = `${safeService}-wrapped-${safeUser}-${data.timeframe.shortLabel.toLowerCase()}-${themeId}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
