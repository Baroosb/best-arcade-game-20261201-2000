// Perihelion game state: the loop, input, firing, collisions, scoring
// and wave escalation. One rule — shards spiral toward the core; ride
// the orbit ring and shoot them down. A shard is worth more the closer
// it dies to the core, so the greedy line is to let them come close.
(() => {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  const view = {
    mode: 'title', time: 0,
    score: 0, hiScore: 0, shields: 3, wave: 1,
    combo: 0, comboT: 0, podAngle: -Math.PI / 2,
    bullets: [], shards: [], particles: [], floaters: [],
    bannerT: 0, waveNote: '', flash: 0, shake: 0,
    pulseR: 0, charging: 0, danger: false, paused: false, shardsLeft: 0,
  };

  let toSpawn = 0, spawnT = 0, fireT = 0, pulseT = 4.5, pulseAnim = -1;
  let keys = {}, mouse = null, holding = false;
  const rng = Math.random;

  const waveNotes = {
    2: 'rocks incoming — three hits each',
    3: 'splitters — they break in two',
    4: 'dashers — watch for the lunge line',
    5: 'the spiral tightens',
  };

  function startWave(n) {
    view.wave = n;
    view.waveNote = waveNotes[n] ?? 'they spiral faster now';
    toSpawn = 6 + n * 3;
    spawnT = 0.4;
    view.mode = 'wave';
    view.bannerT = 1;
  }

  function startGame() {
    view.score = 0; view.shields = 3; view.combo = 0; view.comboT = 0;
    view.bullets = []; view.shards = []; view.particles = []; view.floaters = [];
    view.flash = 0; view.shake = 0; view.pulseR = 0; view.paused = false; view.danger = false;
    pulseT = 4.5; pulseAnim = -1;
    startWave(1);
  }

  function endGame() {
    view.mode = 'gameover';
    if (view.score > view.hiScore) view.hiScore = view.score;
    Sound.gameOver();
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, v = (0.3 + rng() * 0.7) * speed;
      view.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: 1 + rng() * 2.4, color, life: 0.55, maxLife: 0.55,
      });
    }
  }

  function floater(x, y, text, color) {
    view.floaters.push({ x, y, text, color, life: 1 });
  }

  function killShard(s, awardCombo) {
    const p = shardPos(s);
    const mult = proximityMult(s.dist);
    let pts = ShardKinds[s.kind].score * mult;
    if (awardCombo) {
      view.combo += 1; view.comboT = 1;
      pts += Math.min(view.combo, 12) * 2;
    }
    view.score += pts;
    burst(p.x, p.y, ShardKinds[s.kind].color, s.kind === 'rock' ? 22 : 14, 190);
    floater(p.x, p.y - 14, '+' + pts, mult >= 4 ? '#ffd76a' : '#cfe9ff');
    if (s.kind === 'splitter') {
      view.shards.push(...splitChildren(s, view.wave, rng));
      Sound.split();
    } else {
      Sound.boom(s.kind === 'rock');
    }
  }

  function coreStruck(s) {
    const p = shardPos(s);
    burst(p.x, p.y, '#ff5d7e', 26, 240);
    view.shields -= 1;
    view.flash = 1; view.shake = 15; view.combo = 0;
    Sound.coreHit();
    if (view.shields <= 0) endGame();
  }

  function spawnOne() {
    const kind = pickKind(view.wave, rng);
    const angle = rng() * Math.PI * 2;
    view.shards.push(makeShard(kind, angle, World.rimR + rng() * 30, view.wave, rng));
  }

  function fireBullet(heavy) {
    const x = World.cx + Math.cos(view.podAngle) * World.orbitR;
    const y = World.cy + Math.sin(view.podAngle) * World.orbitR;
    view.bullets.push({
      x, y, dx: Math.cos(view.podAngle), dy: Math.sin(view.podAngle),
      heavy, pierce: heavy ? 2 : 0,
    });
    heavy ? Sound.overcharge() : Sound.shoot();
  }

  function updatePlay(dt) {
    // --- pod movement: mouse aims the angle, arrows rotate it
    if (keys.ArrowLeft) view.podAngle -= 3.4 * dt;
    if (keys.ArrowRight) view.podAngle += 3.4 * dt;
    if (mouse) {
      const want = Math.atan2(mouse.y - World.cy, mouse.x - World.cx);
      let diff = want - view.podAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      view.podAngle += diff * Math.min(1, dt * 22);
    }
    // --- firing: autofire; holding builds an overcharge for heavy shots
    view.charging = holding ? Math.min(1, view.charging + dt / 0.45) : 0;
    fireT -= dt;
    const heavy = holding && view.charging >= 1;
    if (fireT <= 0) {
      fireBullet(heavy);
      fireT = heavy ? 0.30 : 0.155;
    }
    // --- spawning
    if (toSpawn > 0) {
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnOne();
        toSpawn -= 1;
        spawnT = Math.max(0.32, 1.12 - view.wave * 0.07) * (0.7 + rng() * 0.6);
      }
    }
    // --- bullets
    for (const b of view.bullets) { b.x += b.dx * 580 * dt; b.y += b.dy * 580 * dt; }
    view.bullets = view.bullets.filter(b =>
      Math.hypot(b.x - World.cx, b.y - World.cy) < World.rimR + 60);
    // --- shards advance; collisions
    const dead = new Set();
    for (const s of view.shards) {
      if (stepShard(s, dt) === 'hit-core') { dead.add(s); coreStruck(s); if (view.mode !== 'play') return; }
    }
    for (const b of view.bullets) {
      for (const s of view.shards) {
        if (dead.has(s)) continue;
        const p = shardPos(s), size = ShardKinds[s.kind].size;
        if (Math.hypot(b.x - p.x, b.y - p.y) < size + 5) {
          s.hp -= b.heavy ? 2 : 1;
          burst(b.x, b.y, '#bdf6ff', 3, 120);
          if (s.hp <= 0) { dead.add(s); killShard(s, true); }
          if (b.pierce > 0) b.pierce -= 1; else b.dead = true;
          break;
        }
      }
    }
    view.bullets = view.bullets.filter(b => !b.dead);
    view.shards = view.shards.filter(s => !dead.has(s));
    // --- the core's last-ditch pulse
    pulseT -= dt;
    if (pulseT <= 0) { pulseT = 4.5; pulseAnim = 0; Sound.pulse(); }
    if (pulseAnim >= 0) {
      pulseAnim += dt;
      view.pulseR = pulseAnim / 0.45 * 100;
      for (const s of view.shards) {
        if (s.dist < 100 && !dead.has(s)) { dead.add(s); killShard(s, false); }
      }
      view.shards = view.shards.filter(s => !dead.has(s));
      if (pulseAnim > 0.45) { pulseAnim = -1; view.pulseR = 0; }
    }
    // --- combo decay, danger flag, wave clear
    if (view.comboT > 0) { view.comboT -= dt / 1.2; if (view.comboT <= 0) view.combo = 0; }
    view.danger = view.shards.some(s => s.dist < World.orbitR - 8);
    view.shardsLeft = toSpawn + view.shards.length;
    if (toSpawn === 0 && view.shards.length === 0) {
      view.score += 50 * view.wave;
      floater(World.cx, World.cy - 70, 'WAVE BONUS +' + 50 * view.wave, '#ffd76a');
      Sound.waveClear();
      startWave(view.wave + 1);
    }
  }

  function updateFx(dt) {
    for (const p of view.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt;
    }
    view.particles = view.particles.filter(p => p.life > 0);
    for (const f of view.floaters) { f.y -= 34 * dt; f.life -= dt * 0.9; }
    view.floaters = view.floaters.filter(f => f.life > 0);
    view.flash = Math.max(0, view.flash - dt * 2.2);
    view.shake = Math.max(0, view.shake - dt * 42);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    view.time += dt;
    if (!view.paused) {
      if (view.mode === 'wave') {
        view.bannerT -= dt / 1.5;
        updateFx(dt);
        if (view.bannerT <= 0) view.mode = 'play';
      } else if (view.mode === 'play') {
        updatePlay(dt);
        updateFx(dt);
      } else {
        updateFx(dt);
      }
    }
    Render.draw(ctx, view);
    requestAnimationFrame(frame);
  }

  // ---------- input ----------
  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }
  canvas.addEventListener('mousemove', e => { mouse = canvasPoint(e); });
  canvas.addEventListener('mousedown', e => {
    Sound.unlock(); holding = true; mouse = canvasPoint(e);
    if (view.mode === 'title' || view.mode === 'gameover') startGame();
  });
  window.addEventListener('mouseup', () => { holding = false; });
  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === 'Space') holding = true;
    if (e.code === 'KeyM') Sound.toggleMute();
    if (e.code === 'KeyP' && (view.mode === 'play' || view.mode === 'wave')) view.paused = !view.paused;
    if (e.code === 'Enter' && (view.mode === 'title' || view.mode === 'gameover')) { Sound.unlock(); startGame(); }
    if (e.code === 'KeyR' && view.mode !== 'title') { Sound.unlock(); startGame(); }
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (e.code === 'Space') holding = false;
  });

  // Demo hooks: the maker's screenshot script drives real game states
  // through these, so every screenshot is a true render of this code.
  window.Perihelion = {
    start: startGame,
    demo(wave, score, shields, shardCount) {
      startGame();
      view.wave = wave; view.score = score; view.shields = shields;
      view.mode = 'play'; toSpawn = 0;
      for (let i = 0; i < shardCount; i++) {
        const kind = pickKind(wave, rng);
        const s = makeShard(kind, rng() * Math.PI * 2, 130 + rng() * 320, wave, rng);
        view.shards.push(s);
      }
      view.shardsLeft = view.shards.length;
    },
    gameOver(score, wave) {
      startGame();
      view.score = score; view.wave = wave; view.shields = 0;
      view.hiScore = Math.max(view.hiScore, score);
      view.mode = 'gameover';
    },
    view,
  };

  requestAnimationFrame(frame);
})();
