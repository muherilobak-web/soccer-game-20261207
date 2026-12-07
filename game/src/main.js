// main.js — Titik masuk gim: menyatukan aturan, fisika, kendali, AI,
// gambar, dan suara; menjalankan putaran gim dan menangani input
// keyboard dan mouse. Satu-satunya berkas yang dimuat index.html.

import { createState, startMatch, restartMatch, resetKickoff, registerGoal, setMessage, tickMatchClock, tickHalftime, tickGoalCelebration, updateConfetti, controlledPlayer, setControlled, TEAMS, FIELD } from './rules.js';
import { stepBall, tryPickup, classifyOut, applyRestart, nearestPlayer } from './ball.js';
import { updateControlled, doPass, doPassToPoint, doShoot, switchPlayer, autoSwitchOnPossession, inputDirection } from './players.js';
import { updateAI, aiDecideWithBall } from './ai.js';
import { draw } from './render.js';
import { createAudio } from './audio.js';
import { drawOverlays, hitFinalButton } from './screens.js';
import { setupPose } from './poses.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const durationParam = parseFloat(params.get('duration') || '');
const shotParam = params.get('shot');
const seedParam = parseInt(params.get('seed') || '', 10);

const state = createState({
  duration: Number.isFinite(durationParam) && durationParam > 0 ? durationParam : undefined,
  seed: Number.isFinite(seedParam) ? seedParam : undefined,
});
const audio = createAudio();

const input = { up: false, down: false, left: false, right: false, sprint: false };

if (shotParam) {
  setupPose(state, shotParam);
} else {
  const first = state.players.find((p) => p.team === 'home' && p.num === 5);
  setControlled(state, first);
}

// ---------- Kamera ----------
function updateCamera(dt) {
  const b = state.ball;
  const inBox = (Math.abs(b.x - FIELD.x) < 300 || Math.abs(b.x - (FIELD.x + FIELD.w)) < 300) &&
    b.y > FIELD.y && b.y < FIELD.y + FIELD.h;
  const targetZoom = state.pose ? state.camera.zoom : (inBox ? 1.15 : 1);
  const tx = state.pose ? state.camera.cx : b.x;
  const ty = state.pose ? state.camera.cy : b.y;
  const k = Math.min(1, 3 * dt);
  state.camera.cx += (tx - state.camera.cx) * k;
  state.camera.cy += (ty - state.camera.cy) * k;
  state.camera.zoom += (targetZoom - state.camera.zoom) * k;
}

// ---------- Alur laga ----------
function handleBallEvent(ev) {
  if (!ev) return;
  if (ev.type === 'goal') {
    registerGoal(state, ev.team);
    audio.cheer(true);
    audio.whistle(false);
  } else if (ev.type === 'post') {
    audio.post();
    setMessage(state, 'Membentur tiang!', 2);
  } else if (ev.type === 'out') {
    const restart = classifyOut(state, ev);
    applyRestart(state, restart);
    const teamName = TEAMS[restart.team].name;
    if (restart.kind === 'corner') setMessage(state, 'Tendangan sudut untuk ' + teamName + '.', 3);
    else if (restart.kind === 'goalkick') setMessage(state, 'Tendangan gawang untuk ' + teamName + '.', 3);
    else setMessage(state, 'Lemparan ke dalam untuk ' + teamName + '.', 3);
    audio.whistle(false);
  }
}

function finishRestart() {
  const r = state.restart;
  if (!r) return;
  state.restart = null;
  const taker = nearestPlayer(state, r.team, r.x, r.y, r.kind === 'goalkick' ? null : 'gk');
  if (taker) {
    state.ball.owner = taker;
    taker.hasBall = true;
    state.ball.loose = false;
    state.ball.lastTouch = r.team;
    if (r.team === 'home') setControlled(state, taker);
  }
}

function step(dt) {
  state.time += dt;
  if (state.goalFlash > 0) state.goalFlash -= dt;
  if (state.messageT > 0) {
    state.messageT -= dt;
    if (state.messageT <= 0 && state.phase === 'play') state.message = '';
  }
  if (state.excitement > 0.3 && state.phase === 'play') state.excitement -= dt * 0.02;
  updateConfetti(state, dt);

  if (state.phase === 'halftime') { tickHalftime(state, dt); return; }
  if (state.phase === 'goal') {
    stepBall(state, dt); // bola mengendap di dalam gawang
    tickGoalCelebration(state, dt);
    return;
  }
  if (state.phase !== 'play') return;

  // Jeda restart (lemparan / sudut / tendangan gawang).
  if (state.restart) {
    state.restart.t -= dt;
    if (state.restart.t <= 0) finishRestart();
    return;
  }

  updateControlled(state, input, dt);
  updateAI(state, dt);
  const owner = state.ball.owner;
  if (owner && !owner.controlled) aiDecideWithBall(state, owner, dt);
  const ev = stepBall(state, dt);
  handleBallEvent(ev);
  tryPickup(state);
  autoSwitchOnPossession(state);
  tickMatchClock(state, dt);
  if (state.phase === 'halftime') audio.whistle(true);
  if (state.phase === 'fulltime') audio.whistle(true);
  updateCamera(dt);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!state.poseFrozen) step(dt);
  draw(state, ctx);
  drawOverlays(state, ctx);
  requestAnimationFrame(frame);
}

// ---------- Input ----------
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

function pressPass() {
  const p = controlledPlayer(state);
  if (!p || state.phase !== 'play') return;
  const dir = inputDirection(input);
  const dx = dir.x === 0 && dir.y === 0 ? Math.cos(p.face) : dir.x;
  const dy = dir.x === 0 && dir.y === 0 ? Math.sin(p.face) : dir.y;
  if (doPass(state, p, dx, dy)) audio.kick(1);
}

function pressShoot() {
  const p = controlledPlayer(state);
  if (!p || state.phase !== 'play') return;
  if (doShoot(state, p)) { audio.kick(1); state.excitement = Math.min(1, state.excitement + 0.3); }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  audio.ensure();
  const mapped = KEYMAP[e.code];
  if (mapped) { input[mapped] = true; return; }
  if (e.repeat) return;
  if (e.code === 'KeyX' || e.code === 'KeyK' || e.code === 'KeyJ') pressPass();
  else if (e.code === 'KeyC' || e.code === 'KeyL') pressShoot();
  else if (e.code === 'Space') switchPlayer(state);
  else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  else if (e.code === 'KeyR') restartMatch(state);
  else if (e.code === 'KeyM') audio.setMuted(!audio.muted);
  else if (e.code === 'Enter') {
    if (state.phase === 'title') startMatch(state);
    else if (state.phase === 'fulltime') restartMatch(state);
  }
});

window.addEventListener('keyup', (e) => {
  const mapped = KEYMAP[e.code];
  if (mapped) input[mapped] = false;
});

function togglePause() {
  if (state.phase === 'play') { state.prevPhase = 'play'; state.phase = 'paused'; }
  else if (state.phase === 'paused') { state.phase = state.prevPhase || 'play'; }
}

function canvasToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  const cam = state.camera;
  const s = cam.zoom;
  return { x: (sx - 640) / s + cam.cx, y: (sy - 360) / s + cam.cy };
}

canvas.addEventListener('click', (e) => {
  audio.ensure();
  if (state.phase === 'title') { startMatch(state); return; }
  if (state.phase === 'fulltime') {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (hitFinalButton(state, sx, sy)) restartMatch(state);
    return;
  }
  if (state.phase === 'paused') { togglePause(); return; }
  if (state.phase !== 'play') return;
  const w = canvasToWorld(e.clientX, e.clientY);
  const me = controlledPlayer(state);
  // Klik rekan satu tim: pindah kendali ke pemain itu.
  if (me) {
    for (const p of state.players) {
      if (p.team === me.team && p !== me && Math.hypot(p.x - w.x, p.y - w.y) < 30) {
        setControlled(state, p);
        return;
      }
    }
    // Klik di lapangan: umpan ke titik itu.
    if (doPassToPoint(state, me, w.x, w.y)) audio.kick(1);
  }
});

// ---------- Kait pengujian (dipakai skrip playtest, bukan bagian gim) ----------
window.__senja = {
  state,
  start: () => startMatch(state),
  // Menempatkan pemain yang dikendalikan di depan gawang lawan lalu menembak,
  // supaya jalur deteksi gol bisa diuji lewat kode gim yang sama.
  // Kait uji: memanggil jalur umpan/tembak yang sama dengan tombol keyboard.
  debugPass() {
    const p = controlledPlayer(state);
    if (!p) return false;
    return doPass(state, p, Math.cos(p.face), Math.sin(p.face));
  },
  debugShoot() {
    const p = controlledPlayer(state);
    if (!p) return false;
    return doShoot(state, p);
  },
  // Menempatkan pemain yang dikendalikan di depan gawang lawan lalu menembak,
  // supaya jalur deteksi gol bisa diuji lewat kode gim yang sama. Kiper lawan
  // digeser ke tiang dekat supaya tembakan ke sudut jauh tidak diselamatkan.
  debugGoal() {
    const p = controlledPlayer(state);
    if (!p) return false;
    const dir = p.team === 'home' ? 1 : -1;
    const goalX = dir === 1 ? FIELD.x + FIELD.w : FIELD.x;
    const cy = FIELD.y + FIELD.h / 2;
    p.x = goalX - dir * 130;
    p.y = cy;
    p.vx = 0; p.vy = 0;
    const gk = state.players.find((q) => q.team !== p.team && q.role === 'gk');
    if (gk) { gk.x = goalX - dir * 26; gk.y = cy - 70; gk.vx = 0; gk.vy = 0; gk.diveT = 0; }
    state.ball.owner = p; p.hasBall = true; state.ball.loose = false;
    state.ball.x = p.x; state.ball.y = p.y;
    return doShoot(state, p);
  },
  snapshot() {
    return {
      phase: state.phase,
      half: state.half,
      clock: state.clock,
      score: { ...state.score },
      ball: { x: Math.round(state.ball.x), y: Math.round(state.ball.y), owner: state.ball.owner ? state.ball.owner.team + '#' + state.ball.owner.num : null },
      controlled: controlledPlayer(state) ? controlledPlayer(state).team + '#' + controlledPlayer(state).num : null,
      stamina: controlledPlayer(state) ? Math.round(controlledPlayer(state).stamina) : null,
    };
  },
};

requestAnimationFrame(frame);
