// Classic IIFE bridge between Blood WebAssembly (4272-byte GameState), Canvas 2D Chibi renderer,
// Web Audio, RPG Dialogue Controller, Biblical Scroll Campaign Flow, and Pause System.

(() => {
  const {
    DesertAudio,
    DesertRenderer,
    DialogueController,
    PORTRAIT_SVGS,
    STAGE_DIALOGUES,
    CampaignFlow,
  } = window.CaminhoDeserto;

  const EXPECTED_STATE_SIZE = 4916;
  const WASM_URL = 'game.wasm?v=0.8.1-4916';

  const PHASE_READY = 0;
  const PHASE_PLAYING = 1;
  const PHASE_VICTORY = 2;

  const STAGE_BETHLEHEM = 1;
  const STAGE_CAMEL = 2;
  const STAGE_VALLEY = 3;

  const WEAPON_STAFF = 0;
  const WEAPON_SLING = 1;
  const WEAPON_SWORD = 2;

  const INPUT_LEFT = 1;
  const INPUT_RIGHT = 2;
  const INPUT_JUMP_HELD = 4;
  const INPUT_JUMP_PRESSED = 8;
  const INPUT_ATTACK_HELD = 16;
  const INPUT_ATTACK_PRESSED = 32;
  const INPUT_ATTACK_RELEASED = 64;
  const INPUT_SWITCH_WEAPON = 128;
  const INPUT_INTERACT = 256;
  const INPUT_SPECIAL = 512;
  const INPUT_PRAY = 1024;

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
  const EVENT_SLING = 32768;
  const EVENT_ANOINTED_STONE = 65536;
  const EVENT_WEAPON_SWITCH = 131072;
  const EVENT_BOSS_STUN = 262144;
  const EVENT_BOSS_SLAM = 524288;
  const EVENT_MOUNT_CAMEL = 1048576;
  const EVENT_OASIS_DRINK = 2097152;
  const EVENT_CAMEL_STEP = 4194304;
  const EVENT_ARMOR_PICKUP = 8388608;
  const EVENT_SMOOTH_STONE = 16777216;
  const EVENT_BOSS_PHASE = 33554432;
  const EVENT_SPEAR_EMBED = 67108864;
  const EVENT_BOSS_KNEEL = 134217728;
  const EVENT_SWORD_UNLOCK = 268435456;
  const EVENT_ALTAR_IGNITE_PILLAR = 536870912;
  const EVENT_SPECIAL_FAIL = 1073741824;

  const AI_STAGGER = 4;
  const AI_BOSS_KNEEL = 8;

  const CAMEL_ACT_LABELS = {
    1: 'Etapa 1/3 · Estrada de Belém',
    2: 'Etapa 2/3 · Desfiladeiro',
    3: 'Etapa 3/3 · Chegada sob Cerco',
  };

  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  const dom = {
    frame: document.getElementById('game-frame'),
    canvas: document.getElementById('game-canvas'),
    barHp: document.getElementById('bar-hp'),
    barArmor: document.getElementById('bar-armor'),
    barStamina: document.getElementById('bar-stamina'),
    barHpRole: document.getElementById('bar-hp-role'),
    barArmorRole: document.getElementById('bar-armor-role'),
    barStaminaRole: document.getElementById('bar-stamina-role'),
    btnWeapon: document.getElementById('btn-weapon'),
    weaponLabel: document.getElementById('weapon-label'),
    stonesPill: document.getElementById('stones-pill'),
    stonesCount: document.getElementById('stones-count'),
    camelActBadge: document.getElementById('camel-act-badge'),
    altarToast: document.getElementById('altar-toast'),
    time: document.getElementById('time-display'),
    enemies: document.getElementById('enemies-display'),
    bossHud: document.getElementById('boss-hud'),
    bossName: document.getElementById('boss-name'),
    bossFill: document.getElementById('boss-fill'),
    bossStun: document.getElementById('boss-stun-badge'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayDialogue: document.getElementById('overlay-dialogue'),
    dlgPortraitLeft: document.getElementById('dlg-portrait-left'),
    dlgPortraitRight: document.getElementById('dlg-portrait-right'),
    dlgBox: document.getElementById('dlg-box'),
    dlgSpeaker: document.getElementById('dlg-speaker'),
    dlgProgress: document.getElementById('dlg-progress'),
    dlgText: document.getElementById('dlg-text'),
    dlgHint: document.getElementById('dlg-hint'),
    btnDlgSkip: document.getElementById('btn-dlg-skip'),
    overlayScroll: document.getElementById('overlay-scroll'),
    scrollStageTag: document.getElementById('scroll-stage-tag'),
    scrollTitle: document.getElementById('scroll-title'),
    scrollVerse: document.getElementById('scroll-verse'),
    scrollRef: document.getElementById('scroll-ref'),
    scrollStats: document.getElementById('scroll-stats'),
    finalTime: document.getElementById('final-time'),
    finalDefeated: document.getElementById('final-defeated'),
    finalAltars: document.getElementById('final-altars'),
    btnScrollPrimary: document.getElementById('btn-scroll-primary'),
    btnScrollReplay: document.getElementById('btn-scroll-replay'),
    overlayPause: document.getElementById('overlay-pause'),
    pauseStageLabel: document.getElementById('pause-stage-label'),
    btnPauseResume: document.getElementById('btn-pause-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseMenu: document.getElementById('btn-pause-menu'),
    btnPause: document.getElementById('btn-pause'),
    btnStage1: document.getElementById('btn-stage-1'),
    btnStage2: document.getElementById('btn-stage-2'),
    btnStage3: document.getElementById('btn-stage-3'),
    btnRotateFs: document.getElementById('btn-rotate-fs'),
    touchControls: document.getElementById('touch-controls'),
    touchDpad: document.getElementById('touch-dpad'),
    touchLeft: document.getElementById('touch-left'),
    touchRight: document.getElementById('touch-right'),
    touchWeapon: document.getElementById('touch-weapon'),
    touchSpecial: document.getElementById('touch-special'),
    touchJump: document.getElementById('touch-jump'),
    touchAttack: document.getElementById('touch-attack'),
    touchInteract: document.getElementById('touch-interact'),
    btnStart: document.getElementById('btn-start'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnSound: document.getElementById('btn-sound'),
    btnRestart: document.getElementById('btn-restart'),
    liveStatus: document.getElementById('live-status'),
  };

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let renderer = null;
  const audio = new DesertAudio();
  const dialogue = new DialogueController();
  const flow = new CampaignFlow();

  const snapshot = {
    phase: PHASE_READY,
    elapsedTime: 0,
    worldTime: 0,
    cameraX: 0,
    defeatedCount: 0,
    totalEnemies: 0,
    respawnCount: 0,
    altarToastTimer: 0,
    goalX: 8520,
    goalY: 440,
    platformCount: 0,
    hazardCount: 0,
    altarCount: 0,
    waterCount: 0,
    enemyCount: 0,
    stageId: STAGE_BETHLEHEM,
    bossIndex: -1,
    bossActive: 0,
    arenaLockX: 0,
    oasisX: 0,
    oasisUsed: 0,
    camelX: 0,
    camelAct: 0,
    spearPlatIdx: -1,
    spearPlatTimer: 0,
    creekX: 0,
    bossPhase: 0,
    prayTimer: 0,
    prayAltarIdx: -1,
    nearAltarIdx: -1,
    firePillarTimer: 0,
    firePillarX: 0,
    embeddedSpear: { active: 0, x: 0, y: 0, dir: -1, timer: 0 },
    goliathForeheadOpen: 0,
    goliathIsStunned: 0,
    lastDamage: { value: 0, x: 0, y: 0, flags: 0 },
    player: {
      x: 120, y: 440, vx: 0, vy: 0, facing: 1, onGround: 1,
      hp: 100, maxHp: 100, armor: 60, maxArmor: 60, stamina: 100, maxStamina: 100,
      invulnTimer: 0, hitFlash: 0, weaponKind: 0, equipped_weapon: 'STAFF',
      attackState: 0, attackTimer: 0,
      chargeTime: 0, squashX: 1, squashY: 1, runCycle: 0,
      mounted: 0, gallopCycle: 0, mountAnim: 0,
      smoothStones: 0, swordUnlocked: 0, creekCollected: 0,
      deathState: 0, deathTimer: 0, chargeRatio: 0,
    },
    platforms: Array.from({ length: 56 }, () => ({ x: 0, y: 0, w: 0, h: 0, kind: 0 })),
    hazards: Array.from({ length: 12 }, () => ({ active: 0, x: 0, y: 0, w: 0, h: 0 })),
    altars: Array.from({ length: 3 }, () => ({ active: 0, x: 0, y: 0, activated: 0, healUsed: 0, glowTimer: 0 })),
    waters: Array.from({ length: 18 }, () => ({ active: 0, kind: 0, x: 0, y: 0, bobPhase: 0 })),
    enemies: Array.from({ length: 22 }, () => ({
      active: 0, kind: 0, x: 0, y: 0, vx: 0, vy: 0, onGround: 1, facing: -1,
      hp: 0, maxHp: 0, aiState: 0, hitFlash: 0, bossPhase: 0,
      deathState: 0, deathTimer: 0, hpBarTimer: 0,
    })),
    waves: Array.from({ length: 16 }, () => ({ active: 0, kind: 0, x: 0, y: 0, vx: 0, vy: 0, radius: 0, travelDist: 0, flatRange: 0 })),
  };

  const keysHeld = { left: false, right: false, jump: false, attack: false };
  const touchHeld = { left: false, right: false, jump: false, attack: false };
  let jumpPressedQueued = false;
  let attackPressedQueued = false;
  let attackReleasedQueued = false;
  let switchWeaponQueued = false;
  let interactQueued = false;
  let specialQueued = false;
  let prayQueued = false;
  let pointerAttacking = false;

  let wasmExports = null;
  let wasmMemory = null;
  let statePtr = 0;
  let selectedStage = STAGE_BETHLEHEM;
  let rafId = 0;
  let lastMs = 0;
  let lastHudKey = '';
  let lastPortraitKey = '';
  let toastText = 'Altar Ativado';
  let customToastTimer = 0;

  function announce(msg) {
    if (dom.liveStatus) dom.liveStatus.textContent = msg;
  }

  function showCustomToast(msg, seconds) {
    toastText = msg;
    customToastTimer = seconds || 2.4;
    if (dom.altarToast) {
      dom.altarToast.textContent = toastText;
      dom.altarToast.classList.add('is-visible');
      dom.altarToast.setAttribute('aria-hidden', 'false');
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function clearInputs() {
    const wasAtk = keysHeld.attack || touchHeld.attack || pointerAttacking;
    keysHeld.left = false;
    keysHeld.right = false;
    keysHeld.jump = false;
    keysHeld.attack = false;
    touchHeld.left = false;
    touchHeld.right = false;
    touchHeld.jump = false;
    touchHeld.attack = false;
    jumpPressedQueued = false;
    attackPressedQueued = false;
    attackReleasedQueued = wasAtk;
    switchWeaponQueued = false;
    interactQueued = false;
    specialQueued = false;
    prayQueued = false;
    pointerAttacking = false;
    [dom.touchLeft, dom.touchRight, dom.touchJump, dom.touchAttack, dom.touchSpecial].forEach((el) => {
      if (el) el.classList.remove('is-pressed');
    });
  }

  function buildInputMask() {
    let mask = 0;
    if (keysHeld.left || touchHeld.left) mask |= INPUT_LEFT;
    if (keysHeld.right || touchHeld.right) mask |= INPUT_RIGHT;
    if (keysHeld.jump || touchHeld.jump) mask |= INPUT_JUMP_HELD;
    if (jumpPressedQueued) mask |= INPUT_JUMP_PRESSED;
    if (keysHeld.attack || touchHeld.attack || pointerAttacking) mask |= INPUT_ATTACK_HELD;
    if (attackPressedQueued) mask |= INPUT_ATTACK_PRESSED;
    if (attackReleasedQueued) mask |= INPUT_ATTACK_RELEASED;
    if (switchWeaponQueued) mask |= INPUT_SWITCH_WEAPON;
    if (interactQueued) mask |= INPUT_INTERACT;
    if (specialQueued) mask |= INPUT_SPECIAL;
    if (prayQueued) mask |= INPUT_PRAY;
    jumpPressedQueued = false;
    attackPressedQueued = false;
    attackReleasedQueued = false;
    switchWeaponQueued = false;
    interactQueued = false;
    specialQueued = false;
    prayQueued = false;
    return mask;
  }

  function validateWasmExports(exports) {
    if (!exports || typeof exports.game_state_size !== 'function' || typeof exports.game_step !== 'function') {
      throw new Error('Exportações WASM incompletas.');
    }
    const size = exports.game_state_size();
    if (size !== EXPECTED_STATE_SIZE) {
      throw new Error(`Tamanho de estado inesperado: ${size} (esperado ${EXPECTED_STATE_SIZE}).`);
    }
  }

  function decodeBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function loadWasm() {
    try {
      const resp = await fetch(WASM_URL, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = await resp.arrayBuffer();
      const res = await WebAssembly.instantiate(buf, {});
      validateWasmExports(res.instance.exports);
      return res.instance.exports;
    } catch (err) {
      if (!window.CaminhoDeserto.WASM_B64) throw err;
      const bytes = decodeBase64(window.CaminhoDeserto.WASM_B64);
      const res = await WebAssembly.instantiate(bytes.buffer, {});
      validateWasmExports(res.instance.exports);
      return res.instance.exports;
    }
  }

  function allocateState(exports) {
    wasmMemory = exports.memory;
    const minBytes = EXPECTED_STATE_SIZE + 4096;
    if (wasmMemory.buffer.byteLength < minBytes) {
      wasmMemory.grow(1);
    }
    statePtr = 1024;
    if (typeof exports.__heap_base === 'object' && exports.__heap_base.value) {
      statePtr = Math.ceil(exports.__heap_base.value / 16) * 16;
    } else if (typeof exports.__heap_base === 'number') {
      statePtr = Math.ceil(exports.__heap_base / 16) * 16;
    }
    while (statePtr + EXPECTED_STATE_SIZE > wasmMemory.buffer.byteLength) {
      wasmMemory.grow(1);
    }
    new Uint8Array(wasmMemory.buffer, statePtr, EXPECTED_STATE_SIZE).fill(0);
    exports.game_init(statePtr);
  }

  function readSnapshot() {
    if (!wasmMemory) return;
    const dv = new DataView(wasmMemory.buffer, statePtr, EXPECTED_STATE_SIZE);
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
    snapshot.stageId = dv.getUint32(64, true);
    snapshot.bossIndex = dv.getInt32(68, true);
    snapshot.bossActive = dv.getUint32(72, true);
    snapshot.arenaLockX = dv.getFloat32(76, true);
    snapshot.oasisX = dv.getFloat32(80, true);
    snapshot.oasisUsed = dv.getUint32(84, true);
    snapshot.camelX = dv.getFloat32(88, true);
    snapshot.camelAct = dv.getUint32(92, true);
    snapshot.spearPlatIdx = dv.getInt32(96, true);
    snapshot.spearPlatTimer = dv.getFloat32(100, true);
    snapshot.creekX = dv.getFloat32(104, true);
    snapshot.bossPhase = dv.getUint32(108, true);

    const p = snapshot.player;
    p.x = dv.getFloat32(112, true);
    p.y = dv.getFloat32(116, true);
    p.vx = dv.getFloat32(120, true);
    p.vy = dv.getFloat32(124, true);
    p.facing = dv.getInt32(128, true);
    p.onGround = dv.getUint32(132, true);
    p.hp = dv.getInt32(144, true);
    p.maxHp = dv.getInt32(148, true);
    p.armor = dv.getInt32(152, true);
    p.maxArmor = dv.getInt32(156, true);
    p.stamina = dv.getFloat32(160, true);
    p.maxStamina = dv.getFloat32(164, true);
    p.invulnTimer = dv.getFloat32(168, true);
    p.hitFlash = dv.getFloat32(172, true);
    p.weaponKind = dv.getUint32(176, true);
    p.equipped_weapon = p.weaponKind === WEAPON_SLING ? 'SLING' : p.weaponKind === WEAPON_SWORD ? 'SWORD' : 'STAFF';
    p.attackState = dv.getUint32(180, true);
    p.attackTimer = dv.getFloat32(184, true);
    p.chargeTime = dv.getFloat32(188, true);
    p.squashX = dv.getFloat32(196, true);
    p.squashY = dv.getFloat32(200, true);
    p.runCycle = dv.getFloat32(204, true);
    p.mounted = dv.getUint32(232, true);
    p.gallopCycle = dv.getFloat32(236, true);
    p.mountAnim = dv.getFloat32(240, true);
    p.smoothStones = dv.getUint32(244, true);
    p.swordUnlocked = dv.getUint32(248, true);
    p.creekCollected = dv.getUint32(252, true);
    p.deathState = dv.getUint32(256, true);
    p.deathTimer = dv.getFloat32(260, true);
    p.chargeRatio = dv.getFloat32(264, true);

    for (let i = 0; i < snapshot.platformCount; i++) {
      const o = 268 + i * 20;
      const pl = snapshot.platforms[i];
      pl.x = dv.getFloat32(o, true);
      pl.y = dv.getFloat32(o + 4, true);
      pl.w = dv.getFloat32(o + 8, true);
      pl.h = dv.getFloat32(o + 12, true);
      pl.kind = dv.getUint32(o + 16, true);
    }
    for (let i = 0; i < snapshot.hazardCount; i++) {
      const o = 1388 + i * 20;
      const hz = snapshot.hazards[i];
      hz.active = dv.getUint32(o, true);
      hz.x = dv.getFloat32(o + 4, true);
      hz.y = dv.getFloat32(o + 8, true);
      hz.w = dv.getFloat32(o + 12, true);
      hz.h = dv.getFloat32(o + 16, true);
    }
    for (let i = 0; i < snapshot.altarCount; i++) {
      const o = 1628 + i * 24;
      const a = snapshot.altars[i];
      a.active = dv.getUint32(o, true);
      a.x = dv.getFloat32(o + 4, true);
      a.y = dv.getFloat32(o + 8, true);
      a.activated = dv.getUint32(o + 12, true);
      a.healUsed = dv.getUint32(o + 16, true);
      a.glowTimer = dv.getFloat32(o + 20, true);
    }
    for (let i = 0; i < snapshot.waterCount; i++) {
      const o = 1700 + i * 20;
      const w = snapshot.waters[i];
      w.active = dv.getUint32(o, true);
      w.kind = dv.getUint32(o + 4, true);
      w.x = dv.getFloat32(o + 8, true);
      w.y = dv.getFloat32(o + 12, true);
      w.bobPhase = dv.getFloat32(o + 16, true);
    }
    for (let i = 0; i < snapshot.enemyCount; i++) {
      const o = 2060 + i * 92;
      const e = snapshot.enemies[i];
      e.active = dv.getUint32(o, true);
      e.kind = dv.getUint32(o + 4, true);
      e.x = dv.getFloat32(o + 8, true);
      e.y = dv.getFloat32(o + 12, true);
      e.vx = dv.getFloat32(o + 16, true);
      e.vy = dv.getFloat32(o + 20, true);
      e.onGround = dv.getUint32(o + 24, true);
      e.facing = dv.getInt32(o + 28, true);
      e.hp = dv.getInt32(o + 40, true);
      e.maxHp = dv.getInt32(o + 44, true);
      e.aiState = dv.getUint32(o + 48, true);
      e.hitFlash = dv.getFloat32(o + 56, true);
      e.bossPhase = dv.getUint32(o + 68, true);
      e.deathState = dv.getUint32(o + 80, true);
      e.deathTimer = dv.getFloat32(o + 84, true);
      e.hpBarTimer = dv.getFloat32(o + 88, true);
    }
    for (let i = 0; i < 16; i++) {
      const o = 4084 + i * 48;
      const wv = snapshot.waves[i];
      wv.active = dv.getUint32(o, true);
      wv.kind = dv.getUint32(o + 4, true);
      wv.x = dv.getFloat32(o + 8, true);
      wv.y = dv.getFloat32(o + 12, true);
      wv.vx = dv.getFloat32(o + 16, true);
      wv.vy = dv.getFloat32(o + 20, true);
      wv.radius = dv.getFloat32(o + 24, true);
      wv.travelDist = dv.getFloat32(o + 40, true);
      wv.flatRange = dv.getFloat32(o + 44, true);
    }

    snapshot.prayTimer = dv.getFloat32(4852, true);
    snapshot.prayAltarIdx = dv.getInt32(4856, true);
    snapshot.nearAltarIdx = dv.getInt32(4860, true);
    snapshot.firePillarTimer = dv.getFloat32(4864, true);
    snapshot.firePillarX = dv.getFloat32(4868, true);
    snapshot.embeddedSpear.active = dv.getUint32(4872, true);
    snapshot.embeddedSpear.x = dv.getFloat32(4876, true);
    snapshot.embeddedSpear.y = dv.getFloat32(4880, true);
    snapshot.embeddedSpear.dir = dv.getInt32(4884, true);
    snapshot.embeddedSpear.timer = dv.getFloat32(4888, true);
    snapshot.goliathForeheadOpen = dv.getUint32(4892, true);
    snapshot.goliathIsStunned = dv.getUint32(4896, true);
    snapshot.lastDamage.value = dv.getInt32(4900, true);
    snapshot.lastDamage.x = dv.getFloat32(4904, true);
    snapshot.lastDamage.y = dv.getFloat32(4908, true);
    snapshot.lastDamage.flags = dv.getUint32(4912, true);
  }

  function handleEvents(ev) {
    if (!ev) return;
    const p = snapshot.player;
    if (ev & EVENT_JUMP) { audio.playJump(); renderer?.spawnDust(p.x, p.y, p.facing, p.mounted === 1); }
    if (ev & EVENT_LAND) { audio.playLand(); renderer?.spawnDust(p.x, p.y, 0, p.mounted === 1); }
    if (ev & EVENT_STEP) { audio.playStep(); renderer?.spawnDust(p.x, p.y, p.facing, false); }
    if (ev & EVENT_CAMEL_STEP) { audio.playCamelStep(); renderer?.spawnDust(p.x, p.y, p.facing, true); }
    if (ev & EVENT_SLASH) audio.playSlash();
    if (ev & EVENT_SLING) audio.playSling();
    if (ev & EVENT_CHARGE_READY) audio.playChargeReady();
    if (ev & EVENT_SPECIAL) { audio.playSpecial(); renderer?.triggerShake(4, 0.14); }
    if (ev & EVENT_SPECIAL_FAIL) { audio.playBlocked(); showCustomToast('Stamina/Unção insuficiente', 1.5); }
    if (ev & EVENT_ANOINTED_STONE) { audio.playAnointedStone(); renderer?.triggerShake(3.5, 0.12); }
    if (ev & EVENT_HIT_ENEMY) { audio.playHitEnemy(); renderer?.spawnSparks(p.x + p.facing * 42, p.y - 28, '#ffe082'); }
    if (ev & EVENT_ENEMY_KO) { audio.playEnemyKo(); renderer?.triggerShake(5, 0.16); }
    if (ev & EVENT_BLOCKED) { audio.playBlocked(); renderer?.spawnSparks(p.x + p.facing * 36, p.y - 28, '#d8e3ec'); }
    if (ev & EVENT_PLAYER_HIT) { audio.playPlayerHit(); renderer?.triggerShake(6, 0.22); }
    if (ev & EVENT_ARMOR_BREAK) { audio.playArmorBreak(); showCustomToast('Proteção Quebrada!', 1.8); }
    if (ev & EVENT_WATER) { audio.playWater(); renderer?.spawnWaterBurst(p.x, p.y - 28); }
    if (ev & EVENT_ARMOR_PICKUP) { audio.playArmorPickup(); renderer?.spawnArmorBurst(p.x, p.y - 28); showCustomToast('Proteção Restaurada', 1.7); }
    if (ev & EVENT_SMOOTH_STONE) {
      audio.playSmoothStone();
      renderer?.spawnSmoothStoneBurst(p.x, p.y - 28);
      showCustomToast(`Pedra Lisa (${p.smoothStones}/5)`, 1.9);
    }
    if (ev & EVENT_ALTAR_IGNITE_PILLAR) {
      audio.playAltar();
      renderer?.triggerShake(8, 0.35);
      renderer?.spawnAltarBurst(snapshot.firePillarX || p.x, 440);
      showCustomToast('Fogo do Céu · Altar Aceso!', 2.6);
    } else if (ev & EVENT_ALTAR) {
      audio.playAltar();
      renderer?.spawnAltarBurst(p.x, p.y);
      showCustomToast('Altar Ativado', 2.4);
    }
    if (ev & EVENT_OASIS_DRINK) { audio.playOasisDrink(); renderer?.spawnWaterBurst(p.x, p.y - 20); showCustomToast('Águas de Repouso', 2.2); }
    if (ev & EVENT_MOUNT_CAMEL) audio.playMountCamel();
    if (ev & EVENT_RESPAWN) audio.playRespawn();
    if (ev & EVENT_WEAPON_SWITCH) audio.playWeaponSwitch();
    if (ev & EVENT_BOSS_STUN) { audio.playBossStun(); renderer?.triggerShake(8, 0.28); }
    if (ev & EVENT_BOSS_SLAM) { audio.playBossSlam(); renderer?.triggerShake(7, 0.22); }
    if (ev & EVENT_BOSS_PHASE) {
      audio.playBossPhase();
      renderer?.triggerShake(9, 0.30);
      showCustomToast(`Golias · Fase ${snapshot.bossPhase}`, 2.5);
    }
    if (ev & EVENT_SPEAR_EMBED) { audio.playSpearEmbed(); showCustomToast('Suba na Lança!', 2.2); }
    if (ev & EVENT_BOSS_KNEEL) {
      audio.playBossKneel();
      renderer?.triggerShake(10, 0.36);
      showCustomToast('Dê o Golpe Final!', 3.2);
    }
    if (ev & EVENT_SWORD_UNLOCK) {
      audio.playSwordUnlock();
      showCustomToast('Espada Conquistada!', 3.2);
    }
    if (ev & EVENT_VICTORY) {
      audio.playVictory();
      let altarsLit = 0;
      for (let i = 0; i < snapshot.altarCount; i++) {
        if (snapshot.altars[i].activated === 1) altarsLit++;
      }
      flow.reachStageGoal({
        time: formatTime(snapshot.elapsedTime),
        defeated: `${snapshot.defeatedCount} / ${snapshot.totalEnemies}`,
        altars: `${altarsLit} / ${snapshot.altarCount}`,
      });
      startDialogueForMode('outro');
      syncOverlaysAndControls();
    }
  }

  function syncHud() {
    const p = snapshot.player;
    const hpPct = Math.round((p.hp / Math.max(1, p.maxHp)) * 100);
    const armPct = Math.round((p.armor / Math.max(1, p.maxArmor)) * 100);
    const stamPct = Math.round((p.stamina / Math.max(1, p.maxStamina)) * 100);
    const tStr = formatTime(snapshot.elapsedTime);
    const eStr = `${snapshot.defeatedCount} / ${snapshot.totalEnemies}`;
    const wName = p.weaponKind === WEAPON_SLING ? 'Funda' : (p.weaponKind === WEAPON_SWORD ? 'Espada' : 'Cajado');
    const nearCamel = snapshot.stageId === STAGE_BETHLEHEM && snapshot.camelX > 0 && Math.abs(p.x - snapshot.camelX) < 120;
    const nearAltar = snapshot.nearAltarIdx >= 0;
    const showStones = snapshot.stageId === STAGE_VALLEY;
    const showAct = snapshot.stageId === STAGE_CAMEL && flow.mode === 'playing';
    const actText = CAMEL_ACT_LABELS[snapshot.camelAct || 1] || CAMEL_ACT_LABELS[1];

    const key = `${hpPct}|${armPct}|${stamPct}|${tStr}|${eStr}|${wName}|${p.smoothStones}|${showStones}|${showAct}|${actText}|${nearCamel}|${nearAltar}|${snapshot.bossActive}|${snapshot.bossPhase}`;
    if (key === lastHudKey) return;
    lastHudKey = key;

    dom.barHp.style.width = `${hpPct}%`;
    dom.barArmor.style.width = `${armPct}%`;
    dom.barStamina.style.width = `${stamPct}%`;
    dom.barHpRole.setAttribute('aria-valuenow', String(p.hp));
    dom.barArmorRole.setAttribute('aria-valuenow', String(p.armor));
    dom.barStaminaRole.setAttribute('aria-valuenow', String(Math.round(p.stamina)));
    dom.time.textContent = tStr;
    dom.enemies.textContent = eStr;
    dom.weaponLabel.textContent = wName;
    dom.btnWeapon.classList.toggle('is-sling', p.weaponKind === WEAPON_SLING);

    if (dom.stonesPill) {
      dom.stonesPill.hidden = !showStones;
      if (dom.stonesCount) dom.stonesCount.textContent = `${p.smoothStones} / 5`;
    }
    if (dom.camelActBadge) {
      dom.camelActBadge.hidden = !showAct;
      dom.camelActBadge.textContent = actText;
    }
    if (dom.touchInteract) {
      dom.touchInteract.hidden = !((nearCamel || nearAltar) && flow.mode === 'playing' && !flow.isPaused);
      dom.touchInteract.textContent = nearAltar ? 'Orar' : 'Montar';
    }

    // Boss HUD
    const showBoss = snapshot.bossIndex >= 0 && snapshot.bossActive === 1 && flow.mode === 'playing';
    dom.bossHud.classList.toggle('is-visible', showBoss);
    dom.bossHud.setAttribute('aria-hidden', String(!showBoss));
    if (showBoss) {
      const b = snapshot.enemies[snapshot.bossIndex];
      const bPct = b ? Math.max(0, Math.min(100, (b.hp / Math.max(1, b.maxHp)) * 100)) : 0;
      dom.bossFill.style.width = `${bPct}%`;
      if (dom.bossName) dom.bossName.textContent = `Golias de Gate · Fase ${snapshot.bossPhase || 1}`;
      if (dom.bossStun) {
        const kneeling = b && b.aiState === AI_BOSS_KNEEL;
        const stunned = b && b.aiState === AI_STAGGER;
        dom.bossStun.hidden = !(kneeling || stunned);
        dom.bossStun.textContent = kneeling ? 'Golpe Final!' : 'Atordoado';
      }
    }
  }

  function updateToast(dt) {
    if (customToastTimer > 0) {
      customToastTimer = Math.max(0, customToastTimer - dt);
      if (customToastTimer === 0 && snapshot.altarToastTimer <= 0) {
        dom.altarToast.classList.remove('is-visible');
        dom.altarToast.setAttribute('aria-hidden', 'true');
      }
      return;
    }
    if (snapshot.altarToastTimer > 0) {
      dom.altarToast.textContent = 'Altar Ativado';
      dom.altarToast.classList.add('is-visible');
      dom.altarToast.setAttribute('aria-hidden', 'false');
    } else {
      dom.altarToast.classList.remove('is-visible');
      dom.altarToast.setAttribute('aria-hidden', 'true');
    }
  }

  function toggleOverlay(el, visible) {
    if (!el) return;
    el.classList.toggle('is-visible', visible);
    el.setAttribute('aria-hidden', String(!visible));
  }

  function renderScrollOverlay() {
    const data = flow.currentScrollData();
    dom.scrollStageTag.textContent = data.stageTag;
    dom.scrollTitle.textContent = data.title;
    dom.scrollVerse.textContent = `"${data.verse}"`;
    dom.scrollRef.textContent = data.reference;
    dom.btnScrollPrimary.textContent = data.buttonLabel;
    const isOutro = flow.mode === 'outro_scroll';
    dom.scrollStats.hidden = !isOutro;
    dom.btnScrollReplay.hidden = !isOutro;
    if (isOutro && flow.lastStats) {
      dom.finalTime.textContent = flow.lastStats.time;
      dom.finalDefeated.textContent = flow.lastStats.defeated;
      dom.finalAltars.textContent = flow.lastStats.altars;
    }
  }

  function renderDialogueOverlay() {
    const line = dialogue.currentLine();
    if (!line) return;
    dom.dlgSpeaker.textContent = line.speakerName;
    dom.dlgProgress.textContent = `${dialogue.index + 1} / ${dialogue.lines.length}`;
    dom.dlgText.textContent = dialogue.visibleText();

    const pKey = `${line.speakerId}:${line.side}`;
    if (pKey !== lastPortraitKey) {
      lastPortraitKey = pKey;
      const svg = PORTRAIT_SVGS[line.speakerId] || '';
      const other = dialogue.lines.find((l) => l.speakerId !== line.speakerId);
      const otherSvg = other ? (PORTRAIT_SVGS[other.speakerId] || '') : '';
      if (line.side === 'left') {
        dom.dlgPortraitLeft.innerHTML = svg;
        dom.dlgPortraitLeft.className = 'dlg-portrait dlg-portrait-left is-speaking';
        dom.dlgPortraitRight.innerHTML = otherSvg;
        dom.dlgPortraitRight.className = otherSvg ? 'dlg-portrait dlg-portrait-right' : 'dlg-portrait dlg-portrait-right is-empty';
      } else {
        dom.dlgPortraitRight.innerHTML = svg;
        dom.dlgPortraitRight.className = 'dlg-portrait dlg-portrait-right is-speaking';
        dom.dlgPortraitLeft.innerHTML = otherSvg;
        dom.dlgPortraitLeft.className = otherSvg ? 'dlg-portrait dlg-portrait-left' : 'dlg-portrait dlg-portrait-left is-empty';
      }
    }
  }

  function syncOverlaysAndControls() {
    toggleOverlay(dom.overlayTitle, flow.mode === 'title');
    toggleOverlay(dom.overlayDialogue, flow.mode === 'intro_dialogue' || flow.mode === 'outro_dialogue');
    const showScroll = flow.mode === 'intro_scroll' || flow.mode === 'outro_scroll';
    toggleOverlay(dom.overlayScroll, showScroll);
    if (showScroll) renderScrollOverlay();
    toggleOverlay(dom.overlayPause, flow.isPaused);

    const playingActive = flow.mode === 'playing' && !flow.isPaused;
    dom.touchControls.classList.toggle('is-active', playingActive);
    if (dom.btnPause) {
      dom.btnPause.hidden = flow.mode !== 'playing';
      dom.btnPause.setAttribute('aria-pressed', String(flow.isPaused));
      dom.btnPause.setAttribute('aria-label', flow.isPaused ? 'Continuar jogo' : 'Pausar jogo');
    }
  }

  function startDialogueForMode(phase) {
    lastPortraitKey = '';
    const stagePack = STAGE_DIALOGUES[flow.stageId] || STAGE_DIALOGUES[1];
    const lines = phase === 'outro' ? stagePack.outro : stagePack.intro;
    dialogue.start(lines, () => {
      if (phase === 'intro') {
        flow.finishIntroDialogue();
        restartStageImmediate(flow.stageId);
      } else {
        flow.finishOutroDialogue();
        syncOverlaysAndControls();
      }
    });
    renderDialogueOverlay();
    syncOverlaysAndControls();
  }

  function selectStage(stageId) {
    selectedStage = flow.normalizeStage(stageId);
    [dom.btnStage1, dom.btnStage2, dom.btnStage3].forEach((btn, idx) => {
      if (!btn) return;
      const active = idx + 1 === selectedStage;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function restartStageImmediate(stageId) {
    if (!wasmExports) return;
    flow.stageId = flow.normalizeStage(stageId);
    flow.restartPlayingImmediate();
    clearInputs();
    renderer?.clearEffects();
    lastMs = 0;
    customToastTimer = 0;
    audio.setPaused(document.hidden);
    wasmExports.game_start_stage(statePtr, flow.stageId);
    readSnapshot();
    lastHudKey = '';
    syncHud();
    syncOverlaysAndControls();
    renderer?.render(snapshot);
    resumeLoop();
  }

  function pauseGame() {
    if (!flow.pause()) return;
    clearInputs();
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastMs = 0;
    audio.playPauseToggle(true);
    audio.setPaused(true);
    if (dom.pauseStageLabel) dom.pauseStageLabel.textContent = flow.currentStageLabel();
    syncOverlaysAndControls();
    announce('Jogo pausado.');
    if (dom.btnPauseResume) dom.btnPauseResume.focus();
  }

  function resumeGame() {
    if (!flow.resume()) return;
    clearInputs();
    lastMs = 0;
    audio.setPaused(document.hidden);
    audio.playPauseToggle(false);
    syncOverlaysAndControls();
    announce('Jogo retomado.');
    resumeLoop();
  }

  function togglePauseMenu() {
    if (flow.isPaused) resumeGame();
    else if (flow.canPause()) pauseGame();
  }

  function returnToMenu() {
    audio.unlock();
    dialogue.active = false;
    flow.returnToTitle();
    clearInputs();
    renderer?.clearEffects();
    lastMs = 0;
    customToastTimer = 0;
    audio.setPaused(document.hidden);
    if (wasmExports) {
      new Uint8Array(wasmMemory.buffer, statePtr, EXPECTED_STATE_SIZE).fill(0);
      wasmExports.game_init(statePtr);
      readSnapshot();
      lastHudKey = '';
      syncHud();
      renderer?.render(snapshot);
    }
    syncOverlaysAndControls();
    resumeLoop();
    announce('Retornou ao menu inicial.');
    if (dom.btnStart) dom.btnStart.focus();
  }

  function resumeLoop() {
    if (rafId !== 0 || !wasmExports || flow.isPaused) return;
    lastMs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function tick(nowMs) {
    if (document.hidden || flow.isPaused) {
      rafId = 0;
      lastMs = 0;
      return;
    }
    const dt = lastMs > 0 ? Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000)) : 1 / 60;
    lastMs = nowMs;

    if (flow.mode === 'intro_dialogue' || flow.mode === 'outro_dialogue') {
      dialogue.tick(dt);
      renderDialogueOverlay();
    }

    if (flow.mode === 'playing') {
      const mask = buildInputMask();
      const ev = wasmExports.game_step(statePtr, dt, mask);
      readSnapshot();
      handleEvents(ev);
      updateToast(dt);
    } else if (wasmExports) {
      wasmExports.game_step(statePtr, dt, 0);
      readSnapshot();
    }

    renderer?.updateEffects(dt);
    renderer?.render(snapshot);
    syncHud();
    rafId = requestAnimationFrame(tick);
  }

  function toggleFullscreen() {
    const target = dom.frame || document.documentElement;
    if (!document.fullscreenElement) {
      const req = target.requestFullscreen || target.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(target)).then(() => {
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        }).catch(() => {});
      }
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) Promise.resolve(ex.call(document)).catch(() => {});
    }
  }

  function bindTouchButton(el, onDown, onUp) {
    if (!el) return;
    el.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      audio.unlock();
      el.classList.add('is-pressed');
      if (el.setPointerCapture) {
        try { el.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      onDown();
    });
    const end = (ev) => {
      ev.preventDefault();
      el.classList.remove('is-pressed');
      onUp();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  function bindTouchDpad() {
    if (!dom.touchDpad) return;
    const updateFromPointer = (clientX) => {
      const rect = dom.touchDpad.getBoundingClientRect();
      const mid = rect.left + rect.width * 0.5;
      touchHeld.left = clientX < mid;
      touchHeld.right = clientX >= mid;
      dom.touchLeft.classList.toggle('is-pressed', touchHeld.left);
      dom.touchRight.classList.toggle('is-pressed', touchHeld.right);
    };
    dom.touchDpad.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      audio.unlock();
      if (dom.touchDpad.setPointerCapture) {
        try { dom.touchDpad.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      updateFromPointer(ev.clientX);
    });
    dom.touchDpad.addEventListener('pointermove', (ev) => {
      if (ev.buttons === 0 && ev.pointerType === 'mouse') return;
      if (touchHeld.left || touchHeld.right) {
        ev.preventDefault();
        updateFromPointer(ev.clientX);
      }
    });
    const clearDpad = (ev) => {
      ev.preventDefault();
      touchHeld.left = false;
      touchHeld.right = false;
      dom.touchLeft.classList.remove('is-pressed');
      dom.touchRight.classList.remove('is-pressed');
    };
    dom.touchDpad.addEventListener('pointerup', clearDpad);
    dom.touchDpad.addEventListener('pointercancel', clearDpad);
    dom.touchDpad.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  function bindEvents() {
    window.addEventListener('resize', () => renderer?.resize());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => renderer?.resize(), 120);
    });
    document.addEventListener('fullscreenchange', () => {
      const fs = Boolean(document.fullscreenElement);
      dom.btnFullscreen.setAttribute('aria-pressed', String(fs));
      renderer?.resize();
    });
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearInputs();
      audio.setPaused(document.hidden || flow.isPaused);
      if (!document.hidden && !flow.isPaused) resumeLoop();
    });
    reducedMotionQuery.addEventListener('change', (ev) => {
      renderer?.setReducedMotion(ev.matches);
    });

    dom.btnStart.addEventListener('click', () => {
      audio.unlock();
      flow.beginStage(selectedStage);
      syncOverlaysAndControls();
    });

    [dom.btnStage1, dom.btnStage2, dom.btnStage3].forEach((btn, idx) => {
      if (btn) btn.addEventListener('click', () => selectStage(idx + 1));
    });

    dom.btnScrollPrimary.addEventListener('click', () => {
      audio.unlock();
      if (flow.mode === 'intro_scroll') {
        flow.confirmIntroScroll();
        startDialogueForMode('intro');
      } else if (flow.mode === 'outro_scroll') {
        flow.advanceAfterOutroScroll();
        selectStage(flow.stageId);
        lastPortraitKey = '';
        syncOverlaysAndControls();
      }
    });

    dom.btnScrollReplay.addEventListener('click', () => {
      audio.unlock();
      flow.replayCurrentStage();
      syncOverlaysAndControls();
    });

    dom.dlgBox.addEventListener('click', (ev) => {
      if (ev.target === dom.btnDlgSkip) return;
      audio.unlock();
      dialogue.advance();
      renderDialogueOverlay();
    });
    dom.btnDlgSkip.addEventListener('click', () => {
      audio.unlock();
      dialogue.skip();
    });

    dom.btnPause.addEventListener('click', () => { audio.unlock(); togglePauseMenu(); });
    dom.btnPauseResume.addEventListener('click', () => { audio.unlock(); resumeGame(); });
    dom.btnPauseRestart.addEventListener('click', () => { audio.unlock(); restartStageImmediate(flow.stageId); });
    dom.btnPauseMenu.addEventListener('click', () => returnToMenu());

    dom.btnFullscreen.addEventListener('click', toggleFullscreen);
    if (dom.btnRotateFs) dom.btnRotateFs.addEventListener('click', toggleFullscreen);

    dom.btnSound.addEventListener('click', () => {
      audio.unlock();
      const muted = audio.toggleMute();
      dom.btnSound.setAttribute('aria-pressed', String(!muted));
    });

    dom.btnRestart.addEventListener('click', () => {
      audio.unlock();
      if (flow.mode === 'playing' || flow.isPaused) {
        restartStageImmediate(flow.stageId);
      }
    });

    dom.btnWeapon.addEventListener('click', () => {
      audio.unlock();
      if (flow.mode === 'playing' && !flow.isPaused) switchWeaponQueued = true;
    });

    dom.canvas.addEventListener('pointerdown', (ev) => {
      if (flow.mode !== 'playing' || flow.isPaused || isTouchDevice || ev.pointerType === 'touch') return;
      if (ev.button !== 0) return;
      audio.unlock();
      pointerAttacking = true;
      attackPressedQueued = true;
    });
    window.addEventListener('pointerup', () => {
      if (pointerAttacking) {
        pointerAttacking = false;
        attackReleasedQueued = true;
      }
    });

    bindTouchDpad();
    bindTouchButton(dom.touchJump, () => { touchHeld.jump = true; jumpPressedQueued = true; }, () => { touchHeld.jump = false; });
    bindTouchButton(dom.touchAttack, () => { touchHeld.attack = true; attackPressedQueued = true; }, () => { touchHeld.attack = false; attackReleasedQueued = true; });
    bindTouchButton(dom.touchWeapon, () => { switchWeaponQueued = true; }, () => {});
    bindTouchButton(dom.touchSpecial, () => {
      if (flow.mode !== 'playing' || flow.isPaused) return;
      specialQueued = true;
    }, () => {});
    bindTouchButton(dom.touchInteract, () => {
      if (snapshot.nearAltarIdx >= 0) prayQueued = true;
      else interactQueued = true;
    }, () => {});

    const pauseButtons = [dom.btnPauseResume, dom.btnPauseRestart, dom.btnPauseMenu];

    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'Escape' || ev.code === 'KeyP') {
        if (!ev.repeat && (flow.canPause() || flow.isPaused)) {
          ev.preventDefault();
          togglePauseMenu();
        }
        return;
      }

      if (flow.isPaused) {
        if (ev.code === 'ArrowDown' || ev.code === 'ArrowUp') {
          ev.preventDefault();
          const idx = pauseButtons.indexOf(document.activeElement);
          const dir = ev.code === 'ArrowDown' ? 1 : -1;
          const next = (idx + dir + pauseButtons.length) % pauseButtons.length;
          if (pauseButtons[next]) pauseButtons[next].focus();
        }
        return;
      }

      if (flow.mode === 'intro_dialogue' || flow.mode === 'outro_dialogue') {
        if (ev.code === 'Space' || ev.code === 'Enter') {
          ev.preventDefault();
          dialogue.advance();
          renderDialogueOverlay();
        }
        return;
      }

      if (ev.code === 'KeyM' && !ev.repeat) {
        audio.unlock();
        const muted = audio.toggleMute();
        dom.btnSound.setAttribute('aria-pressed', String(!muted));
        return;
      }

      if (flow.mode !== 'playing') return;

      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') keysHeld.left = true;
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') keysHeld.right = true;
      if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        ev.preventDefault();
        if (!keysHeld.jump) jumpPressedQueued = true;
        keysHeld.jump = true;
      }
      if (ev.code === 'KeyJ' || ev.code === 'KeyZ') {
        if (!keysHeld.attack) attackPressedQueued = true;
        keysHeld.attack = true;
      }
      if (ev.code === 'KeyC' && !ev.repeat) specialQueued = true;
      if (ev.code === 'KeyF' && !ev.repeat) prayQueued = true;
      if (ev.code === 'KeyQ' && !ev.repeat) switchWeaponQueued = true;
      if (ev.code === 'Digit1' && !ev.repeat && snapshot.player.weaponKind === WEAPON_SLING) switchWeaponQueued = true;
      if (ev.code === 'Digit2' && !ev.repeat && snapshot.player.weaponKind !== WEAPON_SLING) switchWeaponQueued = true;
      if (ev.code === 'KeyE' && !ev.repeat) interactQueued = true;
      if (ev.code === 'KeyR' && !ev.repeat) restartStageImmediate(flow.stageId);
    });

    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') keysHeld.left = false;
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') keysHeld.right = false;
      if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') keysHeld.jump = false;
      if (ev.code === 'KeyJ' || ev.code === 'KeyZ') {
        keysHeld.attack = false;
        attackReleasedQueued = true;
      }
    });
  }

  function waitForKingdomRenderer(timeoutMs = 2500) {
    if (typeof window.CaminhoDeserto?.createKingdomCampaignRenderer === 'function') {
      return Promise.resolve(window.CaminhoDeserto.createKingdomCampaignRenderer);
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (fn) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('kingdom-renderer-ready', onReady);
        clearTimeout(timer);
        resolve(fn);
      };
      const onReady = () => done(window.CaminhoDeserto?.createKingdomCampaignRenderer || null);
      const timer = setTimeout(() => done(window.CaminhoDeserto?.createKingdomCampaignRenderer || null), timeoutMs);
      window.addEventListener('kingdom-renderer-ready', onReady);
    });
  }

  async function initRenderer() {
    const factory = await waitForKingdomRenderer(5000);
    if (typeof factory === 'function') {
      try {
        renderer = await factory(dom.canvas, reducedMotionQuery.matches);
        return;
      } catch (err) {
        console.warn('HD-2D WebGL indisponível; usando fallback Canvas 2D:', err);
      }
    }
    if (!renderer) {
      renderer = new DesertRenderer(dom.canvas, reducedMotionQuery.matches);
    }
  }

  async function init() {
    bindEvents();
    selectStage(STAGE_BETHLEHEM);
    syncOverlaysAndControls();
    try {
      const [exports] = await Promise.all([loadWasm(), initRenderer()]);
      wasmExports = exports;
      allocateState(wasmExports);
      readSnapshot();
      syncHud();
      renderer?.render(snapshot);
      resumeLoop();
    } catch (err) {
      announce(`Erro ao carregar WebAssembly: ${err.message}`);
      dom.btnStart.textContent = 'Erro ao carregar WASM';
      dom.btnStart.disabled = true;
    }
  }

  init();
})();
