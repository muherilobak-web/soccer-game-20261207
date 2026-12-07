// rules.js — Aturan dan keadaan pertandingan Senja Derby.
// Satu-satunya sumber kebenaran untuk skor, jam, babak, dan alur laga.
// Tidak menggambar apa pun dan tidak memainkan suara apa pun.

export const FIELD = { x: 60, y: 170, w: 1160, h: 420 };
export const GOAL = { halfHeight: 70, depth: 28, crossbar: 55 };
export const MATCH = { halfSeconds: 90, halves: 2 };
export const TEAMS = {
  home: { key: 'home', name: 'Senja United', short: 'SENJA', jersey: '#ff7a1a', shorts: '#ffffff', trim: '#7a2d00', attack: 1 },
  away: { key: 'away', name: 'Rimba Rovers', short: 'RIMBA', jersey: '#0d5c33', shorts: '#111111', trim: '#bfe8cf', attack: -1 },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fieldCenter() {
  return { x: FIELD.x + FIELD.w / 2, y: FIELD.y + FIELD.h / 2 };
}

export function goalLineX(teamKey, half) {
  // Garis gawang yang dijaga tim tersebut pada babak ini.
  const team = TEAMS[teamKey];
  const attack = half === 1 ? team.attack : -team.attack;
  // Tim menyerang ke kanan (attack +1) berarti gawangnya di kiri.
  return attack === 1 ? FIELD.x : FIELD.x + FIELD.w;
}

export function attackDirection(teamKey, half) {
  const team = TEAMS[teamKey];
  return half === 1 ? team.attack : -team.attack;
}

export function opponentOf(teamKey) {
  return teamKey === 'home' ? 'away' : 'home';
}

function makePlayer(teamKey, num, role, x, y) {
  return {
    team: teamKey, num, role,
    x, y, vx: 0, vy: 0,
    face: 0, // sudut hadap, radian
    speed: 175, stamina: 100,
    controlled: false, hasBall: false,
    tackleCooldown: 0, slowT: 0,
    diveT: 0, diveVx: 0, diveVy: 0,
    homeX: x, homeY: y, // posisi dasar formasi
  };
}

// Formasi 5 lawan 5, relatif terhadap arah serang (attack = +1 menyerang kanan).
function formation(teamKey, half) {
  const dir = attackDirection(teamKey, half);
  const gx = dir === 1 ? FIELD.x : FIELD.x + FIELD.w; // gawang sendiri
  const cx = FIELD.x + FIELD.w / 2;
  const cy = FIELD.y + FIELD.h / 2;
  const back = dir; // ke arah gawang sendiri dari tengah
  const fwd = -dir; // ke arah gawang lawan dari tengah
  return [
    makePlayer(teamKey, 1, 'gk', gx + 34 * dir, cy),
    makePlayer(teamKey, 2, 'out', cx + 190 * back, cy - 120),
    makePlayer(teamKey, 3, 'out', cx + 190 * back, cy + 120),
    makePlayer(teamKey, 4, 'out', cx + 60 * fwd, cy - 70),
    makePlayer(teamKey, 5, 'out', cx + 60 * fwd, cy + 70),
  ];
}

export function createState(options = {}) {
  const totalSeconds = options.duration || MATCH.halfSeconds * MATCH.halves;
  const halfSeconds = totalSeconds / MATCH.halves;
  const rng = mulberry32(options.seed || 20261207);
  const state = {
    phase: 'title', // title | play | goal | halftime | fulltime | paused
    prevPhase: 'play',
    half: 1,
    halfSeconds,
    clock: halfSeconds, // sisa waktu babak ini (detik)
    score: { home: 0, away: 0 },
    players: [],
    ball: { x: 640, y: 380, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'home', loose: true },
    message: 'Selamat datang di Senja Derby!',
    messageT: 0,
    time: 0, // waktu animasi total
    rng,
    seed: options.seed || 20261207,
    camera: { cx: 640, cy: 360, zoom: 1 },
    confetti: [],
    crowd: [],
    goalFlash: 0,
    excitement: 0.25, // 0..1, penonton berdiri saat tinggi
    restart: null, // { kind, team, x, y, t } jeda sebelum lanjut
    goalT: 0,
    halftimeT: 0,
    scorer: null,
    pose: null, // nama pose bila mode tangkapan layar
    poseFrozen: false,
    muted: false,
    stats: { passes: 0, shots: 0, tackles: 0, saves: 0 },
  };
  state.players = [...formation('home', 1), ...formation('away', 1)];
  state.crowd = buildCrowd(rng);
  resetKickoff(state, 'home');
  return state;
}

function buildCrowd(rng) {
  const crowd = [];
  // Tribun utama di atas lapangan.
  for (let i = 0; i < 190; i++) {
    crowd.push({
      x: 70 + rng() * 1140, y: 78 + rng() * 62,
      color: ['#ff5a5a', '#ffd23f', '#4fc3f7', '#ff8fd1', '#9dff57', '#ffffff'][Math.floor(rng() * 6)],
      phase: rng() * Math.PI * 2, speed: 2 + rng() * 3, stand: rng(),
    });
  }
  // Tribun kecil di belakang tiap gawang.
  for (let i = 0; i < 46; i++) {
    const left = i < 23;
    crowd.push({
      x: left ? 8 + rng() * 34 : 1238 + rng() * 34,
      y: 220 + rng() * 320,
      color: ['#ff5a5a', '#ffd23f', '#4fc3f7', '#ffffff'][Math.floor(rng() * 4)],
      phase: rng() * Math.PI * 2, speed: 2 + rng() * 3, stand: rng(),
    });
  }
  return crowd;
}

export function resetKickoff(state, teamKey) {
  const half = state.half;
  state.players = [...formation('home', half), ...formation('away', half)];
  const c = fieldCenter();
  state.ball = { x: c.x, y: c.y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: teamKey, loose: true };
  // Penendang awal berdiri di samping bola.
  const kicker = state.players.find((p) => p.team === teamKey && p.num === 5);
  if (kicker) { kicker.x = c.x - 20; kicker.y = c.y + 10; kicker.homeX = kicker.x; kicker.homeY = kicker.y; }
  const mate = state.players.find((p) => p.team === teamKey && p.num === 4);
  if (mate) { mate.x = c.x + 30; mate.y = c.y - 24; mate.homeX = mate.x; mate.homeY = mate.y; }
  state.restart = null;
}

export function controlledPlayer(state) {
  return state.players.find((p) => p.controlled) || null;
}

export function teamPlayers(state, teamKey) {
  return state.players.filter((p) => p.team === teamKey);
}

export function setControlled(state, player) {
  for (const p of state.players) p.controlled = false;
  if (player) player.controlled = true;
}

export function totalClockRemaining(state) {
  const left = state.half === 1 ? state.clock + state.halfSeconds : state.clock;
  return Math.max(0, left);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function winnerName(state) {
  if (state.score.home > state.score.away) return TEAMS.home.name;
  if (state.score.away > state.score.home) return TEAMS.away.name;
  return null; // seri
}

export function spawnConfetti(state, count) {
  const rng = state.rng;
  for (let i = 0; i < count; i++) {
    state.confetti.push({
      x: 200 + rng() * 880, y: 40 + rng() * 120,
      vx: (rng() - 0.5) * 60, vy: 40 + rng() * 90,
      color: ['#ff7a1a', '#ffd23f', '#4fc3f7', '#ff8fd1', '#9dff57', '#ffffff'][Math.floor(rng() * 6)],
      size: 4 + rng() * 5, rot: rng() * Math.PI, vr: (rng() - 0.5) * 6,
    });
  }
}

export function updateConfetti(state, dt) {
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.vy += 30 * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < 720);
}

export function setMessage(state, text, seconds = 3) {
  state.message = text;
  state.messageT = seconds;
}

// Dipanggil mesin utama tiap frame untuk urusan jam dan alur babak.
export function tickMatchClock(state, dt) {
  if (state.phase !== 'play') return;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    if (state.half === 1) {
      state.phase = 'halftime';
      state.halftimeT = 4;
      setMessage(state, 'Babak pertama selesai — pergantian sisi lapangan.', 4);
    } else {
      state.phase = 'fulltime';
      state.excitement = 1;
      setMessage(state, 'Peluit akhir!', 6);
    }
  }
}

export function tickHalftime(state, dt) {
  if (state.phase !== 'halftime') return;
  state.halftimeT -= dt;
  if (state.halftimeT <= 0) {
    state.half = 2;
    state.clock = state.halfSeconds;
    resetKickoff(state, 'away');
    state.phase = 'play';
    setMessage(state, 'Babak kedua dimulai — Rimba Rovers menendang awal.', 3);
  }
}

// Setelah gol: rayakan sebentar, lalu tendangan awal untuk tim yang kebobolan.
export function tickGoalCelebration(state, dt) {
  if (state.phase !== 'goal') return;
  state.goalT -= dt;
  if (state.goalT <= 0) {
    const conceding = opponentOf(state.scorer);
    resetKickoff(state, conceding);
    state.phase = 'play';
  }
}

export function registerGoal(state, teamKey) {
  state.score[teamKey] += 1;
  state.scorer = teamKey;
  state.phase = 'goal';
  state.goalT = 3;
  state.goalFlash = 3;
  state.excitement = 1;
  spawnConfetti(state, 130);
  setMessage(state, 'GOL! ' + TEAMS[teamKey].name + ' mencetak gol!', 3);
}

export function startMatch(state) {
  state.phase = 'play';
  state.half = 1;
  state.clock = state.halfSeconds;
  state.score = { home: 0, away: 0 };
  resetKickoff(state, 'home');
  const first = state.players.find((p) => p.team === 'home' && p.num === 5);
  setControlled(state, first);
  setMessage(state, 'Kickoff! Senja United memulai laga.', 3);
}

export function restartMatch(state) {
  startMatch(state);
}
