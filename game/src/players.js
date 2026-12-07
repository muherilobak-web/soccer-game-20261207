// players.js — Gerakan dan kendali pemain: berlari, stamina, umpan,
// tembakan, dan pergantian pemain yang dikendalikan.
// Semua keputusan arah datang dari input; fisika gerak ada di sini.

import { FIELD, TEAMS, attackDirection, opponentOf, controlledPlayer, teamPlayers } from './rules.js';
import { kickBall, nearestPlayer } from './ball.js';

const BASE_SPEED = 178;
const SPRINT_SPEED = 268;
const ACCEL = 1400;
const STAMINA_DRAIN = 34;
const STAMINA_REGEN = 20;
const STAMINA_MIN_SPRINT = 18;

// Arah gerak dari tombol yang ditekan. Mengembalikan {x, y} ternormalisasi.
export function inputDirection(input) {
  let x = 0, y = 0;
  if (input.left) x -= 1;
  if (input.right) x += 1;
  if (input.up) y -= 1;
  if (input.down) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

// Gerakkan pemain yang dikendalikan sesuai input.
export function updateControlled(state, input, dt) {
  const p = controlledPlayer(state);
  if (!p || state.phase !== 'play') return;
  const dir = inputDirection(input);
  const wantSprint = input.sprint && p.stamina > STAMINA_MIN_SPRINT && (dir.x !== 0 || dir.y !== 0);
  const sprinting = wantSprint && p.stamina > 0;
  const target = sprinting ? SPRINT_SPEED : BASE_SPEED;
  if (p.slowT > 0) p.slowT -= dt;
  const slowFactor = p.slowT > 0 ? 0.5 : 1;
  p.vx += (dir.x * target * slowFactor - p.vx) * Math.min(1, ACCEL * dt / target);
  p.vy += (dir.y * target * slowFactor - p.vy) * Math.min(1, ACCEL * dt / target);
  if (dir.x !== 0 || dir.y !== 0) p.face = Math.atan2(dir.y, dir.x);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToField(p);
  if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  if (p.stamina <= 0) p.stamina = 0;
}

export function clampToField(p) {
  const r = 14;
  p.x = Math.min(Math.max(p.x, FIELD.x - 26), FIELD.x + FIELD.w + 26);
  p.y = Math.min(Math.max(p.y, FIELD.y - 26), FIELD.y + FIELD.h + 26);
}

// Gerakkan pemain tanpa bola (rekan AI / lawan) menuju target dengan kecepatan tertentu.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = Math.min(speed, d * 4);
  p.vx += ((dx / d) * want - p.vx) * Math.min(1, 10 * dt);
  p.vy += ((dy / d) * want - p.vy) * Math.min(1, 10 * dt);
  if (d > 12) p.face = Math.atan2(dy, dx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToField(p);
}

// Cari rekan yang paling searah dengan arah hadap pemain.
export function bestPassTarget(state, passer, dirX, dirY) {
  const mates = teamPlayers(state, passer.team).filter((p) => p !== passer);
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x, dy = m.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * dirX + dy * dirY) / d;
    const score = align * 2 - d / 900;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

export function doPass(state, passer, dirX, dirY) {
  const b = state.ball;
  if (!b.owner || b.owner !== passer) return false;
  const target = bestPassTarget(state, passer, dirX, dirY);
  if (!target) return false;
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  const dx = leadX - b.x, dy = leadY - b.y;
  const d = Math.hypot(dx, dy);
  const speed = 540;
  kickBall(state, (dx / d) * speed, (dy / d) * speed, 0, passer.team, passer);
  state.stats.passes += 1;
  return true;
}

// Umpan ke titik lapangan yang diklik mouse.
export function doPassToPoint(state, passer, wx, wy) {
  const b = state.ball;
  if (!b.owner || b.owner !== passer) return false;
  const dx = wx - b.x, dy = wy - b.y;
  const d = Math.hypot(dx, dy);
  if (d < 20) return false;
  const speed = 540;
  kickBall(state, (dx / d) * speed, (dy / d) * speed, 0, passer.team, passer);
  state.stats.passes += 1;
  return true;
}

export function doShoot(state, shooter) {
  const b = state.ball;
  if (!b.owner || b.owner !== shooter) return false;
  const dir = attackDirection(shooter.team, state.half);
  const goalX = dir === 1 ? FIELD.x + FIELD.w : FIELD.x;
  const cy = FIELD.y + FIELD.h / 2;
  // Arahkan ke sudut gawang yang jauh dari posisi penembak, sedikit melengkung.
  const aimY = cy + (shooter.y > cy ? -42 : 42) + (shooter.y - cy) * 0.08;
  const dx = goalX - b.x, dy = aimY - b.y;
  const d = Math.hypot(dx, dy);
  const speed = 780;
  const spread = (state.rng() - 0.5) * 26; // sedikit variasi arah
  const ang = Math.atan2(dy, dx) + (spread / d);
  kickBall(state, Math.cos(ang) * speed, Math.sin(ang) * speed, 160, shooter.team, shooter);
  state.stats.shots += 1;
  return true;
}

// Pindah kendali ke rekan terdekat dari bola (atau rekan terdekat lainnya).
export function switchPlayer(state) {
  const b = state.ball;
  const me = controlledPlayer(state);
  const team = me ? me.team : 'home';
  const mates = teamPlayers(state, team).filter((p) => p.role !== 'gk' && p !== me);
  if (mates.length === 0) return;
  let best = null, bestD = Infinity;
  for (const m of mates) {
    const d = Math.hypot(m.x - b.x, m.y - b.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  if (best) {
    for (const p of state.players) p.controlled = false;
    best.controlled = true;
  }
}

// Saat penguasaan berubah, kendali otomatis pindah ke pemain yang tepat:
// pemilik bola bila ia satu tim, atau pemain satu tim terdekat bola bila
// bola direbut lawan.
export function autoSwitchOnPossession(state) {
  const b = state.ball;
  if (!b.owner) return;
  const me = controlledPlayer(state);
  const myTeam = me ? me.team : 'home';
  let want = null;
  if (b.owner.team === myTeam) {
    want = b.owner;
  } else {
    const mine = teamPlayers(state, myTeam).filter((p) => p.role !== 'gk');
    let best = null, bestD = Infinity;
    for (const m of mine) {
      const d = Math.hypot(m.x - b.x, m.y - b.y);
      if (d < bestD) { bestD = d; best = m; }
    }
    want = best;
  }
  if (want && want !== me) {
    for (const p of state.players) p.controlled = false;
    want.controlled = true;
  }
}

export function goalkeeperOf(state, teamKey) {
  return state.players.find((p) => p.team === teamKey && p.role === 'gk');
}

export { nearestPlayer };
