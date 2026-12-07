// render.js — Menggambar seluruh dunia gim di kanvas: langit senja,
// tribun dan penonton, lapangan bergaris, gawang, pemain, bola,
// serpihan perayaan, papan skor, dan baris kabar laga.
// Semua gambar dibuat dari kode; tidak ada gambar dari luar.

import { FIELD, GOAL, TEAMS, formatClock, totalClockRemaining } from './rules.js';

const W = 1280, H = 720;
const BOARDS = ['SENJA COLA', 'RIMBA FM', 'DERBY MART', 'KOPI SENJA', 'LAMPU KOTA', 'SENJA COLA', 'RIMBA FM', 'DERBY MART'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function applyCamera(ctx, state) {
  const cam = state.camera;
  const viewW = W / cam.zoom, viewH = H / cam.zoom;
  const cx = Math.min(Math.max(cam.cx, viewW / 2), W - viewW / 2);
  const cy = Math.min(Math.max(cam.cy, viewH / 2), H - viewH / 2);
  const s = W / viewW;
  ctx.setTransform(s, 0, 0, s, W / 2 - cx * s, H / 2 - cy * s);
}

export function draw(state, ctx) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  applyCamera(ctx, state);
  drawSky(state, ctx);
  drawStands(state, ctx);
  drawBoards(ctx);
  drawField(ctx);
  drawGoals(ctx);
  drawPlayers(state, ctx);
  drawBall(state, ctx);
  drawConfetti(state, ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawScoreboard(state, ctx);
  drawTicker(state, ctx);
  if (state.goalFlash > 0) {
    ctx.strokeStyle = `rgba(255,210,63,${0.5 + 0.5 * Math.sin(state.time * 12)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }
}

function drawSky(state, ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 200);
  g.addColorStop(0, '#1b2a5e');
  g.addColorStop(0.55, '#7a3b6e');
  g.addColorStop(0.85, '#e2603a');
  g.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 200);
  // Matahari senja yang rendah.
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(1050, 118, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,180,90,0.35)';
  ctx.beginPath(); ctx.arc(1050, 118, 58, 0, Math.PI * 2); ctx.fill();
  // Tiang lampu sorot di keempat sudut tribun.
  for (const lx of [90, 420, 860, 1190]) {
    ctx.strokeStyle = '#22242e';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(lx, 150); ctx.lineTo(lx, 30); ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath(); ctx.arc(lx, 26, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,180,0.16)';
    ctx.beginPath();
    ctx.moveTo(lx - 8, 30); ctx.lineTo(lx + 8, 30);
    ctx.lineTo(lx + 120, 210); ctx.lineTo(lx - 120, 210);
    ctx.closePath(); ctx.fill();
  }
}

function drawStands(state, ctx) {
  ctx.fillStyle = '#2c2f45';
  ctx.fillRect(40, 62, 1200, 96);
  ctx.fillStyle = '#3a3e5c';
  for (let r = 0; r < 4; r++) ctx.fillRect(40, 62 + r * 24, 1200, 4);
  // Penonton: titik warna-warni yang bergoyang, berdiri saat laga memanas.
  for (const c of state.crowd) {
    const standing = state.excitement > 0.55 && c.stand > 0.45;
    const bob = Math.sin(state.time * c.speed + c.phase) * (standing ? 5 : 1.6);
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y - (standing ? 5 : 0) + bob, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tribun kecil di belakang gawang.
  ctx.fillStyle = '#2c2f45';
  ctx.fillRect(0, 200, 40, 360);
  ctx.fillRect(1240, 200, 40, 360);
}

function drawBoards(ctx) {
  const bw = 150;
  for (let i = 0; i < 8; i++) {
    const x = 40 + i * bw;
    ctx.fillStyle = i % 2 === 0 ? '#f5efe0' : '#1d3a2f';
    ctx.fillRect(x, 158, bw, 12);
    ctx.fillStyle = i % 2 === 0 ? '#1d3a2f' : '#f5efe0';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(BOARDS[i], x + bw / 2, 164);
  }
}

function drawField(ctx) {
  const { x, y, w, h } = FIELD;
  const cy = y + h / 2;
  // Apron rumput gelap di bawah lapangan + papan iklan bawah.
  ctx.fillStyle = '#2c7a38';
  ctx.fillRect(0, y + h, W, H - (y + h));
  ctx.fillStyle = '#256b31';
  ctx.fillRect(0, y + h, W, 6);
  const bw = 160;
  for (let i = 0; i < 8; i++) {
    const bx = i * bw;
    ctx.fillStyle = i % 2 === 0 ? '#f5efe0' : '#1d3a2f';
    ctx.fillRect(bx, y + h + 14, bw, 14);
    ctx.fillStyle = i % 2 === 0 ? '#1d3a2f' : '#f5efe0';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(BOARDS[(i + 3) % BOARDS.length], bx + bw / 2, y + h + 21);
  }
  // Rumput bergaris hasil pemotongan.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#378f45';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Garis tengah dan lingkaran tengah.
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, cy, 80, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x + w / 2, cy, 4, 0, Math.PI * 2); ctx.fill();
  // Kotak penalti, kotak kecil, titik penalti, dan busur di kedua ujung.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 170, cy - 150, 170, 300);
    ctx.strokeRect(side === 0 ? x : x + w - 70, cy - 90, 70, 180);
    ctx.beginPath(); ctx.arc(gx + dir * 118, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + dir * 118, cy, 78, -Math.PI / 3.2 * dir, Math.PI / 3.2 * dir, side === 1); ctx.stroke();
    // Busur sudut.
    ctx.beginPath(); ctx.arc(side === 0 ? x : x + w, y, 14, 0, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(side === 0 ? x : x + w, y + h, 14, -Math.PI / 2, 0); ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = FIELD;
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const out = side === 0 ? -1 : 1;
    // Jaring.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + out * GOAL.depth), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + out * (GOAL.depth * i / 4), cy - GOAL.halfHeight);
      ctx.lineTo(gx + out * (GOAL.depth * i / 4), cy + GOAL.halfHeight);
      ctx.stroke();
    }
    for (let i = 0; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i / 5));
      ctx.lineTo(gx + out * GOAL.depth, cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i / 5));
      ctx.stroke();
    }
    // Tiang dan mistar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(gx, cy - GOAL.halfHeight); ctx.lineTo(gx + out * GOAL.depth, cy - GOAL.halfHeight); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy + GOAL.halfHeight); ctx.lineTo(gx + out * GOAL.depth, cy + GOAL.halfHeight); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy - GOAL.halfHeight - 4); ctx.lineTo(gx, cy + GOAL.halfHeight + 4); ctx.stroke();
  }
}

function drawPlayers(state, ctx) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(state, ctx, p);
}

function drawPlayer(state, ctx, p) {
  const team = TEAMS[p.team];
  const gk = p.role === 'gk';
  const jersey = gk ? (p.team === 'home' ? '#ffd23f' : '#e63946') : team.jersey;
  const shorts = gk ? '#222222' : team.shorts;
  // Bayangan.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cincin kendali.
  if (p.controlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 20, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 34); ctx.lineTo(p.x - 7, p.y - 44); ctx.lineTo(p.x + 7, p.y - 44); ctx.closePath(); ctx.fill();
  }
  // Badan (kostum) dan kepala.
  ctx.fillStyle = jersey;
  ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shorts;
  ctx.fillRect(p.x - 9, p.y + 6, 18, 8);
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(p.x, p.y - 2, 7, 0, Math.PI * 2); ctx.fill();
  // Nomor punggung kecil.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 1);
  // Arah hadap.
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(p.face) * 18, p.y + Math.sin(p.face) * 18); ctx.stroke();
  // Bilah stamina di bawah pemain yang dikendalikan.
  if (p.controlled) {
    const w = 44, ratio = p.stamina / 100;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + 24, w, 6);
    ctx.fillStyle = ratio > 0.4 ? '#7be382' : ratio > 0.18 ? '#ffd23f' : '#ff5a5a';
    ctx.fillRect(p.x - w / 2 + 1, p.y + 25, (w - 2) * ratio, 4);
  }
  // Kiper yang menyelam digambar miring.
  if (gk && p.diveT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.diveVx * 0.22, p.y + p.diveVy * 0.22); ctx.stroke();
  }
}

function drawBall(state, ctx) {
  const b = state.ball;
  const lift = b.z * 0.55;
  // Bayangan tetap di tanah.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  const by = b.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, by, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath(); ctx.arc(b.x - 2, by - 2, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 4, by + 3, 1.8, 0, Math.PI * 2); ctx.fill();
}

function drawConfetti(state, ctx) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawScoreboard(state, ctx) {
  const cx = W / 2;
  const w = 430, h = 56, x = cx - w / 2, y = 8;
  ctx.fillStyle = 'rgba(10,12,24,0.82)';
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.textBaseline = 'middle';
  // Nama dan skor (warna terang supaya terbaca di panel gelap).
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff9a3d';
  ctx.fillText('SENJA', cx - 66, y + 20);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7be382';
  ctx.fillText('RIMBA', cx + 66, y + 20);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(state.score.home + ' - ' + state.score.away, cx, y + 20);
  // Jam dan babak.
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(formatClock(totalClockRemaining(state)) + '  •  BABAK ' + state.half, cx, y + 45);
}

function drawTicker(state, ctx) {
  if (!state.message) return;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(state.message).width + 28;
  ctx.fillStyle = 'rgba(10,12,24,0.72)';
  rr(ctx, W / 2 - tw / 2, 70, tw, 28, 14); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.message, W / 2, 84);
}
