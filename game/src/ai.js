// ai.js — Kecerdasan rekan dan lawan: menekan, menutup jalur umpan,
// merebut dengan tekel, membuka ruang tanpa bola, dan kiper yang menyelam.

import { FIELD, GOAL, attackDirection, opponentOf, teamPlayers, controlledPlayer } from './rules.js';
import { moveToward, goalkeeperOf } from './players.js';
import { kickBall } from './ball.js';

const PRESS_SPEED = 205;
const SUPPORT_SPEED = 165;
const GK_SPEED = 220;

function ballThreat(state, teamKey) {
  // Apakah bola berada di wilayah pertahanan tim ini?
  const b = state.ball;
  const dir = attackDirection(teamKey, state.half);
  const ownGoalX = dir === 1 ? FIELD.x : FIELD.x + FIELD.w;
  const distToOwnGoal = Math.abs(b.x - ownGoalX);
  return { nearOwnGoal: distToOwnGoal < 380, distToOwnGoal };
}

export function updateAI(state, dt) {
  const b = state.ball;
  for (const p of state.players) {
    if (p.controlled) continue;
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    if (p.role === 'gk') { updateGoalkeeper(state, p, dt); continue; }
    const myTeamHasBall = b.owner && b.owner.team === p.team;
    const ballLoose = !b.owner;
    if (myTeamHasBall && b.owner === p) {
      // AI jarang menguasai bola (biasanya kendali pindah ke pemain); ia
      // menggiring pelan ke depan sampai kendali diambil alih.
      const dir = attackDirection(p.team, state.half);
      moveToward(p, p.x + dir * 120, p.y, 120, dt);
    } else if (myTeamHasBall) {
      supportRun(state, p, dt);
    } else if (ballLoose) {
      chaseLooseBall(state, p, dt);
    } else {
      defend(state, p, dt);
    }
  }
  tryTackles(state, dt);
}

// Rekan tanpa bola: buka ruang ke sayap atau lari ke kotak saat menyerang.
function supportRun(state, p, dt) {
  const b = state.ball;
  const dir = attackDirection(p.team, state.half);
  const goalX = dir === 1 ? FIELD.x + FIELD.w : FIELD.x;
  const cy = FIELD.y + FIELD.h / 2;
  const attackingThird = dir === 1 ? b.x > FIELD.x + FIELD.w * 0.55 : b.x < FIELD.x + FIELD.w * 0.45;
  let tx, ty;
  if (attackingThird && (p.num === 4 || p.num === 5)) {
    // Penyerang menusuk ke kotak penalti.
    tx = goalX - dir * (70 + (p.num === 4 ? 60 : 130));
    ty = cy + (p.num === 4 ? -80 : 80);
  } else if (p.num === 2 || p.num === 3) {
    // Bek sayap melebar, siap menerima umpan.
    tx = b.x + dir * 90;
    ty = p.num === 2 ? FIELD.y + 70 : FIELD.y + FIELD.h - 70;
  } else {
    tx = p.homeX + dir * 60; ty = p.homeY;
  }
  // Jaga jarak dari pembawa bola agar tidak menumpuk.
  const d = Math.hypot(p.x - b.x, p.y - b.y);
  if (d < 60) { tx = p.x + (p.x - b.x); ty = p.y + (p.y - b.y); }
  // Target selalu di dalam lapangan supaya pemain tidak menempel garis gawang.
  tx = Math.min(Math.max(tx, FIELD.x + 24), FIELD.x + FIELD.w - 24);
  ty = Math.min(Math.max(ty, FIELD.y + 24), FIELD.y + FIELD.h - 24);
  moveToward(p, tx, ty, SUPPORT_SPEED, dt);
}

function chaseLooseBall(state, p, dt) {
  const b = state.ball;
  const mates = teamPlayers(state, p.team).filter((q) => q.role !== 'gk' && !q.controlled);
  // Hanya satu pemain tiap tim yang mengejar bola lepas (yang terdekat).
  let closest = null, bestD = Infinity;
  for (const m of mates) {
    const d = Math.hypot(m.x - b.x, m.y - b.y);
    if (d < bestD) { bestD = d; closest = m; }
  }
  if (closest === p) {
    moveToward(p, b.x + b.vx * 0.15, b.y + b.vy * 0.15, PRESS_SPEED, dt);
  } else {
    holdShape(state, p, dt);
  }
}

function defend(state, p, dt) {
  const b = state.ball;
  const dir = attackDirection(p.team, state.half);
  const ownGoalX = dir === 1 ? FIELD.x : FIELD.x + FIELD.w;
  const cy = FIELD.y + FIELD.h / 2;
  const mates = teamPlayers(state, p.team).filter((q) => q.role !== 'gk' && !q.controlled);
  let closest = null, bestD = Infinity;
  for (const m of mates) {
    const d = Math.hypot(m.x - b.x, m.y - b.y);
    if (d < bestD) { bestD = d; closest = m; }
  }
  if (closest === p) {
    // Menekan pembawa bola, sedikit dari sisi gawang sendiri.
    const px = b.x + (ownGoalX - b.x) * 0.06;
    moveToward(p, px, b.y, PRESS_SPEED, dt);
  } else {
    // Menutup jalur: berdiri di antara bola dan gawang sendiri.
    const t = 0.45;
    const tx = b.x + (ownGoalX - b.x) * t;
    const ty = b.y + (cy - b.y) * t + (p.num === 2 ? -70 : p.num === 3 ? 70 : 0);
    moveToward(p, tx, ty, SUPPORT_SPEED, dt);
  }
}

function holdShape(state, p, dt) {
  const b = state.ball;
  const tx = p.homeX + (b.x - 640) * 0.12;
  const ty = p.homeY + (b.y - 380) * 0.12;
  moveToward(p, tx, ty, SUPPORT_SPEED, dt);
}

// Tekel: bek yang sangat dekat dengan pembawa bola kadang merebutnya.
function tryTackles(state, dt) {
  const b = state.ball;
  if (!b.owner) return;
  const owner = b.owner;
  const foes = teamPlayers(state, opponentOf(owner.team));
  for (const f of foes) {
    if (f.role === 'gk' || f.tackleCooldown > 0) continue;
    const d = Math.hypot(f.x - b.x, f.y - b.y);
    if (d < 30) {
      f.tackleCooldown = 1.1;
      if (state.rng() < 0.5) {
        // Berhasil: bola terlepas ke arah samping.
        const ang = Math.atan2(f.y - owner.y, f.x - owner.x) + Math.PI / 2 * (state.rng() < 0.5 ? 1 : -1);
        kickBall(state, Math.cos(ang) * 240, Math.sin(ang) * 240, 0, f.team, f);
        state.stats.tackles += 1;
      } else {
        // Gagal: penekel tersandung dan melambat.
        f.slowT = 0.6;
      }
      return;
    }
  }
}

// Kiper: menjaga sudut, keluar saat bola mendekat, menyelam ke arah tembakan.
function updateGoalkeeper(state, gk, dt) {
  const b = state.ball;
  const dir = attackDirection(gk.team, state.half);
  const goalX = dir === 1 ? FIELD.x : FIELD.x + FIELD.w;
  const cy = FIELD.y + FIELD.h / 2;
  const m = { top: cy - GOAL.halfHeight, bottom: cy + GOAL.halfHeight };

  if (gk.diveT > 0) {
    gk.diveT -= dt;
    gk.x += gk.diveVx * dt;
    gk.y += gk.diveVy * dt;
    // Penyelamatan: kiper menyentuh bola yang melayang rendah.
    if (!b.owner && b.z < 46) {
      const d = Math.hypot(gk.x - b.x, gk.y - b.y);
      if (d < 30) {
        const away = Math.atan2(b.y - cy, b.x - goalX) + (state.rng() - 0.5);
        kickBall(state, Math.cos(away) * 420, Math.sin(away) * 420, 60, gk.team, gk);
        state.stats.saves += 1;
        gk.diveT = 0;
        return;
      }
    }
    if (gk.diveT <= 0) { gk.diveVx = 0; gk.diveVy = 0; }
    return;
  }

  // Posisi dasar: sedikit keluar dari garis, mengikuti arah bola.
  const ballDist = Math.abs(b.x - goalX);
  const out = ballDist < 320 ? 46 : 26;
  const targetX = goalX + (dir === 1 ? out : -out);
  const targetY = Math.min(Math.max(b.y, m.top - 30), m.bottom + 30);
  moveToward(gk, targetX, targetY, GK_SPEED, dt);

  // Tembakan keras menuju gawang: menyelam.
  const ballSpeed = Math.hypot(b.vx, b.vy);
  if (!b.owner && ballSpeed > 560 && ballDist < 300) {
    const headingToGoal = dir === 1 ? b.vx < 0 : b.vx > 0;
    if (headingToGoal) {
      const t = Math.min(1, ballDist / Math.max(1, ballSpeed));
      const ix = b.x + b.vx * t * 0.5;
      const iy = b.y + b.vy * t * 0.5;
      gk.diveT = 0.5;
      gk.diveVx = (ix - gk.x) * 3.2;
      gk.diveVy = (iy - gk.y) * 3.2;
    }
  }
}

// Keputusan umpan AI untuk tim tamu saat menguasai bola (dan untuk rekan
// tuan rumah yang kebetulan dikendalikan AI sesaat).
export function aiDecideWithBall(state, p, dt) {
  // Dipanggil dari loop utama bila pemilik bola adalah AI.
  const b = state.ball;
  if (!b.owner || b.owner !== p) return;
  p.aiHold = (p.aiHold || 0) + dt;
  if (p.aiHold < 0.9) return;
  p.aiHold = 0;
  const dir = attackDirection(p.team, state.half);
  const goalX = dir === 1 ? FIELD.x + FIELD.w : FIELD.x;
  const distGoal = Math.abs(goalX - b.x);
  const roll = state.rng();
  if (distGoal < 300 && roll < 0.55) {
    // Cukup dekat: tembak.
    const cy = FIELD.y + FIELD.h / 2;
    const aimY = cy + (p.y > cy ? -44 : 44);
    const dx = goalX - b.x, dy = aimY - b.y;
    const d = Math.hypot(dx, dy);
    kickBall(state, (dx / d) * 760, (dy / d) * 760, 150, p.team, p);
    state.stats.shots += 1;
  } else {
    // Umpan ke rekan paling maju.
    const mates = teamPlayers(state, p.team).filter((q) => q !== p);
    let best = null, bestScore = -Infinity;
    for (const m of mates) {
      const adv = dir === 1 ? m.x - p.x : p.x - m.x;
      const score = adv - Math.hypot(m.x - p.x, m.y - p.y) * 0.4;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best) {
      const dx = best.x - b.x, dy = best.y - b.y;
      const d = Math.hypot(dx, dy);
      kickBall(state, (dx / d) * 540, (dy / d) * 540, 0, p.team, p);
      state.stats.passes += 1;
    }
  }
}
