// ball.js — Fisika bola: menggelinding, gesekan rumput, pantulan tiang,
// ketinggian tembakan, serta deteksi gol dan bola keluar lapangan.
// Mengembalikan kejadian agar alur laga ditangani oleh rules/main.

import { FIELD, GOAL, opponentOf } from './rules.js';

const BALL_R = 9;
const FRICTION = 0.85; // peluruhan kecepatan per detik saat menggelinding
const STOP_SPEED = 14;

function goalMouth() {
  const cy = FIELD.y + FIELD.h / 2;
  return { top: cy - GOAL.halfHeight, bottom: cy + GOAL.halfHeight, cy };
}

function posts() {
  const m = goalMouth();
  return [
    { x: FIELD.x, y: m.top }, { x: FIELD.x, y: m.bottom },
    { x: FIELD.x + FIELD.w, y: m.top }, { x: FIELD.x + FIELD.w, y: m.bottom },
  ];
}

// Satu langkah fisika. Mengembalikan null atau { type, ... }.
export function stepBall(state, dt) {
  const b = state.ball;

  if (b.owner) {
    // Bola menempel di depan kaki pemilik, searah hadapnya.
    const o = b.owner;
    b.x = o.x + Math.cos(o.face) * 20;
    b.y = o.y + Math.sin(o.face) * 20;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    b.lastTouch = o.team;
    return null;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0) {
    b.vz -= 520 * dt; // gravitasi untuk bola terangkat
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  const decay = Math.exp(-FRICTION * dt);
  b.vx *= decay; b.vy *= decay;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < STOP_SPEED && b.z === 0) { b.vx = 0; b.vy = 0; }

  // Pantulan tiang gawang.
  for (const post of posts()) {
    const dx = b.x - post.x, dy = b.y - post.y;
    const d = Math.hypot(dx, dy);
    if (d < BALL_R + 7 && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
        b.vx *= 0.72; b.vy *= 0.72;
        b.x = post.x + nx * (BALL_R + 7);
        b.y = post.y + ny * (BALL_R + 7);
        return { type: 'post' };
      }
    }
  }

  const m = goalMouth();

  // Gol: melewati garis gawang di antara kedua tiang, di bawah mistar.
  if (b.x < FIELD.x - 2 && b.y > m.top && b.y < m.bottom && b.z < GOAL.crossbar) {
    return { type: 'goal', team: 'away' }; // gawang kiri = gol tim tamu
  }
  if (b.x > FIELD.x + FIELD.w + 2 && b.y > m.top && b.y < m.bottom && b.z < GOAL.crossbar) {
    return { type: 'goal', team: 'home' };
  }

  // Bola keluar lapangan.
  if (b.x < FIELD.x - 46 || b.x > FIELD.x + FIELD.w + 46 ||
      b.y < FIELD.y - 34 || b.y > FIELD.y + FIELD.h + 34) {
    return { type: 'out', ball: { x: b.x, y: b.y }, lastTouch: b.lastTouch };
  }
  return null;
}

// Tentukan restart dari posisi bola keluar dan siapa yang terakhir menyentuh.
export function classifyOut(state, ev) {
  const { x, y } = ev.ball;
  const last = ev.lastTouch;
  const other = opponentOf(last);
  const m = goalMouth();
  const crossedGoalLine = x < FIELD.x - 20 || x > FIELD.x + FIELD.w + 20;
  if (crossedGoalLine) {
    const inMouth = y > m.top && y < m.bottom;
    if (!inMouth) {
      // Keluar lewat garis gawang di luar mulut gawang.
      const defendingLeft = x < FIELD.x; // gawang kiri
      const defendingTeam = defendingLeft ? 'home' : 'away';
      if (last === defendingTeam) {
        return { kind: 'corner', team: other, x: x < FIELD.x ? FIELD.x + 14 : FIELD.x + FIELD.w - 14, y: y < m.cy ? FIELD.y + 16 : FIELD.y + FIELD.h - 16 };
      }
      return { kind: 'goalkick', team: defendingTeam, x: x < FIELD.x ? FIELD.x + 130 : FIELD.x + FIELD.w - 130, y: m.cy };
    }
  }
  // Lemparan ke dalam lewat garis samping.
  const ty = y < FIELD.y ? FIELD.y + 14 : FIELD.y + FIELD.h - 14;
  return { kind: 'throwin', team: other, x: Math.min(Math.max(x, FIELD.x + 30), FIELD.x + FIELD.w - 30), y: ty };
}

// Tempatkan bola dan pemain terdekat untuk restart, lalu bekukan sebentar.
export function applyRestart(state, restart) {
  const b = state.ball;
  b.owner = null; b.loose = true;
  b.x = restart.x; b.y = restart.y; b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  b.lastTouch = restart.team;
  const taker = nearestPlayer(state, restart.team, restart.x, restart.y, 'out');
  if (taker) {
    if (restart.kind === 'goalkick') {
      const gk = state.players.find((p) => p.team === restart.team && p.role === 'gk');
      if (gk) { gk.x = restart.x - (restart.x < 640 ? -10 : 10); gk.y = restart.y; }
      taker.x = restart.x + (restart.x < 640 ? 26 : -26); taker.y = restart.y + 30;
    } else {
      taker.x = restart.x + (restart.x < 640 ? 24 : -24);
      taker.y = restart.y;
    }
    taker.vx = 0; taker.vy = 0;
  }
  state.restart = { ...restart, t: 0.9 };
}

export function nearestPlayer(state, teamKey, x, y, excludeRole) {
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== teamKey) continue;
    if (excludeRole && p.role === excludeRole) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Bola lepas yang lambat dan dekat bisa direbut pemain mana pun, kecuali
// pemain yang baru saja menendangnya (tenggang 0,4 detik supaya umpan
// tidak langsung kembali ke kaki pengumpan sendiri).
export function tryPickup(state) {
  const b = state.ball;
  if (b.owner) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 620) return; // terlalu cepat untuk dikuasai langsung (tembakan tidak bisa ditangkap)
  for (const p of state.players) {
    if (b.kickBy === p && state.time - b.kickAt < 0.4) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < 24) {
      b.owner = p; p.hasBall = true; b.loose = false;
      state.ball.lastTouch = p.team;
      return;
    }
  }
}

export function releaseBall(state) {
  const b = state.ball;
  if (b.owner) { b.owner.hasBall = false; b.owner = null; b.loose = true; }
}

export function kickBall(state, vx, vy, vz, teamKey, kicker) {
  const b = state.ball;
  releaseBall(state);
  b.vx = vx; b.vy = vy; b.vz = vz || 0;
  b.lastTouch = teamKey;
  b.kickBy = kicker || null;
  b.kickAt = state.time;
}
