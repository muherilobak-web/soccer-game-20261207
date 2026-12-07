// screens.js — Layar dan menu: judul, jeda, spanduk gol, jeda babak,
// dan layar akhir dengan skor final, nama pemenang, dan tombol main lagi.
// Semua digambar di kanvas yang sama dengan gim.

import { TEAMS, formatClock, totalClockRemaining, winnerName } from './rules.js';

const W = 1280, H = 720;

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(8,10,22,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,14,28,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bigText(ctx, text, x, y, size, color, align) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(text, x, y);
}

export function drawTitle(state, ctx) {
  dim(ctx, 0.45);
  panel(ctx, 290, 120, 700, 480);
  bigText(ctx, 'SENJA DERBY', 640, 185, 64, '#ff9a3d');
  bigText(ctx, 'Sepak bola 5 lawan 5 di lapangan kampung saat senja', 640, 245, 22, '#ffd9a0');
  bigText(ctx, 'Senja United  vs  Rimba Rovers', 640, 295, 26, '#ffffff');
  bigText(ctx, 'Dua babak  •  3 menit  •  Gol terbanyak menang', 640, 335, 20, '#bfe8cf');
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffffff';
  const lines = [
    'Gerak:  tombol panah / WASD',
    'Umpan:  X  •  Tembak:  C  •  Lari cepat:  Shift',
    'Ganti pemain:  Spasi  •  Klik mouse: umpan ke titik itu',
    'Klik rekan satu tim: pindah kendali ke pemain itu',
    'Jeda:  P  •  Main lagi:  R',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 390, 390 + i * 32));
  bigText(ctx, 'Klik atau tekan Enter untuk mulai', 640, 565, 24, '#ffe14d');
}

export function drawPause(state, ctx) {
  dim(ctx, 0.55);
  panel(ctx, 440, 250, 400, 200);
  bigText(ctx, 'JEDA', 640, 310, 48, '#ffffff');
  bigText(ctx, 'Tekan P untuk melanjutkan', 640, 375, 22, '#ffd23f');
  bigText(ctx, 'R untuk mengulang dari awal', 640, 410, 20, '#cccccc');
}

export function drawGoalBanner(state, ctx) {
  const team = TEAMS[state.scorer];
  dim(ctx, 0.12);
  bigText(ctx, 'GOL!', 640, 300, 110, '#ffd23f');
  bigText(ctx, team.name + ' mencetak gol', 640, 380, 32, '#ffffff');
  bigText(ctx, state.score.home + '  -  ' + state.score.away, 640, 440, 48, '#ffffff');
}

export function drawHalftime(state, ctx) {
  dim(ctx, 0.45);
  panel(ctx, 390, 260, 500, 200);
  bigText(ctx, 'BABAK PERTAMA SELESAI', 640, 315, 34, '#ffffff');
  bigText(ctx, 'Senja ' + state.score.home + '  -  ' + state.score.away + ' Rimba', 640, 365, 30, '#ffd23f');
  bigText(ctx, 'Pergantian sisi lapangan…', 640, 415, 20, '#cccccc');
}

export function finalButtonRect() {
  return { x: 520, y: 520, w: 240, h: 64 };
}

export function drawFinal(state, ctx) {
  dim(ctx, 0.62);
  panel(ctx, 330, 110, 620, 520);
  bigText(ctx, 'PELUIT AKHIR', 640, 165, 44, '#ffd23f');
  const winner = winnerName(state);
  if (winner) {
    bigText(ctx, winner + ' MENANG!', 640, 235, 40, '#ffffff');
  } else {
    bigText(ctx, 'HASIL SERI!', 640, 235, 40, '#ffffff');
  }
  bigText(ctx, 'Senja United', 500, 310, 26, '#ff9a3d');
  bigText(ctx, 'Rimba Rovers', 780, 310, 26, '#7be382');
  bigText(ctx, state.score.home + '  -  ' + state.score.away, 640, 360, 72, '#ffffff');
  bigText(ctx, 'Waktu penuh  •  ' + formatClock(0), 640, 425, 20, '#cccccc');
  const umpan = state.stats.passes, tembak = state.stats.shots;
  bigText(ctx, 'Umpan: ' + umpan + '   •   Tembakan: ' + tembak + '   •   Penyelamatan: ' + state.stats.saves, 640, 465, 20, '#bfe8cf');
  const b = finalButtonRect();
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill();
  bigText(ctx, 'MAIN LAGI', 640, b.y + b.h / 2, 28, '#ffffff');
  bigText(ctx, 'atau tekan R', 640, b.y + b.h + 28, 18, '#cccccc');
}

export function drawOverlays(state, ctx) {
  if (state.phase === 'title') drawTitle(state, ctx);
  else if (state.phase === 'paused') drawPause(state, ctx);
  else if (state.phase === 'goal') drawGoalBanner(state, ctx);
  else if (state.phase === 'halftime') drawHalftime(state, ctx);
  else if (state.phase === 'fulltime') drawFinal(state, ctx);
}

// Apakah titik layar (koordinat kanvas) berada di tombol main lagi?
export function hitFinalButton(state, sx, sy) {
  if (state.phase !== 'fulltime') return false;
  const b = finalButtonRect();
  return sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h;
}
