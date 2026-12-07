// poses.js — Empat adegan pose deterministik untuk tangkapan layar.
// Memakai renderer dan mesin keadaan gim yang sama dengan gim sungguhan:
// tiap pose hanya menata keadaan (posisi, skor, jam), lalu membekukan
// waktu supaya setiap pengambilan menghasilkan gambar yang sama.

import { FIELD, resetKickoff, setControlled, setMessage, spawnConfetti } from './rules.js';
import { releaseBall } from './ball.js';

const CY = FIELD.y + FIELD.h / 2;

function freeze(state, name, time) {
  state.pose = name;
  state.poseFrozen = true;
  state.time = time;
}

function placePlayer(state, team, num, x, y, face) {
  const p = state.players.find((q) => q.team === team && q.num === num);
  if (!p) return null;
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  if (face !== undefined) p.face = face;
  p.stamina = 100;
  return p;
}

export const POSES = ['kickoff', 'buildup', 'shot', 'final'];

export function setupPose(state, name) {
  if (name === 'kickoff') setupKickoff(state);
  else if (name === 'buildup') setupBuildup(state);
  else if (name === 'shot') setupShot(state);
  else if (name === 'final') setupFinal(state);
  else throw new Error('Pose tidak dikenal: ' + name);
  freeze(state, name, poseTime(name));
  return state;
}

function poseTime(name) {
  return { kickoff: 0.4, buildup: 6.2, shot: 11.8, final: 16.0 }[name] || 0;
}

function setupKickoff(state) {
  state.phase = 'play';
  state.half = 1;
  state.clock = state.halfSeconds;
  state.score = { home: 0, away: 0 };
  state.excitement = 0.35;
  state.goalFlash = 0;
  resetKickoff(state, 'home');
  const kicker = state.players.find((p) => p.team === 'home' && p.num === 5);
  setControlled(state, kicker);
  state.camera = { cx: 640, cy: 360, zoom: 1 };
  setMessage(state, 'Kickoff! Senja United memulai laga.', 99);
}

function setupBuildup(state) {
  state.phase = 'play';
  state.half = 1;
  // Total sisa 2:12 — babak pertama, jam babak 42 detik.
  state.clock = 42;
  state.score = { home: 0, away: 0 };
  state.excitement = 0.55;
  state.goalFlash = 0;
  resetKickoff(state, 'home');
  // Pembawa bola di tengah lapangan, menghadap sayap kanan.
  const carrier = placePlayer(state, 'home', 4, 560, 360, -0.5);
  const winger = placePlayer(state, 'home', 2, 830, 235, -0.4);
  placePlayer(state, 'home', 5, 700, 430, -0.3);
  placePlayer(state, 'home', 3, 420, 470, 0);
  placePlayer(state, 'home', 1, 110, CY, 0);
  // Lawan: satu menekan dari belakang, sisanya menutup ruang.
  placePlayer(state, 'away', 5, 600, 395, Math.PI);
  placePlayer(state, 'away', 4, 900, 330, Math.PI);
  placePlayer(state, 'away', 2, 760, 180, Math.PI);
  placePlayer(state, 'away', 3, 980, 470, Math.PI);
  placePlayer(state, 'away', 1, 1170, CY, Math.PI);
  // Bola sedang dioper rendah menuju sayap.
  releaseBall(state);
  state.ball.x = 685; state.ball.y = 298; state.ball.z = 6;
  state.ball.vx = 520; state.ball.vy = -190; state.ball.vz = 0;
  state.ball.lastTouch = 'home';
  if (carrier) { carrier.controlled = true; carrier.stamina = 62; }
  state.camera = { cx: 640, cy: 360, zoom: 1 };
  setMessage(state, 'Serangan dibangun — umpan ke sayap!', 99);
}

function setupShot(state) {
  state.phase = 'play';
  state.half = 2;
  state.clock = 65; // total sisa 1:05
  state.score = { home: 1, away: 0 };
  state.excitement = 0.95;
  state.goalFlash = 0;
  resetKickoff(state, 'home');
  // Penyerang baru saja menembak dari depan kotak penalti.
  const shooter = placePlayer(state, 'home', 5, 905, 405, -0.15);
  placePlayer(state, 'home', 4, 980, 330, 0);
  placePlayer(state, 'home', 2, 820, 230, 0);
  placePlayer(state, 'home', 3, 640, 480, 0);
  placePlayer(state, 'home', 1, 110, CY, 0);
  // Kiper lawan menyelam ke sudut bawah (sudah melayang dari garisnya).
  const gk = placePlayer(state, 'away', 1, 1095, 425, Math.PI);
  if (gk) { gk.diveT = 0.45; gk.diveVx = 300; gk.diveVy = 150; }
  placePlayer(state, 'away', 2, 1010, 250, Math.PI);
  placePlayer(state, 'away', 3, 1080, 480, Math.PI);
  placePlayer(state, 'away', 4, 880, 300, Math.PI);
  placePlayer(state, 'away', 5, 760, 430, Math.PI);
  // Bola melayang ke arah gawang kanan, sedikit terangkat.
  releaseBall(state);
  state.ball.x = 1010; state.ball.y = 372; state.ball.z = 26;
  state.ball.vx = 760; state.ball.vy = -40; state.ball.vz = 40;
  state.ball.lastTouch = 'home';
  if (shooter) shooter.controlled = true;
  state.camera = { cx: 880, cy: 380, zoom: 1.12 };
  setMessage(state, 'Tembakan ke gawang! Kiper menyelam!', 99);
}

function setupFinal(state) {
  state.phase = 'fulltime';
  state.half = 2;
  state.clock = 0;
  state.score = { home: 2, away: 1 };
  state.excitement = 1;
  state.goalFlash = 0;
  state.stats = { passes: 14, shots: 7, tackles: 5, saves: 3 };
  resetKickoff(state, 'home');
  // Para pemain berkumpul di tengah lapangan.
  const spots = [
    ['home', 5, 600, 330], ['home', 4, 660, 350], ['home', 2, 590, 420],
    ['home', 3, 690, 420], ['home', 1, 640, 300],
    ['away', 5, 720, 380], ['away', 4, 560, 380], ['away', 2, 740, 320],
    ['away', 3, 540, 330], ['away', 1, 1160, CY],
  ];
  for (const [team, num, x, y] of spots) placePlayer(state, team, num, x, y, 0);
  state.ball.x = 640; state.ball.y = 380; state.ball.z = 0;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.owner = null; state.ball.loose = true;
  for (const p of state.players) p.controlled = false;
  spawnConfetti(state, 130);
  state.camera = { cx: 640, cy: 360, zoom: 1 };
  setMessage(state, 'Peluit akhir! Senja United menang 2-1.', 99);
}
