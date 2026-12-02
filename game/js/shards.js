// Perihelion shards: the enemies. Each shard is born at the rim of the
// arena and spirals inward toward the core. Four kinds, unlocked as the
// waves climb: darts (fast, fragile), rocks (slow, tough), splitters
// (break into two darts when killed) and dashers (drift, then lunge).
const World = {
  cx: 480, cy: 384,          // the core sits at the arena centre
  coreR: 30,                 // core radius: a shard this close has hit it
  orbitR: 168,               // the ring the player's pod rides
  rimR: 470,                 // spawn distance from the core
};

const ShardKinds = {
  dart:     { hp: 1, speed: 34, spin: 0.55, size: 11, score: 10, color: '#ff5d7e' },
  rock:     { hp: 3, speed: 17, spin: 0.30, size: 19, score: 25, color: '#ffb84d' },
  splitter: { hp: 2, speed: 22, spin: 0.42, size: 16, score: 20, color: '#c792ff' },
  dasher:   { hp: 1, speed: 20, spin: 0.80, size: 12, score: 30, color: '#5dffb0' },
};

// Which kinds a wave may spawn, and their weights.
function waveMix(wave) {
  const mix = [['dart', 10]];
  if (wave >= 2) mix.push(['rock', 4 + wave]);
  if (wave >= 3) mix.push(['splitter', 3 + wave]);
  if (wave >= 4) mix.push(['dasher', 2 + wave]);
  return mix;
}

function pickKind(wave, rng) {
  const mix = waveMix(wave);
  let total = 0;
  for (const [, w] of mix) total += w;
  let roll = rng() * total;
  for (const [kind, w] of mix) { roll -= w; if (roll <= 0) return kind; }
  return 'dart';
}

let nextShardId = 1;

function makeShard(kind, angle, dist, wave, rng) {
  const base = ShardKinds[kind];
  return {
    id: nextShardId++,
    kind,
    hp: base.hp,
    angle,                       // polar position around the core
    dist,                        // distance from the core
    spinDir: rng() < 0.5 ? -1 : 1,
    speed: base.speed * (1 + wave * 0.055) * (0.9 + rng() * 0.2),
    tumble: rng() * Math.PI * 2, // sprite rotation
    tumbleRate: (rng() - 0.5) * 2.4,
    state: 'spiral',             // dashers: spiral -> aim -> lunge
    stateT: 0,
    lungeSpeed: 0,
  };
}

function shardPos(s) {
  return {
    x: World.cx + Math.cos(s.angle) * s.dist,
    y: World.cy + Math.sin(s.angle) * s.dist,
  };
}

// Advance one shard by dt seconds. Returns 'hit-core' when it arrives.
function stepShard(s, dt) {
  const base = ShardKinds[s.kind];
  s.tumble += s.tumbleRate * dt;
  if (s.kind === 'dasher') {
    s.stateT += dt;
    if (s.state === 'spiral' && s.dist < 300 && s.stateT > 0.6) {
      s.state = 'aim'; s.stateT = 0;
    } else if (s.state === 'aim' && s.stateT > 0.45) {
      s.state = 'lunge'; s.stateT = 0; s.lungeSpeed = 265;
    } else if (s.state === 'lunge') {
      s.dist -= s.lungeSpeed * dt;
      s.angle += base.spin * s.spinDir * dt * 0.3;
      return s.dist <= World.coreR + base.size * 0.4 ? 'hit-core' : 'ok';
    }
  }
  s.dist -= s.speed * dt;
  s.angle += base.spin * s.spinDir * dt * (0.55 + (World.rimR - s.dist) / World.rimR);
  return s.dist <= World.coreR + base.size * 0.4 ? 'hit-core' : 'ok';
}

// A killed splitter breaks into two darts a little further out.
function splitChildren(s, wave, rng) {
  return [
    makeShard('dart', s.angle - 0.16, s.dist + 26, wave, rng),
    makeShard('dart', s.angle + 0.16, s.dist + 26, wave, rng),
  ];
}

// Points multiplier for a kill: the nearer the core, the richer the shard.
function proximityMult(dist) {
  const t = 1 - Math.min(1, Math.max(0, (dist - World.coreR) / (World.rimR - World.coreR)));
  return 1 + Math.round(t * 4); // x1 at the rim .. x5 at the core's doorstep
}
