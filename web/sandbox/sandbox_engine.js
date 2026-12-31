// Sandbox Mini-Stage (~2400px, 60 FPS) with real 2K parallax, tileset, sprites,
// Debug overlay (F1), mount toggle (M), quick boss/beast spawners, and fixed enemy AI.
// Exports pure AI helpers on globalThis.CaminhoDeserto.SandboxAI for Node TDD verification.

(() => {
  const WORLD_W = 2400;
  const VIEW_W = 960;
  const VIEW_H = 540;
  const GROUND_Y = 448;
  const GRAVITY = 1520;
  const DEADZONE_X = 24;
  const TURN_COOLDOWN = 0.35;

  function findSupportingPlatform(platforms, x, y) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (x >= p.x + 2 && x <= p.x + p.w - 2 && Math.abs(p.y - y) <= 10) {
        return i;
      }
    }
    return -1;
  }

  function hasGroundUnder(platforms, x, y) {
    return findSupportingPlatform(platforms, x, y) >= 0;
  }

  function findReachableLanding(platforms, x, y, dir, maxJumpDist) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      const probeX = dir > 0 ? p.x + 12 : p.x + p.w - 12;
      const deltaX = (probeX - x) * dir;
      if (deltaX >= 32 && deltaX <= maxJumpDist && Math.abs(p.y - y) <= 72) {
        return p;
      }
    }
    return null;
  }

  // Pure AI step used by both the live Sandbox loop and Node TDD tests!
  function stepEnemyAI(e, player, platforms, dt) {
    if (e.jumpCd > 0) e.jumpCd = Math.max(0, e.jumpCd - dt);
    if (e.turnCd > 0) e.turnCd = Math.max(0, e.turnCd - dt);
    if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const adx = Math.abs(dx);
    const pursueSpd = e.speed || 115;
    const maxJumpDist = e.maxJumpDist || 175;
    const sensorDist = (e.width || 44) * 0.7;

    const tryTurn = (targetDx) => {
      if (!e.onGround || Math.abs(targetDx) < DEADZONE_X) return;
      const desired = targetDx >= 0 ? 1 : -1;
      if (desired !== e.facing && e.turnCd <= 0) {
        e.facing = desired;
        e.turnCd = TURN_COOLDOWN;
      }
    };

    // Bug 1 Fix: SEEK_DROP_EDGE walks continuously off elevated platform to reach David below
    if (e.aiState === 'SEEK_DROP_EDGE') {
      const dir = e.dropDir || e.facing;
      e.facing = dir;
      e.vx = dir * pursueSpd;
      e.sensorX = e.x + dir * sensorDist;
      e.sensorGround = hasGroundUnder(platforms, e.sensorX, e.y);
      if (!e.onGround || e.y >= player.y - 20) {
        e.aiState = 'PATROL';
        e.dropDir = 0;
      }
    } else if (e.onGround && e.y < GROUND_Y - 12 && player.y > e.y + 40 && e.kind !== 'archer') {
      const supIdx = findSupportingPlatform(platforms, e.x, e.y);
      if (supIdx >= 0) {
        const p = platforms[supIdx];
        const distLeft = Math.abs(e.x - p.x);
        const distRight = Math.abs(p.x + p.w - e.x);
        e.dropDir = distLeft <= distRight ? -1 : 1;
        e.facing = e.dropDir;
        e.turnCd = TURN_COOLDOWN;
        e.aiState = 'SEEK_DROP_EDGE';
        e.vx = e.dropDir * pursueSpd;
      }
    } else if (e.attackTimer > 0) {
      e.vx = 0;
      e.aiState = 'ATTACK';
    } else if (adx < (e.attackRange || 68) && Math.abs(dy) < 58 && e.onGround) {
      tryTurn(dx);
      e.vx = 0;
      e.aiState = 'ATTACK';
      e.attackTimer = 0.55;
    } else if (adx < (e.aggroRange || 380)) {
      tryTurn(dx);
      const dir = e.facing;
      e.sensorX = e.x + dir * sensorDist;
      e.sensorGround = hasGroundUnder(platforms, e.sensorX, e.y);

      if (e.onGround && !e.sensorGround) {
        const targetPlat = findReachableLanding(platforms, e.x, e.y, dir, maxJumpDist);
        if (targetPlat && e.jumpCd <= 0) {
          // Bug 2 Fix: jump reachable ravine with horizontal impulse
          e.vy = e.jumpVy || -535;
          e.vx = dir * pursueSpd * 1.18;
          e.onGround = false;
          e.jumpCd = 0.85;
          e.aiState = 'JUMP';
        } else {
          // Bug 2 Fix: abyss too wide -> brake and turn around cleanly!
          e.vx = 0;
          e.facing = -dir;
          e.turnCd = TURN_COOLDOWN;
          e.aiState = 'PATROL';
        }
      } else if (e.onGround) {
        e.vx = e.kind === 'archer' ? 0 : dir * pursueSpd;
        e.aiState = e.kind === 'archer' ? 'PATROL' : 'CHASE';
      }
    } else {
      // Gentle patrol with look-ahead brake sensor
      const dir = e.facing;
      e.sensorX = e.x + dir * sensorDist;
      e.sensorGround = hasGroundUnder(platforms, e.sensorX, e.y);
      if (e.onGround && !e.sensorGround) {
        e.facing = -dir;
        e.turnCd = TURN_COOLDOWN;
        e.vx = 0;
      } else {
        e.vx = e.kind === 'archer' ? 0 : dir * (pursueSpd * 0.5);
      }
      e.aiState = 'PATROL';
    }

    // Physics integration
    const prevY = e.y;
    e.vy = Math.min(820, e.vy + GRAVITY * dt);
    e.x = Math.max(36, Math.min(WORLD_W - 36, e.x + e.vx * dt));
    let nextY = prevY + e.vy * dt;
    let landed = false;
    if (e.vy >= 0) {
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const hw = (e.width || 44) * 0.35;
        if (e.x + hw > p.x && e.x - hw < p.x + p.w && prevY <= p.y + 10 && nextY >= p.y) {
          nextY = p.y;
          e.vy = 0;
          landed = true;
        }
      }
    }
    e.y = nextY;
    e.onGround = landed;
    if (e.y > 600) {
      e.x = 640;
      e.y = GROUND_Y;
      e.vy = 0;
      e.onGround = true;
    }
    return e;
  }

  const root = typeof window !== 'undefined' ? window : globalThis;
  root.CaminhoDeserto = root.CaminhoDeserto || {};
  root.CaminhoDeserto.SandboxAI = {
    GROUND_Y,
    findSupportingPlatform,
    hasGroundUnder,
    findReachableLanding,
    stepEnemyAI,
  };

  // Stop here when imported under Node.js for unit tests
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const { AssetStore, SpriteAnimator } = window.CaminhoDeserto;

  const dom = {
    canvas: document.getElementById('sb-canvas'),
    preloader: document.getElementById('sb-preloader'),
    preFill: document.getElementById('sb-pre-fill'),
    preText: document.getElementById('sb-pre-text'),
    btnMount: document.getElementById('sb-btn-mount'),
    btnBear: document.getElementById('sb-btn-bear'),
    btnLion: document.getElementById('sb-btn-lion'),
    btnGoliath: document.getElementById('sb-btn-goliath'),
    btnReset: document.getElementById('sb-btn-reset'),
    btnDebug: document.getElementById('sb-btn-debug'),
    debugBadge: document.getElementById('sb-debug-badge'),
  };

  const ctx = dom.canvas.getContext('2d');
  const store = new AssetStore();

  const platforms = [
    { x: 0, y: GROUND_Y, w: 1180, h: 110, kind: 'ground' },
    // 115px jumpable ravine between 1180 and 1295!
    { x: 1295, y: GROUND_Y, w: 790, h: 110, kind: 'ground' },
    // Wide unjumpable cliff gap on the far right (2085..2400 = no floor; tests brake & turn)
    { x: 260, y: 332, w: 280, h: 36, kind: 'wide' },
    { x: 1520, y: 326, w: 180, h: 34, kind: 'small' },
  ];

  const props = [
    { tile: 'olive_tree_1', x: 120, y: GROUND_Y, scale: 0.42 },
    { tile: 'tent_israel', x: 220, y: GROUND_Y, scale: 0.36 },
    { tile: 'wall_left', x: 585, y: GROUND_Y, scale: 0.34 },
    { tile: 'altar_lit', x: 760, y: GROUND_Y, scale: 0.38 },
    { tile: 'spikes', x: 960, y: GROUND_Y, scale: 0.32 },
    { tile: 'olive_tree_2', x: 1440, y: GROUND_Y, scale: 0.40 },
    { tile: 'wall_right', x: 1760, y: GROUND_Y, scale: 0.34 },
    { tile: 'tent_philistine', x: 1930, y: GROUND_Y, scale: 0.36 },
  ];

  const pickups = [
    { tile: 'pickup_water', x: 350, y: 292, phase: 0 },
    { tile: 'pickup_stone', x: 425, y: 286, phase: 1.4 },
    { tile: 'pickup_shield', x: 1238, y: 330, phase: 2.8 },
    { tile: 'pickup_stone', x: 1610, y: 280, phase: 4.1 },
  ];

  const player = {
    x: 160, y: GROUND_Y, vx: 0, vy: 0, facing: 1, onGround: true,
    mounted: false, attackTimer: 0, attackAnim: 'sling_attack',
    width: 44, height: 82, anim: null,
  };

  let donkeyNpc = null;
  let enemies = [];
  let debugOn = false;
  let cameraX = 0;
  let worldTime = 0;
  let lastMs = 0;
  let fps = 60;
  let fpsFrames = 0;
  let fpsAccum = 0;

  const keys = { left: false, right: false, jump: false };

  function makeEnemy(kind, x, y) {
    const specs = {
      spearman: { sheet: 'spearman', width: 44, height: 82, scale: 0.58, speed: 125, range: 66, jumpDist: 175, jumpVy: -545 },
      shield_guard: { sheet: 'shield_guard', width: 48, height: 82, scale: 0.58, speed: 95, range: 62, jumpDist: 175, jumpVy: -535 },
      archer: { sheet: 'archer', width: 44, height: 82, scale: 0.58, speed: 80, range: 360, jumpDist: 140, jumpVy: -510 },
      bear: { sheet: 'bear', width: 84, height: 76, scale: 0.62, speed: 118, range: 82, jumpDist: 215, jumpVy: -565 },
      lion: { sheet: 'lion', width: 80, height: 72, scale: 0.62, speed: 165, range: 78, jumpDist: 215, jumpVy: -600 },
      goliath: { sheet: 'goliath', width: 78, height: 148, scale: 0.72, speed: 82, range: 110, jumpDist: 140, jumpVy: -490 },
    };
    const sp = specs[kind];
    return {
      kind, x, y, vx: 0, vy: 0, facing: -1, onGround: true,
      width: sp.width, height: sp.height, scale: sp.scale,
      speed: sp.speed, attackRange: sp.range, maxJumpDist: sp.jumpDist, jumpVy: sp.jumpVy,
      aiState: 'PATROL', jumpCd: 0, turnCd: 0, attackTimer: 0, dropDir: 0,
      sensorX: x, sensorGround: true,
      anim: new SpriteAnimator(store, sp.sheet, kind === 'goliath' ? 'idle_walk' : 'idle'),
    };
  }

  function resetEnemies() {
    enemies = [
      makeEnemy('spearman', 410, 332),     // On elevated wide platform -> tests Bug 1 SEEK_DROP_EDGE!
      makeEnemy('shield_guard', 1110, GROUND_Y), // Near 115px ravine -> tests Bug 2 jump!
      makeEnemy('archer', 1610, 326),      // On second suspended platform
    ];
    donkeyNpc = { x: 280, y: GROUND_Y, anim: new SpriteAnimator(store, 'donkey_alone', 'grazing') };
  }

  function spawnNearPlayer(kind) {
    const sx = Math.min(2000, Math.max(80, player.x + player.facing * 220));
    enemies.push(makeEnemy(kind, sx, GROUND_Y - 12));
  }

  function toggleMount() {
    player.mounted = !player.mounted;
    if (player.mounted) {
      player.anim.setSheet('david_donkey', 'idle');
      player.width = 76;
      player.height = 104;
    } else {
      player.anim.setSheet('david_foot', 'idle');
      player.width = 44;
      player.height = 82;
    }
    dom.btnMount.classList.toggle('is-active', player.mounted);
    dom.btnMount.textContent = player.mounted ? 'Desmontar (M)' : 'Montar Jumento (M)';
  }

  function toggleDebug() {
    debugOn = !debugOn;
    dom.btnDebug.classList.toggle('is-active', debugOn);
    if (dom.debugBadge) dom.debugBadge.hidden = !debugOn;
  }

  function triggerAttack(special) {
    if (player.attackTimer > 0) return;
    if (player.mounted) {
      player.attackAnim = 'attack';
      player.attackTimer = 0.48;
      player.anim.play('attack', true);
    } else {
      player.attackAnim = special ? 'special_slash' : 'sling_attack';
      player.attackTimer = 0.48;
      player.anim.play(player.attackAnim, true);
    }
  }

  function updatePlayer(dt) {
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const speed = player.mounted ? 320 : 230;
    if (dir !== 0) player.facing = dir;
    player.vx = dir * speed;

    if (player.attackTimer > 0) player.attackTimer = Math.max(0, player.attackTimer - dt);

    const prevY = player.y;
    player.vy = Math.min(820, player.vy + GRAVITY * dt);
    player.x = Math.max(36, Math.min(2065, player.x + player.vx * dt));
    let nextY = prevY + player.vy * dt;
    let landed = false;
    if (player.vy >= 0) {
      for (const p of platforms) {
        if (player.x + 18 > p.x && player.x - 18 < p.x + p.w && prevY <= p.y + 10 && nextY >= p.y) {
          nextY = p.y;
          player.vy = 0;
          landed = true;
        }
      }
    }
    player.y = nextY;
    player.onGround = landed;
    if (player.y > 600) { player.x = 160; player.y = GROUND_Y; player.vy = 0; player.onGround = true; }

    // Choose sprite animation row cleanly
    if (player.attackTimer > 0) {
      player.anim.play(player.attackAnim, false);
    } else if (!player.onGround) {
      player.anim.play('jump', false);
    } else if (Math.abs(player.vx) > 20) {
      player.anim.play(player.mounted ? 'gallop' : 'run', false);
    } else {
      player.anim.play('idle', false);
    }
    player.anim.update(dt);
  }

  function drawParallaxLayer(key, speed, drawBottomY, targetH) {
    const entry = store.bg[key];
    if (!entry) return;
    const { img } = entry;
    const scale = targetH / img.height;
    const drawW = img.width * scale;
    const offset = -((cameraX * speed) % drawW);
    const startX = offset > 0 ? offset - drawW : offset;
    for (let x = startX; x < VIEW_W + drawW; x += drawW) {
      ctx.drawImage(img, x, drawBottomY - targetH, drawW + 1, targetH);
    }
  }

  function drawTilePlatform(p) {
    if (p.kind === 'wide' && store.tiles.plat_wide) {
      ctx.drawImage(store.tiles.plat_wide.img, p.x - 10, p.y - 8, p.w + 20, 74);
      return;
    }
    if (p.kind === 'small' && store.tiles.plat_small) {
      ctx.drawImage(store.tiles.plat_small.img, p.x - 10, p.y - 6, p.w + 20, 74);
      return;
    }
    const gLeft = store.tiles.ground_left && store.tiles.ground_left.img;
    const gMid = store.tiles.ground_mid && store.tiles.ground_mid.img;
    const gRight = store.tiles.ground_right && store.tiles.ground_right.img;
    const gFill = store.tiles.ground_fill && store.tiles.ground_fill.img;
    const tileW = 104;
    if (gFill) {
      for (let x = p.x; x < p.x + p.w; x += tileW) {
        const w = Math.min(tileW, p.x + p.w - x);
        ctx.drawImage(gFill, x, p.y + 42, w + 1, 90);
      }
    }
    for (let x = p.x; x < p.x + p.w; x += tileW) {
      const w = Math.min(tileW, p.x + p.w - x);
      const isLeft = x === p.x;
      const isRight = x + tileW >= p.x + p.w;
      const img = isLeft && gLeft ? gLeft : (isRight && gRight ? gRight : gMid);
      if (img) ctx.drawImage(img, x, p.y - 14, w + 1, 118);
    }
  }

  function drawEnemyAnim(e, dt) {
    if (e.kind === 'goliath') {
      if (e.aiState === 'ATTACK') e.anim.play('shield_slam', false);
      else if (Math.abs(e.vx) > 25) e.anim.play('charge', false);
      else e.anim.play('idle_walk', false);
    } else if (e.kind === 'bear') {
      if (e.aiState === 'ATTACK') e.anim.play('claw_attack', false);
      else if (!e.onGround) e.anim.play('leap', false);
      else if (Math.abs(e.vx) > 15) e.anim.play('run', false);
      else e.anim.play('idle', false);
    } else if (e.kind === 'lion') {
      if (e.aiState === 'ATTACK') e.anim.play('roar_bite', false);
      else if (!e.onGround) e.anim.play('pounce', false);
      else if (Math.abs(e.vx) > 15) e.anim.play('run', false);
      else e.anim.play('idle', false);
    } else if (e.kind === 'archer') {
      if (e.aiState === 'ATTACK') e.anim.play('aim_shoot', false);
      else e.anim.play('idle', false);
    } else if (e.kind === 'shield_guard') {
      if (e.aiState === 'ATTACK') e.anim.play('attack', false);
      else if (Math.abs(e.vx) > 15) e.anim.play('walk', false);
      else e.anim.play('idle', false);
    } else {
      if (e.aiState === 'ATTACK') e.anim.play('spear_attack', false);
      else if (!e.onGround) e.anim.play('jump', false);
      else if (Math.abs(e.vx) > 15) e.anim.play('walk', false);
      else e.anim.play('idle', false);
    }
    e.anim.update(dt);
  }

  function render() {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);

    // 1. 3-Layer Real 2K Parallax (0.1x sky, 0.3x ancient city, 0.6x Bethlehem hills)
    drawParallaxLayer('sky', 0.1, 340, 340);
    drawParallaxLayer('city', 0.3, GROUND_Y + 4, 240);
    drawParallaxLayer('hills', 0.6, GROUND_Y + 12, 220);

    ctx.save();
    ctx.translate(-cameraX, 0);

    // 2. Props behind characters
    for (const pr of props) {
      const entry = store.tiles[pr.tile];
      if (!entry) continue;
      const dw = entry.img.width * pr.scale;
      const dh = entry.img.height * pr.scale;
      ctx.drawImage(entry.img, pr.x - dw * 0.5, pr.y - dh + 6, dw, dh);
    }

    // 3. Tileset platforms & ground
    for (const p of platforms) drawTilePlatform(p);

    // 4. Floating collectibles
    for (const pk of pickups) {
      const entry = store.tiles[pk.tile];
      if (!entry) continue;
      const by = pk.y + Math.sin(worldTime * 3.8 + pk.phase) * 5;
      const size = pk.tile === 'pickup_shield' ? 42 : 34;
      ctx.drawImage(entry.img, pk.x - size * 0.5, by - size * 0.5, size, size);
    }

    // 5. Grazing Donkey NPC (visible when David is on foot)
    if (donkeyNpc && !player.mounted) {
      donkeyNpc.anim.draw(ctx, donkeyNpc.x, donkeyNpc.y, 1, 0.56);
    }

    // 6. Enemies & Player (bottom-center pivot, clean horizontal flip)
    for (const e of enemies) {
      e.anim.draw(ctx, e.x, e.y, e.facing, e.scale);
    }
    player.anim.draw(ctx, player.x, player.y, player.facing, player.mounted ? 0.56 : 0.60);

    // 7. Debug hitboxes & look-ahead ground sensors (F1)
    if (debugOn) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#52f09a';
      ctx.strokeRect(player.x - player.width * 0.5, player.y - player.height, player.width, player.height);
      ctx.fillStyle = '#52f09a';
      ctx.beginPath(); ctx.arc(player.x, player.y, 4, 0, Math.PI * 2); ctx.fill();

      for (const e of enemies) {
        ctx.strokeStyle = e.aiState === 'SEEK_DROP_EDGE' ? '#ffd954' : '#ff6452';
        ctx.strokeRect(e.x - e.width * 0.5, e.y - e.height, e.width, e.height);
        ctx.fillStyle = '#ffcf54';
        ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, Math.PI * 2); ctx.fill();
        // Sensor dot ahead of feet
        ctx.fillStyle = e.sensorGround ? '#52f09a' : '#ff4d4d';
        ctx.beginPath(); ctx.arc(e.sensorX, e.y + 4, 5, 0, Math.PI * 2); ctx.fill();
        ctx.font = '700 11px monospace';
        ctx.fillStyle = '#fff5df';
        ctx.textAlign = 'center';
        ctx.fillText(`${e.aiState} · ${e.anim.statusLabel()}`, e.x, e.y - e.height - 8);
      }
    }

    ctx.restore();

    if (debugOn && dom.debugBadge) {
      dom.debugBadge.textContent = `FPS: ${Math.round(fps)} | ${player.anim.statusLabel()} | x=${Math.round(player.x)} y=${Math.round(player.y)} | inimigos=${enemies.length}`;
    }
  }

  function tick(nowMs) {
    const dt = lastMs > 0 ? Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000)) : 1 / 60;
    lastMs = nowMs;
    worldTime += dt;
    fpsFrames += 1;
    fpsAccum += dt;
    if (fpsAccum >= 0.4) {
      fps = fpsFrames / fpsAccum;
      fpsFrames = 0;
      fpsAccum = 0;
    }

    updatePlayer(dt);
    if (donkeyNpc) donkeyNpc.anim.update(dt);
    for (const e of enemies) {
      stepEnemyAI(e, player, platforms, dt);
      drawEnemyAnim(e, dt);
    }

    const targetCam = Math.max(0, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W * 0.42));
    cameraX += (targetCam - cameraX) * Math.min(1, 7 * dt);

    render();
    requestAnimationFrame(tick);
  }

  function bindControls() {
    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') keys.left = true;
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') keys.right = true;
      if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        ev.preventDefault();
        if (player.onGround) {
          player.vy = player.mounted ? -680 : -615;
          player.onGround = false;
        }
        keys.jump = true;
      }
      if (ev.code === 'KeyJ' || ev.code === 'KeyZ') triggerAttack(false);
      if (ev.code === 'KeyK' || ev.code === 'KeyX') triggerAttack(true);
      if (ev.code === 'KeyM' && !ev.repeat) toggleMount();
      if (ev.code === 'F1') { ev.preventDefault(); toggleDebug(); }
    });
    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') keys.left = false;
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') keys.right = false;
      if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') keys.jump = false;
    });
    dom.canvas.addEventListener('pointerdown', () => triggerAttack(false));
    dom.btnMount.addEventListener('click', toggleMount);
    dom.btnBear.addEventListener('click', () => spawnNearPlayer('bear'));
    dom.btnLion.addEventListener('click', () => spawnNearPlayer('lion'));
    dom.btnGoliath.addEventListener('click', () => spawnNearPlayer('goliath'));
    dom.btnReset.addEventListener('click', resetEnemies);
    dom.btnDebug.addEventListener('click', toggleDebug);
  }

  async function init() {
    try {
      await store.loadAll('assets/manifest.json', (done, total, label) => {
        const pct = Math.round((done / total) * 100);
        if (dom.preFill) dom.preFill.style.width = `${pct}%`;
        if (dom.preText) dom.preText.textContent = `Carregando sprites e cenários (${done}/${total}): ${label}`;
      });
      player.anim = new SpriteAnimator(store, 'david_foot', 'idle');
      resetEnemies();
      bindControls();
      if (dom.preloader) dom.preloader.classList.add('is-hidden');
      requestAnimationFrame(tick);
    } catch (err) {
      if (dom.preText) dom.preText.textContent = `Erro no preloader: ${err.message}`;
    }
  }

  init();
})();
