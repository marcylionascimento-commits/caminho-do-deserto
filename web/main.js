// Classic IIFE bridge between Blood WebAssembly (2048-byte GameState), Canvas 2D, Web Audio,
// RPG Dialogue Controller, and Fullscreen Biblical Scroll Campaign Flow.

(() => {
  const {
    DesertAudio,
    DesertRenderer,
    DialogueController,
    PORTRAIT_SVGS,
    STAGE_DIALOGUES,
    CampaignFlow,
  } = window.CaminhoDeserto;

  const EXPECTED_STATE_SIZE = 2048;
  const WASM_URL = 'game.wasm?v=0.3.0-2048';
  const PHASE_READY = 0;
  const PHASE_PLAYING = 1;
  const PHASE_VICTORY = 2;
  const STAGE_DESERT = 1;
  const STAGE_CITY = 2;
  const STAGE_VALLEY = 3;

  const INPUT_LEFT = 1;
  const INPUT_RIGHT = 2;
  const INPUT_JUMP_HELD = 4;
  const INPUT_JUMP_PRESSED = 8;
  const INPUT_ATTACK_HELD = 16;
  const INPUT_ATTACK_PRESSED = 32;
  const INPUT_ATTACK_RELEASED = 64;
  const INPUT_SWITCH_WEAPON = 128;
  const INPUT_INTERACT = 256;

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
    altarToast: document.getElementById('altar-toast'),
    time: document.getElementById('time-display'),
    enemies: document.getElementById('enemies-display'),
    bossHud: document.getElementById('boss-hud'),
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
    btnStage1: document.getElementById('btn-stage-1'),
    btnStage2: document.getElementById('btn-stage-2'),
    btnStage3: document.getElementById('btn-stage-3'),
    btnRotateFs: document.getElementById('btn-rotate-fs'),
    touchControls: document.getElementById('touch-controls'),
    touchDpad: document.getElementById('touch-dpad'),
    touchLeft: document.getElementById('touch-left'),
    touchRight: document.getElementById('touch-right'),
    touchWeapon: document.getElementById('touch-weapon'),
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
  const renderer = new DesertRenderer(dom.canvas, reducedMotionQuery.matches);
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
    goalX: 4020,
    goalY: 440,
    platformCount: 0,
    hazardCount: 0,
    altarCount: 0,
    waterCount: 0,
    enemyCount: 0,
    stageId: STAGE_DESERT,
    bossIndex: -1,
    bossActive: 0,
    arenaLockX: 0,
    oasisX: 0,
    oasisUsed: 0,
    camelX: 0,
    player: {
      x: 120, y: 440, vx: 0, vy: 0, facing: 1, onGround: 1,
      hp: 100, maxHp: 100, armor: 60, maxArmor: 60, stamina: 100, maxStamina: 100,
      invulnTimer: 0, hitFlash: 0, weaponKind: 0, attackState: 0, attackTimer: 0,
      chargeTime: 0, squashX: 1, squashY: 1, runCycle: 0,
      mounted: 0, gallopCycle: 0, mountAnim: 0,
    },
    platforms: Array.from({ length: 24 }, () => ({ x: 0, y: 0, w: 0, h: 0, kind: 0 })),
    hazards: Array.from({ length: 6 }, () => ({ active: 0, x: 0, y: 0, w: 0, h: 0 })),
    altars: Array.from({ length: 3 }, () => ({ active: 0, x: 0, y: 0, activated: 0, healUsed: 0, glow_timer: 0 })),
    waters: Array.from({ length: 10 }, () => ({ active: 0, x: 0, y: 0, bobPhase: 0 })),
    enemies: Array.from({ length: 12 }, () => ({
      active: 0, kind: 0, x: 0, y: 0, vx: 0, facing: -1, hp: 0, maxHp: 0, aiState: 0, hitFlash: 0,
    })),
    waves: Array.from({ length: 8 }, () => ({ active: 0, kind: 0, x: 0, y: 0, vx: 0, vy: 0, radius: 0 })),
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
  let weaponSwitchQueued = false;
  let interactQueued = false;
  let selectedStage = STAGE_DESERT;
  let pendingStartStage = 0;

  let leftPortraitSpeaker = '';
  let rightPortraitSpeaker = '';

  let rafId = 0;
  let lastMs = 0;
  let lastSecShown = -1;
  let lastDefeatedShown = -1;
  let lastWeaponShown = -1;

  function clearInputs() {
    held.left = false;
    held.right = false;
    held.jump = false;
    held.attack = false;
    jumpQueued = false;
    atkPressQueued = false;
    atkReleaseQueued = false;
    weaponSwitchQueued = false;
    interactQueued = false;
  }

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
    snapshot.stageId = dv.getUint32(64, true);
    snapshot.bossIndex = dv.getInt32(68, true);
    snapshot.bossActive = dv.getUint32(72, true);
    snapshot.arenaLockX = dv.getFloat32(76, true);
    snapshot.oasisX = dv.getFloat32(80, true);
    snapshot.oasisUsed = dv.getUint32(84, true);
    snapshot.camelX = dv.getFloat32(88, true);

    const pBase = 92;
    const p = snapshot.player;
    p.x = dv.getFloat32(pBase + 0, true);
    p.y = dv.getFloat32(pBase + 4, true);
    p.vx = dv.getFloat32(pBase + 8, true);
    p.vy = dv.getFloat32(pBase + 12, true);
    p.facing = dv.getInt32(pBase + 16, true);
    p.onGround = dv.getUint32(pBase + 20, true);
    p.hp = dv.getInt32(pBase + 32, true);
    p.maxHp = dv.getInt32(pBase + 36, true);
    p.armor = dv.getInt32(pBase + 40, true);
    p.maxArmor = dv.getInt32(pBase + 44, true);
    p.stamina = dv.getFloat32(pBase + 48, true);
    p.maxStamina = dv.getFloat32(pBase + 52, true);
    p.invulnTimer = dv.getFloat32(pBase + 56, true);
    p.hitFlash = dv.getFloat32(pBase + 60, true);
    p.weaponKind = dv.getUint32(pBase + 64, true);
    p.attackState = dv.getUint32(pBase + 68, true);
    p.attackTimer = dv.getFloat32(pBase + 72, true);
    p.chargeTime = dv.getFloat32(pBase + 76, true);
    p.squashX = dv.getFloat32(pBase + 84, true);
    p.squashY = dv.getFloat32(pBase + 88, true);
    p.runCycle = dv.getFloat32(pBase + 92, true);
    p.mounted = dv.getUint32(pBase + 120, true);
    p.gallopCycle = dv.getFloat32(pBase + 124, true);
    p.mountAnim = dv.getFloat32(pBase + 128, true);

    for (let i = 0; i < snapshot.platformCount; i += 1) {
      const b = 224 + i * 20;
      const o = snapshot.platforms[i];
      o.x = dv.getFloat32(b, true);
      o.y = dv.getFloat32(b + 4, true);
      o.w = dv.getFloat32(b + 8, true);
      o.h = dv.getFloat32(b + 12, true);
      o.kind = dv.getUint32(b + 16, true);
    }

    for (let i = 0; i < snapshot.hazardCount; i += 1) {
      const b = 704 + i * 20;
      const o = snapshot.hazards[i];
      o.active = dv.getUint32(b, true);
      o.x = dv.getFloat32(b + 4, true);
      o.y = dv.getFloat32(b + 8, true);
      o.w = dv.getFloat32(b + 12, true);
      o.h = dv.getFloat32(b + 16, true);
    }

    for (let i = 0; i < snapshot.altarCount; i += 1) {
      const b = 824 + i * 24;
      const o = snapshot.altars[i];
      o.active = dv.getUint32(b, true);
      o.x = dv.getFloat32(b + 4, true);
      o.y = dv.getFloat32(b + 8, true);
      o.activated = dv.getUint32(b + 12, true);
      o.healUsed = dv.getUint32(b + 16, true);
      o.glow_timer = dv.getFloat32(b + 20, true);
    }

    for (let i = 0; i < snapshot.waterCount; i += 1) {
      const b = 896 + i * 16;
      const o = snapshot.waters[i];
      o.active = dv.getUint32(b, true);
      o.x = dv.getFloat32(b + 4, true);
      o.y = dv.getFloat32(b + 8, true);
      o.bobPhase = dv.getFloat32(b + 12, true);
    }

    for (let i = 0; i < snapshot.enemyCount; i += 1) {
      const b = 1056 + i * 56;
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

    for (let i = 0; i < 8; i += 1) {
      const b = 1728 + i * 40;
      const o = snapshot.waves[i];
      o.active = dv.getUint32(b, true);
      o.kind = dv.getUint32(b + 4, true);
      o.x = dv.getFloat32(b + 8, true);
      o.y = dv.getFloat32(b + 12, true);
      o.vx = dv.getFloat32(b + 16, true);
      o.vy = dv.getFloat32(b + 20, true);
      o.radius = dv.getFloat32(b + 24, true);
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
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

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement || dom.frame.classList.contains('is-fullscreen'));
  }

  function syncFullscreenButton() {
    const active = isFullscreenActive();
    dom.btnFullscreen.setAttribute('aria-pressed', active ? 'true' : 'false');
    dom.btnFullscreen.setAttribute('aria-label', active ? 'Sair da tela cheia' : 'Tela cheia');
  }

  async function enterFullscreenLandscape() {
    dom.frame.classList.add('is-fullscreen');
    const req = dom.frame.requestFullscreen || dom.frame.webkitRequestFullscreen;
    if (req) {
      try {
        await req.call(dom.frame, { navigationUI: 'hide' });
      } catch {
        // Fallback CSS .is-fullscreen handles iOS Safari or restricted iframes
      }
    }
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
      }
    } catch {
      // Orientation lock is ignored on desktop or unsupported browsers
    }
    syncFullscreenButton();
    requestAnimationFrame(() => renderer.resize());
  }

  async function exitFullscreen() {
    dom.frame.classList.remove('is-fullscreen');
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit && (document.fullscreenElement || document.webkitFullscreenElement)) {
      try {
        await exit.call(document);
      } catch {
        // Ignore
      }
    }
    try {
      if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        screen.orientation.unlock();
      }
    } catch {
      // Ignore
    }
    syncFullscreenButton();
    requestAnimationFrame(() => renderer.resize());
  }

  function toggleFullscreen() {
    if (isFullscreenActive()) {
      exitFullscreen();
    } else {
      enterFullscreenLandscape();
    }
  }

  function syncSoundButton() {
    const on = !audio.isMuted();
    dom.btnSound.setAttribute('aria-pressed', on ? 'true' : 'false');
    dom.btnSound.setAttribute('aria-label', on ? 'Desativar som' : 'Ativar som');
  }

  function syncStageButtons() {
    const map = [
      [dom.btnStage1, STAGE_DESERT],
      [dom.btnStage2, STAGE_CITY],
      [dom.btnStage3, STAGE_VALLEY],
    ];
    for (let i = 0; i < map.length; i += 1) {
      const [btn, id] = map[i];
      if (!btn) continue;
      btn.classList.toggle('is-selected', selectedStage === id);
      btn.setAttribute('aria-pressed', selectedStage === id ? 'true' : 'false');
    }
  }

  function syncOverlaysAndControls() {
    const m = flow.mode;
    toggleOverlay(dom.overlayTitle, m === 'title');
    toggleOverlay(dom.overlayScroll, m === 'intro_scroll' || m === 'outro_scroll');
    toggleOverlay(dom.overlayDialogue, m === 'intro_dialogue' || m === 'outro_dialogue');
    dom.touchControls.classList.toggle('is-active', m === 'playing');
  }

  function renderScrollOverlay() {
    const data = flow.currentScrollData();
    if (!data) return;
    dom.scrollStageTag.textContent = data.stageTag;
    dom.scrollTitle.textContent = data.title;
    dom.scrollVerse.textContent = `“${data.verse}”`;
    dom.scrollRef.textContent = data.reference;
    dom.btnScrollPrimary.textContent = data.buttonLabel;

    const showStats = data.kind === 'outro' && data.stats;
    dom.scrollStats.hidden = !showStats;
    dom.btnScrollReplay.hidden = data.kind !== 'outro';
    if (showStats) {
      dom.finalTime.textContent = formatTime(data.stats.time);
      dom.finalDefeated.textContent = `${data.stats.defeated} / ${data.stats.totalEnemies}`;
      dom.finalAltars.textContent = `${data.stats.altars} / ${data.stats.altarCount}`;
    }

    syncOverlaysAndControls();
    audio.playScrollUnroll();
    announce(`${data.stageTag}. ${data.title}. ${data.reference}.`);
    requestAnimationFrame(() => dom.btnScrollPrimary.focus({ preventScroll: true }));
  }

  function renderDialogueUI() {
    const cur = dialogue.current();
    if (!cur.active) return;

    if (cur.side === 'left') {
      if (leftPortraitSpeaker !== cur.speakerId) {
        leftPortraitSpeaker = cur.speakerId;
        dom.dlgPortraitLeft.innerHTML = PORTRAIT_SVGS[cur.speakerId] || '';
      }
    } else if (rightPortraitSpeaker !== cur.speakerId) {
      rightPortraitSpeaker = cur.speakerId;
      dom.dlgPortraitRight.innerHTML = PORTRAIT_SVGS[cur.speakerId] || '';
    }

    dom.dlgPortraitLeft.classList.toggle('is-empty', !leftPortraitSpeaker);
    dom.dlgPortraitRight.classList.toggle('is-empty', !rightPortraitSpeaker);
    dom.dlgPortraitLeft.classList.toggle('is-speaking', cur.side === 'left');
    dom.dlgPortraitRight.classList.toggle('is-speaking', cur.side === 'right');

    dom.dlgSpeaker.textContent = cur.speakerName;
    dom.dlgProgress.textContent = `${cur.index + 1} / ${cur.total}`;
    dom.dlgText.textContent = cur.visibleText;
    dom.dlgHint.textContent = cur.lineComplete
      ? 'Espaço / Toque para avançar'
      : 'Espaço / Toque para completar';
  }

  function startDialogue(lines, onComplete) {
    leftPortraitSpeaker = '';
    rightPortraitSpeaker = '';
    dom.dlgPortraitLeft.innerHTML = '';
    dom.dlgPortraitRight.innerHTML = '';
    // Pre-populate opposite speaker so both portraits are framed nicely from line 1
    for (let i = 0; i < lines.length; i += 1) {
      const ln = lines[i];
      if (ln.side === 'left' && !leftPortraitSpeaker) {
        leftPortraitSpeaker = ln.speakerId;
        dom.dlgPortraitLeft.innerHTML = PORTRAIT_SVGS[ln.speakerId] || '';
      }
      if (ln.side === 'right' && !rightPortraitSpeaker) {
        rightPortraitSpeaker = ln.speakerId;
        dom.dlgPortraitRight.innerHTML = PORTRAIT_SVGS[ln.speakerId] || '';
      }
    }
    dialogue.start(lines, onComplete);
    syncOverlaysAndControls();
    renderDialogueUI();
    requestAnimationFrame(() => dom.dlgBox.focus({ preventScroll: true }));
  }

  function loadStageIntoWasm(stageId) {
    selectedStage = stageId === STAGE_CITY ? STAGE_CITY : (stageId === STAGE_VALLEY ? STAGE_VALLEY : STAGE_DESERT);
    syncStageButtons();
    clearInputs();
    lastSecShown = -1;
    lastDefeatedShown = -1;
    lastWeaponShown = -1;
    wasmExports.game_start_stage(statePtr, selectedStage);
    readSnapshot();
    syncHud();
    renderer.render(snapshot);
  }

  function openStageCampaign(stageId) {
    audio.unlock();
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
      document.activeElement.blur();
    }
    selectedStage = stageId === STAGE_CITY ? STAGE_CITY : (stageId === STAGE_VALLEY ? STAGE_VALLEY : STAGE_DESERT);
    syncStageButtons();
    if (!wasmExports) {
      pendingStartStage = selectedStage;
      return;
    }
    pendingStartStage = 0;
    flow.beginStage(selectedStage);
    loadStageIntoWasm(selectedStage);
    renderScrollOverlay();
    resumeLoop();
  }

  function restartStageImmediate(stageId) {
    audio.unlock();
    if (!wasmExports) return;
    dialogue.active = false;
    flow.restartPlayingImmediate(stageId);
    loadStageIntoWasm(flow.stageId);
    syncOverlaysAndControls();
    resumeLoop();
  }

  function confirmScrollAction() {
    audio.unlock();
    if (flow.mode === 'intro_scroll') {
      flow.confirmIntroScroll();
      const lines = (STAGE_DIALOGUES[flow.stageId] && STAGE_DIALOGUES[flow.stageId].intro) || [];
      startDialogue(lines, () => {
        flow.finishIntroDialogue();
        clearInputs();
        syncOverlaysAndControls();
        announce(`Fase ${flow.stageId} iniciada.`);
      });
    } else if (flow.mode === 'outro_scroll') {
      flow.advanceAfterOutroScroll();
      openStageCampaign(flow.stageId);
    }
  }

  function syncHud() {
    const p = snapshot.player;
    const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
    const armorRatio = Math.max(0, Math.min(1, p.armor / Math.max(1, p.maxArmor)));
    const staminaRatio = Math.max(0, Math.min(1, p.stamina / Math.max(1, p.maxStamina)));
    const chargeNeed = p.weaponKind === 1 ? 0.34 : 0.38;
    const stamNeed = p.weaponKind === 1 ? 24 : 32;

    dom.barHp.style.transform = `scaleX(${hpRatio.toFixed(3)})`;
    dom.barArmor.style.transform = `scaleX(${armorRatio.toFixed(3)})`;
    dom.barStamina.style.transform = `scaleX(${staminaRatio.toFixed(3)})`;
    dom.barStamina.classList.toggle('is-charged', p.attackState === 2 && p.chargeTime >= chargeNeed && p.stamina >= stamNeed);

    dom.barHpRole.setAttribute('aria-valuenow', String(p.hp));
    dom.barArmorRole.setAttribute('aria-valuenow', String(p.armor));
    dom.barStaminaRole.setAttribute('aria-valuenow', String(Math.round(p.stamina)));

    if (p.weaponKind !== lastWeaponShown) {
      lastWeaponShown = p.weaponKind;
      const isSling = p.weaponKind === 1;
      dom.btnWeapon.setAttribute('data-weapon', isSling ? 'sling' : 'sword');
      dom.weaponLabel.textContent = isSling ? 'Funda' : 'Espada';
    }

    const sec = Math.floor(snapshot.elapsedTime);
    if (sec !== lastSecShown) {
      lastSecShown = sec;
      dom.time.textContent = formatTime(sec);
    }
    if (snapshot.defeatedCount !== lastDefeatedShown) {
      lastDefeatedShown = snapshot.defeatedCount;
      dom.enemies.textContent = `${snapshot.defeatedCount} / ${snapshot.totalEnemies}`;
    }

    const showToast = flow.mode === 'playing' && snapshot.altarToastTimer > 0;
    dom.altarToast.classList.toggle('is-visible', showToast);
    dom.altarToast.setAttribute('aria-hidden', showToast ? 'false' : 'true');

    const showBoss = flow.mode === 'playing' && snapshot.bossIndex >= 0 && snapshot.bossActive === 1;
    dom.bossHud.classList.toggle('is-visible', showBoss);
    dom.bossHud.setAttribute('aria-hidden', showBoss ? 'false' : 'true');
    if (showBoss) {
      const boss = snapshot.enemies[snapshot.bossIndex];
      const br = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
      dom.bossFill.style.transform = `scaleX(${br.toFixed(3)})`;
      dom.bossStun.hidden = boss.aiState !== 4;
    }

    // Contextual touch mount button near the Oasis Camel in Stage 1
    if (dom.touchInteract) {
      const nearCamel =
        flow.mode === 'playing' &&
        snapshot.stageId === STAGE_DESERT &&
        snapshot.camelX > 0 &&
        p.mounted === 0 &&
        Math.abs(p.x - snapshot.camelX) < 160;
      dom.touchInteract.hidden = !nearCamel;
    }
  }

  function handleEvents(ev) {
    if (ev === 0) return;
    const p = snapshot.player;
    if (ev & EVENT_JUMP) { renderer.puffSand(p.x, p.y, p.mounted ? 10 : 6); audio.playJump(); }
    if (ev & EVENT_LAND) { renderer.puffSand(p.x, p.y, p.mounted ? 12 : 8); audio.playLand(); }
    if (ev & EVENT_STEP) { renderer.puffSand(p.x, p.y, 2); audio.playStep(); }
    if (ev & EVENT_CAMEL_STEP) { renderer.burstGallopDust(p.x, p.y); audio.playCamelStep(); }
    if (ev & EVENT_MOUNT_CAMEL) {
      renderer.burst(p.x, p.y - 24, 16, '#f6d488', '#e6a55e', 160, 4);
      audio.playMountCamel();
    }
    if (ev & EVENT_OASIS_DRINK) {
      renderer.burst(p.x, p.y - 24, 18, '#79e2f2', '#d7fbff', 150, 3.8);
      audio.playOasisDrink();
      announce('Oásis alcançado. Stamina restaurada.');
    }
    if (ev & EVENT_SLASH) { audio.playSlash(); }
    if (ev & EVENT_SLING) { audio.playSling(); }
    if (ev & EVENT_WEAPON_SWITCH) { audio.playWeaponSwitch(); }
    if (ev & EVENT_CHARGE_READY) {
      renderer.burst(p.x, p.y - 30, 10, '#fff0b3', '#f1c475', 90, 2.5, -20);
      audio.playChargeReady();
    }
    if (ev & EVENT_SPECIAL) {
      renderer.burst(p.x + p.facing * 26, p.y - 28, 16, '#fff3be', '#f2b857', 165, 3.8, 20);
      renderer.shake(5.5, 0.24);
      audio.playSpecial();
    }
    if (ev & EVENT_ANOINTED_STONE) {
      renderer.burst(p.x + p.facing * 24, p.y - 34, 14, '#fff6c7', '#f1c475', 140, 3.2, 0);
      renderer.shake(4.0, 0.16);
      audio.playAnointedStone();
    }
    if (ev & EVENT_BOSS_STUN) {
      renderer.burst(p.x + p.facing * 120, p.y - 72, 24, '#fff5bf', '#f1c475', 210, 4.2, 40);
      renderer.shake(7.5, 0.34);
      audio.playBossStun();
      announce('Golias atordoado. Ataque com a espada.');
    }
    if (ev & EVENT_BOSS_SLAM) {
      renderer.shake(7.0, 0.32);
      audio.playBossSlam();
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
      clearInputs();
      let lit = 0;
      for (let i = 0; i < snapshot.altarCount; i += 1) {
        if (snapshot.altars[i].activated === 1) lit += 1;
      }
      flow.reachStageGoal({
        time: snapshot.elapsedTime,
        defeated: snapshot.defeatedCount,
        totalEnemies: snapshot.totalEnemies,
        altars: lit,
        altarCount: snapshot.altarCount,
      });
      const outroLines = (STAGE_DIALOGUES[flow.stageId] && STAGE_DIALOGUES[flow.stageId].outro) || [];
      startDialogue(outroLines, () => {
        flow.finishOutroDialogue();
        renderScrollOverlay();
      });
    }
  }

  function tick(nowMs) {
    if (document.hidden) {
      rafId = 0;
      return;
    }

    const rawDt = lastMs === 0 ? 1 / 60 : (nowMs - lastMs) / 1000;
    lastMs = nowMs;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    if (flow.mode === 'playing') {
      let flags = 0;
      if (held.left) flags |= INPUT_LEFT;
      if (held.right) flags |= INPUT_RIGHT;
      if (held.jump) flags |= INPUT_JUMP_HELD;
      if (jumpQueued) flags |= INPUT_JUMP_PRESSED;
      if (held.attack) flags |= INPUT_ATTACK_HELD;
      if (atkPressQueued) flags |= INPUT_ATTACK_PRESSED;
      if (atkReleaseQueued) flags |= INPUT_ATTACK_RELEASED;
      if (weaponSwitchQueued) flags |= INPUT_SWITCH_WEAPON;
      if (interactQueued) flags |= INPUT_INTERACT;

      jumpQueued = false;
      atkPressQueued = false;
      atkReleaseQueued = false;
      weaponSwitchQueued = false;
      interactQueued = false;

      const events = wasmExports.game_step(statePtr, dt, flags) >>> 0;
      readSnapshot();
      handleEvents(events);
      renderer.updateEffects(dt, snapshot);
      renderer.render(snapshot);
      syncHud();
    } else {
      snapshot.worldTime += dt;
      if (flow.mode === 'intro_dialogue' || flow.mode === 'outro_dialogue') {
        const typed = dialogue.tick(dt, reducedMotionQuery.matches);
        if (typed) audio.playTypewriter();
        renderDialogueUI();
      }
      renderer.updateEffects(dt, snapshot);
      renderer.render(snapshot);
    }

    rafId = requestAnimationFrame(tick);
  }

  function resumeLoop() {
    if (rafId !== 0 || !wasmExports) return;
    lastMs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function bindTouch(btn, onDown, onUp) {
    if (!btn) return;
    let activeId = null;
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      audio.unlock();
      if (activeId !== null) return;
      activeId = ev.pointerId;
      try {
        btn.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore if unsupported
      }
      btn.classList.add('is-pressed');
      onDown();
    });
    const end = (ev) => {
      if (activeId === null || (ev && ev.pointerId !== activeId)) return;
      activeId = null;
      btn.classList.remove('is-pressed');
      onUp();
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('lostpointercapture', end);
  }

  function bindTouchDpad(dpadEl, leftBtn, rightBtn) {
    if (!dpadEl || !leftBtn || !rightBtn) return;
    let activeId = null;

    const applyDir = (dir) => {
      held.left = dir === 'left';
      held.right = dir === 'right';
      leftBtn.classList.toggle('is-pressed', held.left);
      rightBtn.classList.toggle('is-pressed', held.right);
    };

    const resolveDir = (ev) => {
      const leftRect = leftBtn.getBoundingClientRect();
      const rightRect = rightBtn.getBoundingClientRect();
      const midX = (leftRect.right + rightRect.left) / 2;
      return ev.clientX < midX ? 'left' : 'right';
    };

    dpadEl.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      audio.unlock();
      if (activeId !== null) return;
      activeId = ev.pointerId;
      try {
        dpadEl.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore if unsupported
      }
      if (ev.target.closest('#touch-left')) applyDir('left');
      else if (ev.target.closest('#touch-right')) applyDir('right');
      else applyDir(resolveDir(ev));
    });

    dpadEl.addEventListener('pointermove', (ev) => {
      if (activeId === null || ev.pointerId !== activeId) return;
      applyDir(resolveDir(ev));
    });

    const end = (ev) => {
      if (activeId === null || (ev && ev.pointerId !== activeId)) return;
      activeId = null;
      applyDir(null);
    };
    dpadEl.addEventListener('pointerup', end);
    dpadEl.addEventListener('pointercancel', end);
    dpadEl.addEventListener('lostpointercapture', end);
  }

  function bindEvents() {
    const onResize = () => {
      renderer.resize();
      if (wasmExports) renderer.render(snapshot);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) dom.frame.classList.remove('is-fullscreen');
      syncFullscreenButton();
      onResize();
    });
    document.addEventListener('webkitfullscreenchange', () => {
      if (!document.webkitFullscreenElement) dom.frame.classList.remove('is-fullscreen');
      syncFullscreenButton();
      onResize();
    });

    reducedMotionQuery.addEventListener('change', (ev) => {
      renderer.setReducedMotion(ev.matches);
    });

    document.addEventListener('visibilitychange', () => {
      audio.setPaused(document.hidden);
      if (!document.hidden) resumeLoop();
    });

    window.addEventListener('keydown', (ev) => {
      if (flow.mode === 'intro_scroll' || flow.mode === 'outro_scroll') {
        if ((ev.code === 'Space' || ev.code === 'Enter') && !ev.repeat) {
          ev.preventDefault();
          confirmScrollAction();
        }
        return;
      }

      if (flow.mode === 'intro_dialogue' || flow.mode === 'outro_dialogue') {
        if ((ev.code === 'Space' || ev.code === 'Enter') && !ev.repeat) {
          ev.preventDefault();
          audio.unlock();
          dialogue.advance();
          renderDialogueUI();
        }
        return;
      }

      if (flow.mode !== 'playing') return;

      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
        held.left = true;
      } else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
        held.right = true;
      } else if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
        if (document.activeElement && document.activeElement.tagName === 'BUTTON' && ev.code === 'Space') return;
        ev.preventDefault();
        audio.unlock();
        if (!ev.repeat) jumpQueued = true;
        held.jump = true;
      } else if (ev.code === 'KeyJ' || ev.code === 'KeyZ') {
        ev.preventDefault();
        audio.unlock();
        if (!ev.repeat && !held.attack) atkPressQueued = true;
        held.attack = true;
      } else if (ev.code === 'KeyE' && !ev.repeat) {
        audio.unlock();
        interactQueued = true;
      } else if ((ev.code === 'KeyQ' || ev.code === 'Digit1' || ev.code === 'Digit2') && !ev.repeat) {
        audio.unlock();
        if (
          ev.code === 'KeyQ' ||
          (ev.code === 'Digit1' && snapshot.player.weaponKind !== 0) ||
          (ev.code === 'Digit2' && snapshot.player.weaponKind !== 1)
        ) {
          weaponSwitchQueued = true;
        }
      } else if (ev.code === 'KeyR' && !ev.repeat) {
        restartStageImmediate(snapshot.stageId || selectedStage);
      } else if (ev.code === 'KeyM' && !ev.repeat) {
        audio.unlock();
        audio.setMuted(!audio.isMuted());
        syncSoundButton();
      }
    });

    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') held.left = false;
      else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') held.right = false;
      else if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') held.jump = false;
      else if (ev.code === 'KeyJ' || ev.code === 'KeyZ') {
        held.attack = false;
        atkReleaseQueued = true;
      }
    });

    dom.canvas.addEventListener('pointerdown', (ev) => {
      if (flow.mode !== 'playing' || ev.pointerType === 'touch' || ev.button !== 0) return;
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

    dom.touchControls.addEventListener('contextmenu', (ev) => ev.preventDefault());
    bindTouchDpad(dom.touchDpad, dom.touchLeft, dom.touchRight);
    bindTouch(dom.touchWeapon, () => { weaponSwitchQueued = true; }, () => {});
    bindTouch(dom.touchInteract, () => { interactQueued = true; }, () => {});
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

    dom.dlgBox.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest('#btn-dlg-skip')) return;
      audio.unlock();
      dialogue.advance();
      renderDialogueUI();
    });
    dom.btnDlgSkip.addEventListener('click', (ev) => {
      ev.stopPropagation();
      audio.unlock();
      dialogue.skip();
    });

    dom.btnScrollPrimary.addEventListener('click', () => confirmScrollAction());
    dom.btnScrollReplay.addEventListener('click', () => {
      flow.replayCurrentStage();
      openStageCampaign(flow.stageId);
    });

    dom.btnWeapon.addEventListener('click', (ev) => {
      if (ev.detail > 0) dom.btnWeapon.blur();
      audio.unlock();
      weaponSwitchQueued = true;
    });

    dom.btnStage1.addEventListener('click', () => {
      selectedStage = STAGE_DESERT;
      syncStageButtons();
    });
    dom.btnStage2.addEventListener('click', () => {
      selectedStage = STAGE_CITY;
      syncStageButtons();
    });
    dom.btnStage3.addEventListener('click', () => {
      selectedStage = STAGE_VALLEY;
      syncStageButtons();
    });

    dom.btnStart.addEventListener('click', () => {
      if (isTouchDevice) enterFullscreenLandscape();
      openStageCampaign(selectedStage);
    });
    dom.btnRestart.addEventListener('click', () => restartStageImmediate(snapshot.stageId || selectedStage));

    dom.btnFullscreen.addEventListener('click', (ev) => {
      if (ev.detail > 0) dom.btnFullscreen.blur();
      toggleFullscreen();
    });
    dom.btnRotateFs.addEventListener('click', () => {
      enterFullscreenLandscape();
    });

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

  function validateWasmExports(exports) {
    if (!exports || typeof exports.game_state_size !== 'function') {
      throw new Error('Exportação game_state_size ausente');
    }
    const size = exports.game_state_size() >>> 0;
    if (size !== EXPECTED_STATE_SIZE) {
      throw new Error(`Tamanho inesperado de GameState: ${size}`);
    }
    if (typeof exports.game_start_stage !== 'function') {
      throw new Error('Exportação game_start_stage ausente');
    }
    if (typeof exports.blood_alloc !== 'function') {
      throw new Error('Exportação blood_alloc ausente');
    }
    return exports;
  }

  async function loadWasm() {
    const embedded = window.CaminhoDeserto && window.CaminhoDeserto.WASM_B64;
    if (embedded && typeof fetch !== 'function') {
      const res = await WebAssembly.instantiate(decodeWasmBase64(embedded), {});
      return validateWasmExports(res.instance.exports);
    }

    try {
      const response = await fetch(WASM_URL, { cache: 'no-cache' });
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
      return validateWasmExports(result.instance.exports);
    } catch (err) {
      if (embedded) {
        const res = await WebAssembly.instantiate(decodeWasmBase64(embedded), {});
        return validateWasmExports(res.instance.exports);
      }
      throw err;
    }
  }

  async function init() {
    syncSoundButton();
    syncStageButtons();
    syncFullscreenButton();
    syncOverlaysAndControls();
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

      if (pendingStartStage > 0) openStageCampaign(pendingStartStage);
    } catch (err) {
      console.error('Erro ao iniciar Caminho do Deserto:', err);
      const detail = err && err.message ? ` (${err.message})` : '';
      dom.overlayTitle.querySelector('.game-subtitle').textContent =
        `Não foi possível carregar o módulo WebAssembly${detail}.`;
      dom.btnStart.disabled = true;
    }
  }

  init();
})();
