// Classic IIFE bridge between Blood WebAssembly (1832-byte GameState) and Canvas/Web Audio.
// Supports fetch('game.wasm') with embedded base64 fallback for opaque/offline previews.

(() => {
  const { DesertAudio, DesertRenderer } = window.CaminhoDeserto;

  const EXPECTED_STATE_SIZE = 1832;
  const PHASE_READY = 0;
  const PHASE_PLAYING = 1;
  const PHASE_VICTORY = 2;

  const INPUT_LEFT = 1;
  const INPUT_RIGHT = 2;
  const INPUT_JUMP_HELD = 4;
  const INPUT_JUMP_PRESSED = 8;
  const INPUT_ATTACK_HELD = 16;
  const INPUT_ATTACK_PRESSED = 32;
  const INPUT_ATTACK_RELEASED = 64;

  const EVENT_JUMP = 1;
  const EVENT_LAND = 2;
  const EVENT_STEP = 4;
  const EVENT_SLASH = 8;
  const EVENT_CHARGE_READY = 16;
  const EVENT_SPECIAL = 32;
  const EVENT_HIT_ENEMY = 64;
  const EVENT_ENEMY_KO = 128;
  const EVENT_BLOCKED = 256;
  const EVENT_PLAYER_HIT = 512;
  const EVENT_ARMOR_BREAK = 1024;
  const EVENT_WATER = 2048;
  const EVENT_ALTAR = 4096;
  const EVENT_RESPAWN = 8192;
  const EVENT_VICTORY = 16384;

  const dom = {
    canvas: document.getElementById('game-canvas'),
    barHp: document.getElementById('bar-hp'),
    barArmor: document.getElementById('bar-armor'),
    barStamina: document.getElementById('bar-stamina'),
    barHpRole: document.getElementById('bar-hp-role'),
    barArmorRole: document.getElementById('bar-armor-role'),
    barStaminaRole: document.getElementById('bar-stamina-role'),
    altarToast: document.getElementById('altar-toast'),
    time: document.getElementById('time-display'),
    enemies: document.getElementById('enemies-display'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayVictory: document.getElementById('overlay-victory'),
    finalTime: document.getElementById('final-time'),
    finalDefeated: document.getElementById('final-defeated'),
    finalAltars: document.getElementById('final-altars'),
    touchControls: document.getElementById('touch-controls'),
    touchLeft: document.getElementById('touch-left'),
    touchRight: document.getElementById('touch-right'),
    touchJump: document.getElementById('touch-jump'),
    touchAttack: document.getElementById('touch-attack'),
    btnStart: document.getElementById('btn-start'),
    btnRetry: document.getElementById('btn-retry'),
    btnSound: document.getElementById('btn-sound'),
    btnRestart: document.getElementById('btn-restart'),
    liveStatus: document.getElementById('live-status'),
  };

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new DesertRenderer(dom.canvas, reducedMotionQuery.matches);
  const audio = new DesertAudio();

  const snapshot = {
    phase: PHASE_READY,
    elapsedTime: 0,
    worldTime: 0,
    cameraX: 0,
    defeatedCount: 0,
    totalEnemies: 0,
    respawnCount: 0,
    altarToastTimer: 0,
    goalX: 4020,
    goalY: 440,
    platformCount: 0,
    hazardCount: 0,
    altarCount: 0,
    waterCount: 0,
    enemyCount: 0,
    player: {
      x: 120, y: 440, vx: 0, vy: 0, facing: 1, onGround: 1,
      hp: 100, maxHp: 100, armor: 60, maxArmor: 60, stamina: 100, maxStamina: 100,
      invulnTimer: 0, hitFlash: 0, weaponKind: 0, attackState: 0, attackTimer: 0,
      chargeTime: 0, squashX: 1, squashY: 1, runCycle: 0,
    },
    platforms: Array.from({ length: 24 }, () => ({ x: 0, y: 0, w: 0, h: 0, kind: 0 })),
    hazards: Array.from({ length: 6 }, () => ({ active: 0, x: 0, y: 0, w: 0, h: 0 })),
    altars: Array.from({ length: 3 }, () => ({ active: 0, x: 0, y: 0, activated: 0, healUsed: 0, glow_timer: 0 })),
    waters: Array.from({ length: 10 }, () => ({ active: 0, x: 0, y: 0, bobPhase: 0 })),
    enemies: Array.from({ length: 12 }, () => ({
      active: 0, kind: 0, x: 0, y: 0, vx: 0, facing: -1, hp: 0, maxHp: 0, aiState: 0, hitFlash: 0,
    })),
    waves: Array.from({ length: 4 }, () => ({ active: 0, kind: 0, x: 0, y: 0, vx: 0, radius: 0 })),
  };

  let wasmExports = null;
  let statePtr = 0;
  let stateSize = 0;
  let memBuffer = null;
  let dv = null;

  const held = { left: false, right: false, jump: false, attack: false };
  let jumpQueued = false;
  let atkPressQueued = false;
  let atkReleaseQueued = false;
  let pendingStart = false;

  let rafId = 0;
  let lastMs = 0;
  let lastPhase = -1;
  let lastSecShown = -1;
  let lastDefeatedShown = -1;

  function refreshView() {
    if (wasmExports.memory.buffer !== memBuffer) {
      memBuffer = wasmExports.memory.buffer;
      dv = new DataView(memBuffer, statePtr, stateSize);
    }
  }

  function readSnapshot() {
    refreshView();
    snapshot.phase = dv.getUint32(0, true);
    snapshot.elapsedTime = dv.getFloat32(4, true);
    snapshot.worldTime = dv.getFloat32(8, true);
    snapshot.cameraX = dv.getFloat32(12, true);
    snapshot.defeatedCount = dv.getUint32(20, true);
    snapshot.totalEnemies = dv.getUint32(24, true);
    snapshot.respawnCount = dv.getUint32(28, true);
    snapshot.altarToastTimer = dv.getFloat32(32, true);
    snapshot.goalX = dv.getFloat32(36, true);
    snapshot.goalY = dv.getFloat32(40, true);
    snapshot.platformCount = dv.getUint32(44, true);
    snapshot.hazardCount = dv.getUint32(48, true);
    snapshot.altarCount = dv.getUint32(52, true);
    snapshot.waterCount = dv.getUint32(56, true);
    snapshot.enemyCount = dv.getUint32(60, true);

    const p = snapshot.player;
    p.x = dv.getFloat32(64, true);
    p.y = dv.getFloat32(68, true);
    p.vx = dv.getFloat32(72, true);
    p.vy = dv.getFloat32(76, true);
    p.facing = dv.getInt32(80, true);
    p.onGround = dv.getUint32(84, true);
    p.hp = dv.getInt32(96, true);
    p.maxHp = dv.getInt32(100, true);
    p.armor = dv.getInt32(104, true);
    p.maxArmor = dv.getInt32(108, true);
    p.stamina = dv.getFloat32(112, true);
    p.maxStamina = dv.getFloat32(116, true);
    p.invulnTimer = dv.getFloat32(120, true);
    p.hitFlash = dv.getFloat32(124, true);
    p.weaponKind = dv.getUint32(128, true);
    p.attackState = dv.getUint32(132, true);
    p.attackTimer = dv.getFloat32(136, true);
    p.chargeTime = dv.getFloat32(140, true);
    p.squashX = dv.getFloat32(148, true);
    p.squashY = dv.getFloat32(152, true);
    p.runCycle = dv.getFloat32(156, true);

    for (let i = 0; i < snapshot.platformCount; i += 1) {
      const b = 184 + i * 20;
      const o = snapshot.platforms[i];
      o.x = dv.getFloat32(b, true);
      o.y = dv.getFloat32(b + 4, true);
      o.w = dv.getFloat32(b + 8, true);
      o.h = dv.getFloat32(b + 12, true);
      o.kind = dv.getUint32(b + 16, true);
    }

    for (let i = 0; i < snapshot.hazardCount; i += 1) {
      const b = 664 + i * 20;
      const o = snapshot.hazards[i];
      o.active = dv.getUint32(b, true);
      o.x = dv.getFloat32(b + 4, true);
      o.y = dv.getFloat32(b + 8, true);
      o.w = dv.getFloat32(b + 12, true);
      o.h = dv.getFloat32(b + 16, true);
    }

    for (let i = 0; i < snapshot.altarCount; i += 1) {
      const b = 784 + i * 24;
      const o = snapshot.altars[i];
      o.active = dv.getUint32(b, true);
      o.x = dv.getFloat32(b + 4, true);
      o.y = dv.getFloat32(b + 8, true);
      o.activated = dv.getUint32(b + 12, true);
      o.healUsed = dv.getUint32(b + 16, true);
      o.glow_timer = dv.getFloat32(b + 20, true);
    }

    for (let i = 0; i < snapshot.waterCount; i += 1) {
      const b = 856 + i * 16;
      const o = snapshot.waters[i];
      o.active = dv.getUint32(b, true);
      o.x = dv.getFloat32(b + 4, true);
      o.y = dv.getFloat32(b + 8, true);
      o.bobPhase = dv.getFloat32(b + 12, true);
    }

    for (let i = 0; i < snapshot.enemyCount; i += 1) {
      const b = 1016 + i * 56;
      const o = snapshot.enemies[i];
      o.active = dv.getUint32(b, true);
      o.kind = dv.getUint32(b + 4, true);
      o.x = dv.getFloat32(b + 8, true);
      o.y = dv.getFloat32(b + 12, true);
      o.vx = dv.getFloat32(b + 16, true);
      o.facing = dv.getInt32(b + 20, true);
      o.hp = dv.getInt32(b + 32, true);
      o.maxHp = dv.getInt32(b + 36, true);
      o.aiState = dv.getUint32(b + 40, true);
      o.hitFlash = dv.getFloat32(b + 48, true);
    }

    for (let i = 0; i < 4; i += 1) {
      const b = 1688 + i * 36;
      const o = snapshot.waves[i];
      o.active = dv.getUint32(b, true);
      o.kind = dv.getUint32(b + 4, true);
      o.x = dv.getFloat32(b + 8, true);
      o.y = dv.getFloat32(b + 12, true);
      o.vx = dv.getFloat32(b + 16, true);
      o.radius = dv.getFloat32(b + 20, true);
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function announce(msg) {
    dom.liveStatus.textContent = '';
    requestAnimationFrame(() => {
      dom.liveStatus.textContent = msg;
    });
  }

  function toggleOverlay(el, show) {
    el.classList.toggle('is-visible', show);
    el.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function syncSoundButton() {
    const on = !audio.isMuted();
    dom.btnSound.setAttribute('aria-pressed', on ? 'true' : 'false');
    dom.btnSound.setAttribute('aria-label', on ? 'Desativar som' : 'Ativar som');
  }

  function syncHud() {
    const p = snapshot.player;
    const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
    const armorRatio = Math.max(0, Math.min(1, p.armor / Math.max(1, p.maxArmor)));
    const staminaRatio = Math.max(0, Math.min(1, p.stamina / Math.max(1, p.maxStamina)));

    dom.barHp.style.transform = `scaleX(${hpRatio.toFixed(3)})`;
    dom.barArmor.style.transform = `scaleX(${armorRatio.toFixed(3)})`;
    dom.barStamina.style.transform = `scaleX(${staminaRatio.toFixed(3)})`;
    dom.barStamina.classList.toggle('is-charged', p.attackState === 2 && p.chargeTime >= 0.38 && p.stamina >= 32);

    dom.barHpRole.setAttribute('aria-valuenow', String(p.hp));
    dom.barArmorRole.setAttribute('aria-valuenow', String(p.armor));
    dom.barStaminaRole.setAttribute('aria-valuenow', String(Math.round(p.stamina)));

    const sec = Math.floor(snapshot.elapsedTime);
    if (sec !== lastSecShown) {
      lastSecShown = sec;
      dom.time.textContent = formatTime(sec);
    }
    if (snapshot.defeatedCount !== lastDefeatedShown) {
      lastDefeatedShown = snapshot.defeatedCount;
      dom.enemies.textContent = `${snapshot.defeatedCount} / ${snapshot.totalEnemies}`;
    }

    const showToast = snapshot.phase === PHASE_PLAYING && snapshot.altarToastTimer > 0;
    dom.altarToast.classList.toggle('is-visible', showToast);
    dom.altarToast.setAttribute('aria-hidden', showToast ? 'false' : 'true');

    if (snapshot.phase !== lastPhase) {
      lastPhase = snapshot.phase;
      toggleOverlay(dom.overlayTitle, snapshot.phase === PHASE_READY);
      toggleOverlay(dom.overlayVictory, snapshot.phase === PHASE_VICTORY);
      dom.touchControls.classList.toggle('is-active', snapshot.phase === PHASE_PLAYING);

      if (snapshot.phase === PHASE_VICTORY) {
        let lit = 0;
        for (let i = 0; i < snapshot.altarCount; i += 1) {
          if (snapshot.altars[i].activated === 1) lit += 1;
        }
        dom.finalTime.textContent = formatTime(snapshot.elapsedTime);
        dom.finalDefeated.textContent = `${snapshot.defeatedCount} / ${snapshot.totalEnemies}`;
        dom.finalAltars.textContent = `${lit} / ${snapshot.altarCount}`;
        dom.btnRetry.focus({ preventScroll: true });
        announce(`Acampamento alcançado em ${formatTime(snapshot.elapsedTime)}.`);
      }
    }
  }

  function handleEvents(ev) {
    if (ev === 0) return;
    const p = snapshot.player;
    if (ev & EVENT_JUMP) { renderer.puffSand(p.x, p.y, 6); audio.playJump(); }
    if (ev & EVENT_LAND) { renderer.puffSand(p.x, p.y, 8); audio.playLand(); }
    if (ev & EVENT_STEP) { renderer.puffSand(p.x, p.y, 2); audio.playStep(); }
    if (ev & EVENT_SLASH) { audio.playSlash(); }
    if (ev & EVENT_CHARGE_READY) {
      renderer.burst(p.x, p.y - 30, 10, '#fff0b3', '#f1c475', 90, 2.5, -20);
      audio.playChargeReady();
    }
    if (ev & EVENT_SPECIAL) {
      renderer.burst(p.x + p.facing * 26, p.y - 28, 16, '#fff3be', '#f2b857', 165, 3.8, 20);
      renderer.shake(5.5, 0.24);
      audio.playSpecial();
    }
    if (ev & EVENT_BLOCKED) {
      renderer.burst(p.x + p.facing * 42, p.y - 32, 10, '#fff3cd', '#d89b4f', 150, 2.5, 160);
      renderer.shake(3.0, 0.12);
      audio.playBlocked();
    }
    if (ev & EVENT_HIT_ENEMY) {
      renderer.burst(p.x + p.facing * 44, p.y - 30, 10, '#ffd89a', '#cc5c34', 140, 3.2, 140);
      renderer.shake(3.5, 0.14);
      audio.playHitEnemy();
    }
    if (ev & EVENT_ENEMY_KO) { audio.playEnemyKo(); }
    if (ev & EVENT_PLAYER_HIT) {
      renderer.burst(p.x, p.y - 28, 12, '#f0826a', '#f2c780', 145, 3.4, 150);
      renderer.shake(6.0, 0.24);
      audio.playPlayerHit();
    }
    if (ev & EVENT_ARMOR_BREAK) {
      renderer.burst(p.x, p.y - 30, 18, '#ffe08a', '#b67d39', 200, 4.0, 220);
      audio.playArmorBreak();
      announce('Armadura quebrada. Cuidado com a saúde.');
    }
    if (ev & EVENT_WATER) {
      renderer.burst(p.x, p.y - 28, 14, '#bceff5', '#489fb0', 110, 3.0, 40);
      audio.playWater();
    }
    if (ev & EVENT_ALTAR) {
      renderer.burst(p.x, p.y - 36, 22, '#fff0b3', '#f2934b', 145, 3.8, -35);
      audio.playAltar();
      announce('Altar ativado. Ponto salvo e saúde recuperada.');
    }
    if (ev & EVENT_RESPAWN) {
      renderer.burst(p.x, p.y - 26, 16, '#ffe69a', '#e8b574', 120, 3.4, 30);
      audio.playRespawn();
      announce('Davi retornou ao último altar.');
    }
    if (ev & EVENT_VICTORY) {
      renderer.burst(p.x, p.y - 40, 28, '#fff0b3', '#f2b857', 175, 4.0, -25);
      audio.playVictory();
    }
  }

  function startNewRun() {
    audio.unlock();
    if (document.activeElement === dom.btnStart || document.activeElement === dom.btnRetry) {
      document.activeElement.blur();
    }
    if (!wasmExports) {
      pendingStart = true;
      return;
    }
    pendingStart = false;
    held.left = false;
    held.right = false;
    held.jump = false;
    held.attack = false;
    jumpQueued = false;
    atkPressQueued = false;
    atkReleaseQueued = false;
    lastSecShown = -1;
    lastDefeatedShown = -1;
    wasmExports.game_start(statePtr);
    readSnapshot();
    syncHud();
    resumeLoop();
  }

  function tick(nowMs) {
    if (document.hidden) {
      rafId = 0;
      return;
    }

    const rawDt = lastMs === 0 ? 1 / 60 : (nowMs - lastMs) / 1000;
    lastMs = nowMs;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    let flags = 0;
    if (held.left) flags |= INPUT_LEFT;
    if (held.right) flags |= INPUT_RIGHT;
    if (held.jump) flags |= INPUT_JUMP_HELD;
    if (jumpQueued) flags |= INPUT_JUMP_PRESSED;
    if (held.attack) flags |= INPUT_ATTACK_HELD;
    if (atkPressQueued) flags |= INPUT_ATTACK_PRESSED;
    if (atkReleaseQueued) flags |= INPUT_ATTACK_RELEASED;

    jumpQueued = false;
    atkPressQueued = false;
    atkReleaseQueued = false;

    const events = wasmExports.game_step(statePtr, dt, flags) >>> 0;
    readSnapshot();
    handleEvents(events);
    renderer.updateEffects(dt, snapshot);
    renderer.render(snapshot);
    syncHud();

    rafId = requestAnimationFrame(tick);
  }

  function resumeLoop() {
    if (rafId !== 0 || !wasmExports) return;
    lastMs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function bindTouch(btn, onDown, onUp) {
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      audio.unlock();
      btn.classList.add('is-pressed');
      onDown();
    });
    const end = (ev) => {
      if (ev) ev.preventDefault();
      btn.classList.remove('is-pressed');
      onUp();
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('pointerleave', end);
  }

  function bindEvents() {
    window.addEventListener('resize', () => {
      renderer.resize();
      if (wasmExports) renderer.render(snapshot);
    });

    reducedMotionQuery.addEventListener('change', (ev) => {
      renderer.setReducedMotion(ev.matches);
    });

    document.addEventListener('visibilitychange', () => {
      audio.setPaused(document.hidden);
      if (!document.hidden) resumeLoop();
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
        held.left = true;
      } else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
        held.right = true;
      } else if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        if (document.activeElement?.tagName === 'BUTTON' && ev.code === 'Space') return;
        ev.preventDefault();
        audio.unlock();
        if (!ev.repeat) jumpQueued = true;
        held.jump = true;
      } else if (ev.code === 'KeyJ' || ev.code === 'KeyZ') {
        ev.preventDefault();
        audio.unlock();
        if (!ev.repeat && !held.attack) atkPressQueued = true;
        held.attack = true;
      } else if (ev.code === 'KeyR' && !ev.repeat) {
        startNewRun();
      } else if (ev.code === 'KeyM' && !ev.repeat) {
        audio.unlock();
        audio.setMuted(!audio.isMuted());
        syncSoundButton();
      }
    });

    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
        held.left = false;
      } else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
        held.right = false;
      } else if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        held.jump = false;
      } else if (ev.code === 'KeyJ' || ev.code === 'KeyZ') {
        held.attack = false;
        atkReleaseQueued = true;
      }
    });

    dom.canvas.addEventListener('pointerdown', (ev) => {
      if (snapshot.phase !== PHASE_PLAYING || ev.pointerType === 'touch') return;
      if (ev.button !== 0) return;
      audio.unlock();
      if (!held.attack) atkPressQueued = true;
      held.attack = true;
    });
    window.addEventListener('pointerup', (ev) => {
      if (ev.pointerType === 'touch') return;
      if (held.attack) {
        held.attack = false;
        atkReleaseQueued = true;
      }
    });

    bindTouch(dom.touchLeft, () => { held.left = true; }, () => { held.left = false; });
    bindTouch(dom.touchRight, () => { held.right = true; }, () => { held.right = false; });
    bindTouch(
      dom.touchJump,
      () => { held.jump = true; jumpQueued = true; },
      () => { held.jump = false; }
    );
    bindTouch(
      dom.touchAttack,
      () => { if (!held.attack) atkPressQueued = true; held.attack = true; },
      () => { if (held.attack) { held.attack = false; atkReleaseQueued = true; } }
    );

    dom.btnStart.addEventListener('click', () => { dom.btnStart.blur(); startNewRun(); });
    dom.btnRetry.addEventListener('click', () => { dom.btnRetry.blur(); startNewRun(); });
    dom.btnRestart.addEventListener('click', () => { dom.btnRestart.blur(); startNewRun(); });
    dom.btnSound.addEventListener('click', (ev) => {
      if (ev.detail > 0) dom.btnSound.blur();
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      syncSoundButton();
    });
  }

  function decodeWasmBase64(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function loadWasm() {
    const embedded = window.CaminhoDeserto && window.CaminhoDeserto.WASM_B64;
    if (embedded && typeof fetch !== 'function') {
      const res = await WebAssembly.instantiate(decodeWasmBase64(embedded), {});
      return res.instance.exports;
    }

    try {
      const response = await fetch('game.wasm');
      if (!response.ok) throw new Error(`HTTP ${response.status} ao carregar game.wasm`);
      let result;
      if (typeof WebAssembly.instantiateStreaming === 'function') {
        try {
          result = await WebAssembly.instantiateStreaming(response.clone(), {});
        } catch {
          result = await WebAssembly.instantiate(await response.arrayBuffer(), {});
        }
      } else {
        result = await WebAssembly.instantiate(await response.arrayBuffer(), {});
      }
      return result.instance.exports;
    } catch (err) {
      if (embedded) {
        const res = await WebAssembly.instantiate(decodeWasmBase64(embedded), {});
        return res.instance.exports;
      }
      throw err;
    }
  }

  async function init() {
    syncSoundButton();
    bindEvents();

    try {
      wasmExports = await loadWasm();
      if (typeof wasmExports.__wasm_call_ctors === 'function') {
        wasmExports.__wasm_call_ctors();
      }
      stateSize = wasmExports.game_state_size() >>> 0;
      if (stateSize !== EXPECTED_STATE_SIZE) {
        throw new Error(`Tamanho inesperado de GameState: ${stateSize}`);
      }
      statePtr = wasmExports.blood_alloc(stateSize, 8) >>> 0;
      if (statePtr === 0) throw new Error('Falha ao alocar estado WASM');

      new Uint8Array(wasmExports.memory.buffer, statePtr, stateSize).fill(0);
      wasmExports.game_init(statePtr);

      readSnapshot();
      syncHud();
      renderer.render(snapshot);
      resumeLoop();

      if (pendingStart) startNewRun();
    } catch (err) {
      console.error('Erro ao iniciar Caminho do Deserto:', err);
      dom.overlayTitle.querySelector('.game-subtitle').textContent =
        'Não foi possível carregar o módulo WebAssembly.';
      dom.btnStart.disabled = true;
    }
  }

  init();
})();
