// Perihelion rendering: everything the player sees, drawn on one canvas.
// Neon vector look — a bright core, a cyan pod on its orbit ring, and
// shards in hot colours that read instantly against the dark arena.
const Render = (() => {
  const W = 960, H = 720;
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.3, tw: Math.random() * 6.28 });
  }

  function drawStarfield(ctx, t) {
    ctx.fillStyle = '#050914';
    ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      const a = 0.35 + 0.3 * Math.sin(t * 1.7 + s.tw);
      ctx.fillStyle = `rgba(170,210,255,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
    }
  }

  function drawArena(ctx, t) {
    // faint range rings so distance — and the kill multiplier — is readable
    for (const [r, label] of [[World.rimR, ''], [356, 'x2'], [262, 'x3'], [168, 'x4'], [86, 'x5']]) {
      ctx.strokeStyle = r === World.orbitR ? 'rgba(80,200,255,0.35)' : 'rgba(70,110,190,0.16)';
      ctx.lineWidth = r === World.orbitR ? 2 : 1;
      ctx.beginPath(); ctx.arc(World.cx, World.cy, r, 0, 6.2832); ctx.stroke();
      if (label) {
        ctx.fillStyle = 'rgba(120,170,230,0.5)';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, World.cx + r * 0.72 + 4, World.cy - r * 0.72);
      }
    }
    // tick marks on the orbit ring
    ctx.strokeStyle = 'rgba(80,200,255,0.25)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + t * 0.05;
      ctx.beginPath();
      ctx.moveTo(World.cx + Math.cos(a) * (World.orbitR - 6), World.cy + Math.sin(a) * (World.orbitR - 6));
      ctx.lineTo(World.cx + Math.cos(a) * (World.orbitR + 6), World.cy + Math.sin(a) * (World.orbitR + 6));
      ctx.stroke();
    }
  }

  function drawCore(ctx, v) {
    const pulse = 1 + 0.05 * Math.sin(v.time * 3);
    const g = ctx.createRadialGradient(World.cx, World.cy, 2, World.cx, World.cy, World.coreR * 2.4);
    g.addColorStop(0, 'rgba(255,240,190,0.95)');
    g.addColorStop(0.35, 'rgba(255,190,80,0.55)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(World.cx, World.cy, World.coreR * 2.4 * pulse, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(World.cx, World.cy, World.coreR * 0.62 * pulse, 0, 6.2832); ctx.fill();
    // shield arc: shows remaining shields as a ring that thins as they go
    if (v.shields > 0) {
      ctx.strokeStyle = v.shields === 1 ? 'rgba(255,90,90,0.9)' : 'rgba(120,230,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(World.cx, World.cy, World.coreR + 7, -Math.PI / 2, -Math.PI / 2 + (v.shields / 3) * Math.PI * 2);
      ctx.stroke();
    }
    // the core's last-ditch pulse, expanding and fading
    if (v.pulseR > 0) {
      ctx.strokeStyle = `rgba(255,220,150,${Math.max(0, 0.7 - v.pulseR / 130).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(World.cx, World.cy, v.pulseR, 0, 6.2832); ctx.stroke();
    }
  }

  function drawPod(ctx, v) {
    const x = World.cx + Math.cos(v.podAngle) * World.orbitR;
    const y = World.cy + Math.sin(v.podAngle) * World.orbitR;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(v.podAngle + Math.PI / 2);
    // engine glow
    ctx.fillStyle = 'rgba(90,220,255,0.35)';
    ctx.beginPath(); ctx.arc(0, 12, 9 + 2 * Math.sin(v.time * 31), 0, 6.2832); ctx.fill();
    // hull: a bright arrow-pod pointing outward, away from the core
    ctx.fillStyle = '#8df4ff';
    ctx.strokeStyle = '#e8fdff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(10, 10); ctx.lineTo(3, 6); ctx.lineTo(-3, 6); ctx.lineTo(-10, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a2c4a';
    ctx.beginPath(); ctx.arc(0, -3, 3.4, 0, 6.2832); ctx.fill();
    ctx.restore();
    if (v.charging > 0.1) {
      ctx.strokeStyle = `rgba(255,120,220,${(v.charging * 0.8).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 20 + v.charging * 8, 0, 6.2832); ctx.stroke();
    }
  }

  function drawBullets(ctx, v) {
    for (const b of v.bullets) {
      ctx.strokeStyle = b.heavy ? '#ff8ae8' : '#bdf6ff';
      ctx.lineWidth = b.heavy ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x - b.dx * 13, b.y - b.dy * 13);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function shardPath(ctx, s) {
    const { size } = ShardKinds[s.kind];
    ctx.beginPath();
    if (s.kind === 'dart') {
      ctx.moveTo(size, 0); ctx.lineTo(-size * 0.8, size * 0.62); ctx.lineTo(-size * 0.35, 0); ctx.lineTo(-size * 0.8, -size * 0.62);
    } else if (s.kind === 'rock') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, r = size * (0.78 + ((i * 37) % 10) / 34);
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
    } else if (s.kind === 'splitter') {
      ctx.moveTo(size, 0); ctx.lineTo(0, size * 0.8); ctx.lineTo(-size, 0); ctx.lineTo(0, -size * 0.8);
      ctx.moveTo(size * 0.45, 0); ctx.lineTo(0, size * 0.4); ctx.lineTo(-size * 0.45, 0); ctx.lineTo(0, -size * 0.4);
    } else { // dasher: a sleek arrowhead
      ctx.moveTo(size * 1.25, 0); ctx.lineTo(-size * 0.9, size * 0.7); ctx.lineTo(-size * 0.45, 0); ctx.lineTo(-size * 0.9, -size * 0.7);
    }
    ctx.closePath();
  }

  function drawShards(ctx, v) {
    for (const s of v.shards) {
      const p = shardPos(s);
      const base = ShardKinds[s.kind];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(s.kind === 'dasher' ? s.angle + Math.PI : s.tumble);
      ctx.shadowColor = base.color;
      ctx.shadowBlur = 13;
      ctx.fillStyle = base.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.2;
      shardPath(ctx, s);
      ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      if (s.hp < base.hp) { // damage pips on tough shards
        ctx.fillStyle = '#fff';
        for (let i = 0; i < s.hp; i++) ctx.fillRect(-base.size + i * 7, base.size + 5, 5, 3);
      }
      if (s.kind === 'dasher' && s.state === 'aim') { // telegraphed lunge
        ctx.rotate(-(s.angle + Math.PI));
        ctx.strokeStyle = 'rgba(93,255,176,0.65)';
        ctx.setLineDash([5, 6]);
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(World.cx - p.x, World.cy - p.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      // proximity value tag on near-core shards: the risk the player is paid for
      if (s.dist < 190) {
        ctx.fillStyle = 'rgba(255,230,160,0.9)';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('x' + proximityMult(s.dist), p.x, p.y - base.size - 8);
      }
    }
  }

  function drawParticles(ctx, v) {
    for (const p of v.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of v.floaters) {
      ctx.fillStyle = f.color;
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(ctx, v) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf7ff';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(80,200,255,0.8)'; ctx.shadowBlur = 12;
    ctx.fillText(String(v.score).padStart(6, '0'), W / 2, 44);
    ctx.shadowBlur = 0;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#8fb8e8';
    ctx.fillText('SCORE', W / 2, 64);
    ctx.fillText('BEST ' + String(v.hiScore).padStart(6, '0'), W / 2, 84);
    if (v.combo >= 2) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText('COMBO x' + v.combo, W / 2, 112);
      ctx.fillStyle = 'rgba(255,215,106,0.5)';
      ctx.fillRect(W / 2 - 40, 120, 80 * Math.max(0, v.comboT), 3);
    }
    // shields, top-left corner
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fb8e8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('CORE SHIELDS', 22, 30);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < v.shields ? '#6ef2ff' : 'rgba(110,160,220,0.25)';
      ctx.beginPath();
      ctx.moveTo(30 + i * 30, 58); ctx.lineTo(44 + i * 30, 40); ctx.lineTo(58 + i * 30, 58);
      ctx.closePath(); ctx.fill();
    }
    // wave, top-right corner
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fb8e8';
    ctx.fillText('WAVE', W - 22, 30);
    ctx.fillStyle = '#eaf7ff';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(String(v.wave), W - 22, 62);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#8fb8e8';
    ctx.fillText(v.shardsLeft + ' SHARDS LEFT', W - 22, 84);
    if (Sound.isMuted()) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5d7ea6';
      ctx.fillText('SOUND OFF (M)', 22, H - 16);
    }
  }

  function banner(ctx, title, sub, alpha) {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf7ff';
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(80,200,255,0.9)'; ctx.shadowBlur = 22;
    ctx.fillText(title, W / 2, H / 2 - 30);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillStyle = '#9fc6ef';
      ctx.fillText(sub, W / 2, H / 2 + 8);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(ctx, v) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7df3ff';
    ctx.font = '800 76px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(64,224,255,0.85)'; ctx.shadowBlur = 30;
    ctx.fillText('PERIHELION', W / 2, 208);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cfe9ff';
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('Shards spiral in from the rim, hunting the core.', W / 2, 268);
    ctx.fillText('Ride the orbit ring and burn them down.', W / 2, 298);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.fillText('The closer a shard dies to the core, the more it pays — up to x5.', W / 2, 344);
    ctx.fillStyle = '#9fc6ef';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Chain fast kills for combo bonuses. Three hits on the core ends the run.', W / 2, 376);
    ctx.fillText('Darts are quick · rocks are tough · splitters break in two · dashers lunge', W / 2, 404);
    if (Math.sin(v.time * 4) > -0.2) {
      ctx.fillStyle = '#eaf7ff';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillText('CLICK OR PRESS ENTER TO PLAY', W / 2, 486);
    }
    ctx.fillStyle = '#7d9cc4';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Mouse / arrow keys to orbit · hold click or Space to overcharge · P pause · M sound', W / 2, 524);
  }

  function drawGameOver(ctx, v) {
    ctx.fillStyle = 'rgba(10,2,8,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7d9c';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(255,60,110,0.8)'; ctx.shadowBlur = 24;
    ctx.fillText('CORE BREACHED', W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf7ff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE ' + v.score, W / 2, 330);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = '#9fc6ef';
    ctx.fillText('You held the ring through wave ' + v.wave, W / 2, 372);
    if (v.score >= v.hiScore && v.score > 0) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText('NEW BEST!', W / 2, 410);
    }
    if (Math.sin(v.time * 4) > -0.2) {
      ctx.fillStyle = '#eaf7ff';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', W / 2, 478);
    }
  }

  function draw(ctx, v) {
    ctx.save();
    if (v.shake > 0) ctx.translate((Math.random() - 0.5) * v.shake, (Math.random() - 0.5) * v.shake);
    drawStarfield(ctx, v.time);
    drawArena(ctx, v.time);
    drawShards(ctx, v);
    drawCore(ctx, v);
    drawBullets(ctx, v);
    if (v.mode !== 'title') drawPod(ctx, v);
    drawParticles(ctx, v);
    ctx.restore();
    if (v.flash > 0) {
      ctx.fillStyle = `rgba(255,40,60,${(v.flash * 0.35).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    // danger vignette: a shard inside the ring is about to cost a shield
    if (v.danger) {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.48, W / 2, H / 2, H * 0.74);
      g.addColorStop(0, 'rgba(255,0,40,0)');
      g.addColorStop(1, 'rgba(255,0,40,0.16)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (v.mode !== 'title') drawHud(ctx, v);
    if (v.mode === 'title') drawTitle(ctx, v);
    if (v.mode === 'wave') banner(ctx, 'WAVE ' + v.wave, v.waveNote, v.bannerT);
    if (v.mode === 'gameover') drawGameOver(ctx, v);
    if (v.paused) banner(ctx, 'PAUSED', 'press P to resume', 0.9);
    ctx.restore();
  }

  return { draw };
})();
