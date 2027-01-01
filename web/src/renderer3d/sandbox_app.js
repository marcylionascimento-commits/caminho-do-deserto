// Entry point for the Kingdom-inspired HD-2D Sandbox (Blood WASM -> Three.js 2.5D).
// Locked to 30 FPS rendering with fixed-timestep 60 Hz Blood physics accumulator.

import {
  BloodWasmBridge,
  GROUND_Y,
  WEAPON_SLING,
  ATK_PRAYING,
  INPUT_LEFT,
  INPUT_RIGHT,
  INPUT_JUMP_HELD,
  INPUT_JUMP_PRESSED,
  INPUT_ATTACK_HELD,
  INPUT_ATTACK_PRESSED,
  INPUT_ATTACK_RELEASED,
  INPUT_SWITCH_WEAPON,
  INPUT_SPECIAL,
  INPUT_PRAY,
  EVENT_JUMP,
  EVENT_LAND,
  EVENT_SLASH,
  EVENT_SLING,
  EVENT_ANOINTED_STONE,
  EVENT_CHARGE_READY,
  EVENT_SPECIAL,
  EVENT_SPECIAL_FAIL,
  EVENT_HIT_ENEMY,
  EVENT_ENEMY_KO,
  EVENT_BLOCKED,
  EVENT_BOSS_STUN,
  EVENT_BOSS_SLAM,
  EVENT_BOSS_PHASE,
  EVENT_SPEAR_EMBED,
  EVENT_BOSS_KNEEL,
  EVENT_SWORD_UNLOCK,
  EVENT_PLAYER_HIT,
  EVENT_ALTAR,
  EVENT_ALTAR_IGNITE_PILLAR,
  EVENT_WEAPON_SWITCH,
  EVENT_WATER,
  EVENT_ARMOR_PICKUP,
  EVENT_SMOOTH_STONE,
  ENEMY_BEAR,
  ENEMY_LION,
  ENEMY_GOLIATH,
} from './blood_bridge.js';
import { KingdomScene25D } from './scene_25d.js?v=0.8.2';
import { KingdomSpriteAtlas } from './kingdom_atlas.js';

const FRAME_INTERVAL_MS = 1000 / 30;
const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 4;

const dom = {
  stage: document.getElementById('sb-stage'),
  glCanvas: document.getElementById('sb-gl-canvas'),
  debugCanvas: document.getElementById('sb-debug-canvas'),
  preloader: document.getElementById('sb-preloader'),
  preFill: document.getElementById('sb-pre-fill'),
  preText: document.getElementById('sb-pre-text'),
  barHp: document.getElementById('sb-bar-hp'),
  barArmor: document.getElementById('sb-bar-armor'),
  barWater: document.getElementById('sb-bar-water'),
  barAnoint: document.getElementById('sb-bar-anoint'),
  trackAnoint: document.getElementById('sb-track-anoint'),
  toast: document.getElementById('sb-toast'),
  actionsMenu: document.getElementById('sb-actions-menu'),
  btnDrawer: document.getElementById('sb-btn-drawer'),
  btnFs: document.getElementById('sb-btn-fs'),
  btnFsMobile: document.getElementById('sb-btn-fs-mobile'),
  btnPauseMobile: document.getElementById('sb-btn-pause-mobile'),
  rotatePill: document.getElementById('sb-rotate-pill'),
  btnWeapon: document.getElementById('sb-btn-weapon'),
  btnMount: document.getElementById('sb-btn-mount'),
  btnBear: document.getElementById('sb-btn-bear'),
  btnLion: document.getElementById('sb-btn-lion'),
  btnGoliath: document.getElementById('sb-btn-goliath'),
  btnDebug: document.getElementById('sb-btn-debug'),
  btnPause: document.getElementById('sb-btn-pause'),
  pauseOverlay: document.getElementById('sb-pause-overlay'),
  btnResume: document.getElementById('sb-btn-resume'),
  btnRestart: document.getElementById('sb-btn-restart'),
  touchControls: document.getElementById('sb-touch-controls'),
  touchDpad: document.getElementById('sb-touch-dpad'),
  touchLeft: document.getElementById('sb-touch-left'),
  touchRight: document.getElementById('sb-touch-right'),
  touchAttack: document.getElementById('sb-touch-attack'),
  touchJump: document.getElementById('sb-touch-jump'),
  touchSpecial: document.getElementById('sb-touch-special'),
  touchMount: document.getElementById('sb-touch-mount'),
  touchWeapon: document.getElementById('sb-touch-weapon'),
  touchPray: document.getElementById('sb-touch-pray'),
};

const bridge = new BloodWasmBridge();
const audio = window.CaminhoDeserto?.DesertAudio ? new window.CaminhoDeserto.DesertAudio() : null;
let scene25d = null;
let paused = false;
let toastTimer = 0;
let insufficientTimer = 0;

const keys = new Set();
const touchHeld = { left: false, right: false, jump: false, attack: false };
let pendingJump = false;
let pendingAtkPress = false;
let pendingAtkRelease = false;
let pendingSwitchWeapon = false;
let pendingSpecial = false;
let pendingPray = false;

function setPreloader(pct, msg) {
  if (dom.preFill) dom.preFill.style.width = `${pct}%`;
  if (dom.preText) dom.preText.textContent = msg;
}

function showToast(msg, dur = 1.9) {
  if (!dom.toast) return;
  dom.toast.textContent = msg;
  dom.toast.classList.add('is-visible');
  toastTimer = dur;
}

function flashInsufficientAnoint() {
  insufficientTimer = 0.45;
  dom.trackAnoint?.classList.add('is-insufficient');
  dom.barAnoint?.classList.add('is-insufficient');
  audio?.playBlocked?.();
  showToast('Unção/Água insuficiente', 1.25);
}

function setDrawerOpen(open) {
  if (!dom.actionsMenu || !dom.btnDrawer) return;
  dom.actionsMenu.classList.toggle('is-drawer-open', open);
  dom.btnDrawer.setAttribute('aria-expanded', String(open));
  dom.btnDrawer.classList.toggle('is-active', open);
}

function clearInputs() {
  const wasAttacking =
    touchHeld.attack || keys.has('KeyE') || keys.has('KeyJ') || keys.has('KeyZ');
  keys.clear();
  touchHeld.left = false;
  touchHeld.right = false;
  touchHeld.jump = false;
  touchHeld.attack = false;
  pendingJump = false;
  pendingAtkPress = false;
  pendingAtkRelease = wasAttacking;
  pendingSwitchWeapon = false;
  pendingSpecial = false;
  pendingPray = false;
  dom.touchLeft?.classList.remove('is-pressed');
  dom.touchRight?.classList.remove('is-pressed');
  dom.touchJump?.classList.remove('is-pressed');
  dom.touchAttack?.classList.remove('is-pressed');
}

function setPaused(next) {
  paused = next;
  if (paused) setDrawerOpen(false);
  if (dom.pauseOverlay) {
    dom.pauseOverlay.classList.toggle('is-open', paused);
    dom.pauseOverlay.setAttribute('aria-hidden', String(!paused));
  }
  dom.btnPause?.classList.toggle('is-active', paused);
  dom.btnPauseMobile?.classList.toggle('is-active', paused);
  audio?.setPaused?.(paused || document.hidden);
  if (paused) clearInputs();
}

let lastMountedState = null;
let lastWeaponName = null;
let lastNearAltar = false;

function syncMountButtons(mounted) {
  const isMounted = Boolean(mounted);
  if (lastMountedState === isMounted) return;
  lastMountedState = isMounted;
  if (dom.btnMount) {
    dom.btnMount.classList.toggle('is-active', isMounted);
    dom.btnMount.textContent = isMounted ? 'Descer (M)' : 'Montar (M)';
  }
  if (dom.touchMount) {
    dom.touchMount.classList.toggle('is-active', isMounted);
    const tag = dom.touchMount.querySelector('.hd-touch-tag');
    if (tag) tag.textContent = isMounted ? 'Descer' : 'Montar';
  }
}

function syncWeaponButtons(weaponName) {
  if (lastWeaponName === weaponName) return;
  lastWeaponName = weaponName;
  const label = weaponName === 'SLING' ? 'Funda' : weaponName === 'SWORD' ? 'Espada' : 'Cajado';
  const isSling = weaponName === 'SLING';
  if (dom.btnWeapon) {
    dom.btnWeapon.textContent = `${label} (Q)`;
    dom.btnWeapon.classList.toggle('is-active', isSling);
  }
  if (dom.touchWeapon) {
    dom.touchWeapon.classList.toggle('is-active', isSling);
    const tag = dom.touchWeapon.querySelector('.hd-touch-tag');
    if (tag) tag.textContent = label;
  }
}

function syncPrayButton(nearAltar) {
  const show = Boolean(nearAltar);
  if (lastNearAltar === show) return;
  lastNearAltar = show;
  if (dom.touchPray) dom.touchPray.hidden = !show;
}

function toggleMount() {
  if (!bridge.exports || paused) return;
  audio?.unlock?.();
  bridge.toggleMount();
  const snap = bridge.getSnapshot();
  syncMountButtons(snap.player.mounted);
  showToast(snap.player.mounted ? 'Montado no Jumento' : 'A pé');
}

function spawnEnemyNearPlayer(kind, label, offsetX = 290) {
  if (!bridge.exports || paused) return;
  audio?.unlock?.();
  const snap = bridge.getSnapshot();
  const spawnX = Math.min(2280, Math.max(120, snap.player.x + offsetX));
  const slot = bridge.spawnEnemy(kind, spawnX, GROUND_Y);
  if (slot >= 0) {
    showToast(`${label} invocado`);
    if (kind === ENEMY_GOLIATH && scene25d) scene25d.triggerShake(0.32);
  }
  setDrawerOpen(false);
}

function toggleDebug() {
  if (!scene25d) return;
  scene25d.debugEnabled = !scene25d.debugEnabled;
  dom.btnDebug?.classList.toggle('is-active', scene25d.debugEnabled);
  setDrawerOpen(false);
}

function restartSandbox() {
  if (!bridge.exports) return;
  bridge.startSandbox();
  if (scene25d) scene25d.clearEffects();
  lastMountedState = null;
  lastWeaponName = null;
  lastNearAltar = false;
  syncMountButtons(false);
  syncWeaponButtons('STAFF');
  syncPrayButton(false);
  setPaused(false);
  showToast('Sandbox reiniciada');
}

function resizeScene() {
  if (!scene25d || !dom.glCanvas?.parentElement) return;
  const rect = dom.glCanvas.parentElement.getBoundingClientRect();
  scene25d.resize(Math.floor(rect.width), Math.floor(rect.height));
}

function toggleFullscreenLandscape() {
  const target = dom.stage || document.documentElement;
  if (!document.fullscreenElement) {
    const req = target.requestFullscreen || target.webkitRequestFullscreen;
    if (req) {
      Promise.resolve(req.call(target)).then(() => {
        if (screen.orientation?.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
        setTimeout(resizeScene, 120);
      }).catch(() => {});
    }
  } else {
    const ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (ex) {
      Promise.resolve(ex.call(document)).then(() => setTimeout(resizeScene, 120)).catch(() => {});
    }
  }
}

function buildInputMask(includeOneShots) {
  let mask = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA') || touchHeld.left) mask |= INPUT_LEFT;
  if (keys.has('ArrowRight') || keys.has('KeyD') || touchHeld.right) mask |= INPUT_RIGHT;
  if (keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || touchHeld.jump) mask |= INPUT_JUMP_HELD;
  if (keys.has('KeyE') || keys.has('KeyJ') || keys.has('KeyZ') || touchHeld.attack) mask |= INPUT_ATTACK_HELD;
  if (includeOneShots) {
    if (pendingJump) mask |= INPUT_JUMP_PRESSED;
    if (pendingAtkPress) mask |= INPUT_ATTACK_PRESSED;
    if (pendingAtkRelease) mask |= INPUT_ATTACK_RELEASED;
    if (pendingSwitchWeapon) mask |= INPUT_SWITCH_WEAPON;
    if (pendingSpecial) mask |= INPUT_SPECIAL;
    if (pendingPray) mask |= INPUT_PRAY;
    pendingJump = false;
    pendingAtkPress = false;
    pendingAtkRelease = false;
    pendingSwitchWeapon = false;
    pendingSpecial = false;
    pendingPray = false;
  }
  return mask;
}

function handleEvents(events, snap) {
  if (snap.lastDamage && snap.lastDamage.flags !== 0 && scene25d) {
    const ld = snap.lastDamage;
    if (ld.flags === 3) {
      scene25d.spawnFloatingText(ld.x, ld.y, '0 · BLOQUEADO', '#d8e4f0');
    } else if (ld.flags === 2) {
      scene25d.spawnFloatingText(ld.x, ld.y, `-${ld.value}!`, '#ffe66d');
    } else if (ld.flags === 1) {
      scene25d.spawnFloatingText(ld.x, ld.y, `-${ld.value}`, '#ff9f68');
    }
  }

  if (!events) return;
  const p = snap.player;
  if (events & EVENT_JUMP) { audio?.playJump?.(); scene25d?.spawnDust(p.x, p.y, p.facing, p.mounted === 1); }
  if (events & EVENT_LAND) { audio?.playLand?.(); scene25d?.spawnDust(p.x, p.y, 0, p.mounted === 1); }
  if (events & EVENT_SLASH) audio?.playSlash?.();
  if (events & EVENT_SLING) audio?.playSling?.();
  if (events & EVENT_ANOINTED_STONE) { audio?.playAnointedStone?.(); scene25d?.triggerShake(0.16); showToast('Pedra Poderosa!', 1.2); }
  if (events & EVENT_CHARGE_READY) { audio?.playChargeReady?.(); scene25d?.spawnSparks(p.x, p.y - 36, '#fff29c'); }
  if (events & EVENT_SPECIAL) { audio?.playSpecial?.(); scene25d?.triggerShake(0.24); showToast('Corte da Unção!', 1.4); }
  if (events & EVENT_SPECIAL_FAIL) flashInsufficientAnoint();
  if (events & EVENT_WEAPON_SWITCH) {
    audio?.playWeaponSwitch?.();
    const wName = p.equipped_weapon === 'SLING' ? 'Funda' : p.equipped_weapon === 'SWORD' ? 'Espada' : 'Cajado';
    showToast(`Arma: ${wName}`, 1.2);
  }
  if (events & EVENT_BLOCKED) { audio?.playBlocked?.(); scene25d?.spawnSparks(p.x + p.facing * 42, p.y - 34, '#d8e3ec'); }
  if (events & EVENT_HIT_ENEMY) { audio?.playHitEnemy?.(); scene25d?.spawnSparks(p.x + p.facing * 44, p.y - 30, '#ffe082'); scene25d?.triggerShake(0.14); }
  if (events & EVENT_ENEMY_KO) { audio?.playEnemyKo?.(); scene25d?.triggerShake(0.22); }
  if (events & EVENT_PLAYER_HIT) { audio?.playPlayerHit?.(); scene25d?.triggerShake(0.24); }
  if (events & EVENT_WATER) { audio?.playWater?.(); scene25d?.spawnWaterBurst(p.x, p.y - 26); }
  if (events & EVENT_ARMOR_PICKUP) { audio?.playArmorPickup?.(); scene25d?.spawnArmorBurst(p.x, p.y - 26); showToast('Proteção restaurada', 1.4); }
  if (events & EVENT_SMOOTH_STONE) { audio?.playSmoothStone?.(); scene25d?.spawnSmoothStoneBurst(p.x, p.y - 26); }
  if (events & EVENT_BOSS_SLAM) { audio?.playBossSlam?.(); scene25d?.triggerShake(0.32); }
  if (events & EVENT_BOSS_STUN) {
    audio?.playBossStun?.();
    scene25d?.triggerShake(0.36);
    scene25d?.spawnFloatingText(snap.lastDamage.x || p.x + 120, (snap.lastDamage.y || GROUND_Y - 96) - 18, 'ATORDOADO!', '#fff27a');
    showToast('Golias Atordoado! Ataque agora!', 2.2);
  }
  if (events & EVENT_BOSS_PHASE) { audio?.playBossPhase?.(); scene25d?.triggerShake(0.35); showToast(`Golias · Fase ${snap.bossPhase}`, 1.9); }
  if (events & EVENT_SPEAR_EMBED) { audio?.playSpearEmbed?.(); showToast('Lança cravada no chão!', 1.7); }
  if (events & EVENT_BOSS_KNEEL) { audio?.playBossKneel?.(); scene25d?.triggerShake(0.4); showToast('Golpe final!', 2.5); }
  if (events & EVENT_SWORD_UNLOCK) { audio?.playSwordUnlock?.(); showToast('Espada Conquistada!', 2.5); }
  if (events & EVENT_ALTAR_IGNITE_PILLAR) {
    audio?.playAltar?.();
    scene25d?.triggerShake(0.42);
    scene25d?.spawnAltarBurst(snap.firePillarX || p.x, GROUND_Y);
    showToast('Fogo do Céu · Altar Aceso!', 2.6);
  } else if (events & EVENT_ALTAR) {
    audio?.playAltar?.();
    scene25d?.spawnAltarBurst(p.x, p.y);
    showToast('Altar Ativado · Vida & Água restauradas', 2.2);
  }
}

function updateHud(snap) {
  const p = snap.player;
  if (dom.barHp) dom.barHp.style.width = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100))}%`;
  if (dom.barArmor) dom.barArmor.style.width = `${Math.max(0, Math.min(100, (p.armor / p.maxArmor) * 100))}%`;
  if (dom.barWater) dom.barWater.style.width = `${Math.max(0, Math.min(100, (p.stamina / p.maxStamina) * 100))}%`;
  if (dom.barAnoint) {
    const anointPct = p.stamina >= 30 ? 100 : (p.stamina / 30) * 100;
    dom.barAnoint.style.width = `${Math.max(0, Math.min(100, anointPct))}%`;
  }
  syncMountButtons(p.mounted);
  syncWeaponButtons(p.equipped_weapon);
  syncPrayButton(snap.nearAltarIdx >= 0 && p.attackState !== ATK_PRAYING && !paused);
}

function bindTouchButton(el, onDown, onUp = null) {
  if (!el) return;
  el.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    audio?.unlock?.();
    el.classList.add('is-pressed');
    if (el.setPointerCapture) {
      try { el.setPointerCapture(ev.pointerId); } catch (_) {}
    }
    onDown();
  });
  const end = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    el.classList.remove('is-pressed');
    if (onUp) onUp();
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
    dom.touchLeft?.classList.toggle('is-pressed', touchHeld.left);
    dom.touchRight?.classList.toggle('is-pressed', touchHeld.right);
  };
  dom.touchDpad.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    audio?.unlock?.();
    if (paused) return;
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
    dom.touchLeft?.classList.remove('is-pressed');
    dom.touchRight?.classList.remove('is-pressed');
  };
  dom.touchDpad.addEventListener('pointerup', clearDpad);
  dom.touchDpad.addEventListener('pointercancel', clearDpad);
  dom.touchDpad.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

function syncTouchVisibility() {
  if (!dom.touchControls) return;
  const hasTouch =
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;
  dom.touchControls.classList.toggle('is-touch-visible', hasTouch);
}

function bindEvents() {
  window.addEventListener('keydown', (ev) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1'].includes(ev.code)) {
      ev.preventDefault();
    }
    if (ev.repeat) return;

    const k = (ev.key || '').toLowerCase();
    if (ev.code === 'Escape' || ev.code === 'KeyP' || k === 'p' || k === 'escape') {
      setPaused(!paused);
      return;
    }
    if (ev.code === 'F1' || k === 'f1') {
      toggleDebug();
      return;
    }
    if (paused) return;

    audio?.unlock?.();
    if (ev.code === 'KeyM' || k === 'm') {
      toggleMount();
      return;
    }
    if (ev.code === 'KeyC' || k === 'c') {
      pendingSpecial = true;
      return;
    }
    if (ev.code === 'KeyF' || k === 'f') {
      pendingPray = true;
      return;
    }
    if (ev.code === 'KeyQ' || k === 'q') {
      pendingSwitchWeapon = true;
      return;
    }
    if (ev.code === 'Digit1' && bridge.snapshot?.player.weaponKind === WEAPON_SLING) {
      pendingSwitchWeapon = true;
      return;
    }
    if (ev.code === 'Digit2' && bridge.snapshot?.player.weaponKind !== WEAPON_SLING) {
      pendingSwitchWeapon = true;
      return;
    }

    keys.add(ev.code);
    if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
      pendingJump = true;
    }
    if (ev.code === 'KeyE' || ev.code === 'KeyJ' || ev.code === 'KeyZ') {
      pendingAtkPress = true;
    }
  });

  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.code);
    if (ev.code === 'KeyE' || ev.code === 'KeyJ' || ev.code === 'KeyZ') {
      pendingAtkRelease = true;
    }
  });

  window.addEventListener('blur', clearInputs);
  window.addEventListener('resize', () => {
    resizeScene();
    syncTouchVisibility();
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      resizeScene();
      syncTouchVisibility();
    }, 120);
  });
  document.addEventListener('fullscreenchange', () => {
    const fs = Boolean(document.fullscreenElement);
    dom.btnFs?.classList.toggle('is-active', fs);
    dom.btnFsMobile?.classList.toggle('is-active', fs);
    setTimeout(resizeScene, 120);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
    audio?.setPaused?.(document.hidden || paused);
  });

  document.addEventListener('pointerdown', (ev) => {
    if (!dom.actionsMenu?.classList.contains('is-drawer-open')) return;
    if (dom.actionsMenu.contains(ev.target) || dom.btnDrawer?.contains(ev.target)) return;
    setDrawerOpen(false);
  });

  dom.btnDrawer?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const isOpen = dom.actionsMenu?.classList.contains('is-drawer-open');
    setDrawerOpen(!isOpen);
    ev.currentTarget?.blur?.();
  });

  dom.btnWeapon?.addEventListener('click', (ev) => {
    if (!paused) pendingSwitchWeapon = true;
    setDrawerOpen(false);
    ev.currentTarget?.blur?.();
  });
  dom.btnMount?.addEventListener('click', (ev) => {
    toggleMount();
    setDrawerOpen(false);
    ev.currentTarget?.blur?.();
  });
  dom.btnBear?.addEventListener('click', (ev) => {
    spawnEnemyNearPlayer(ENEMY_BEAR, 'Urso Sírio', 280);
    ev.currentTarget?.blur?.();
  });
  dom.btnLion?.addEventListener('click', (ev) => {
    spawnEnemyNearPlayer(ENEMY_LION, 'Leão de Judá', 300);
    ev.currentTarget?.blur?.();
  });
  dom.btnGoliath?.addEventListener('click', (ev) => {
    spawnEnemyNearPlayer(ENEMY_GOLIATH, 'Golias de Gate', 360);
    ev.currentTarget?.blur?.();
  });
  dom.btnDebug?.addEventListener('click', (ev) => {
    toggleDebug();
    ev.currentTarget?.blur?.();
  });
  dom.btnFs?.addEventListener('click', (ev) => {
    toggleFullscreenLandscape();
    ev.currentTarget?.blur?.();
  });
  dom.btnFsMobile?.addEventListener('click', (ev) => {
    toggleFullscreenLandscape();
    ev.currentTarget?.blur?.();
  });
  dom.rotatePill?.addEventListener('click', (ev) => {
    toggleFullscreenLandscape();
    ev.currentTarget?.blur?.();
  });
  dom.btnPause?.addEventListener('click', (ev) => {
    setPaused(!paused);
    ev.currentTarget?.blur?.();
  });
  dom.btnPauseMobile?.addEventListener('click', (ev) => {
    setPaused(!paused);
    ev.currentTarget?.blur?.();
  });
  dom.btnResume?.addEventListener('click', (ev) => {
    setPaused(false);
    ev.currentTarget?.blur?.();
  });
  dom.btnRestart?.addEventListener('click', (ev) => {
    restartSandbox();
    ev.currentTarget?.blur?.();
  });

  bindTouchDpad();
  bindTouchButton(
    dom.touchJump,
    () => {
      if (paused) return;
      touchHeld.jump = true;
      pendingJump = true;
    },
    () => { touchHeld.jump = false; }
  );
  bindTouchButton(
    dom.touchAttack,
    () => {
      if (paused) return;
      touchHeld.attack = true;
      pendingAtkPress = true;
    },
    () => {
      touchHeld.attack = false;
      pendingAtkRelease = true;
    }
  );
  bindTouchButton(dom.touchSpecial, () => {
    if (!paused) pendingSpecial = true;
  });
  bindTouchButton(dom.touchWeapon, () => {
    if (!paused) pendingSwitchWeapon = true;
  });
  bindTouchButton(dom.touchMount, () => toggleMount());
  bindTouchButton(dom.touchPray, () => {
    if (!paused) pendingPray = true;
  });
}

async function boot() {
  try {
    setPreloader(15, 'Inicializando motor Blood (WASM)...');
    const inlineB64 = window.CaminhoDeserto?.WASM_B64 || null;
    await bridge.init('game.wasm?v=0.8.1-4916', inlineB64);

    setPreloader(30, 'Carregando sprites HD-2D (Hi-Bit Pixel Art)...');
    const kingdomAtlas = new KingdomSpriteAtlas('assets/kingdom');
    try {
      await kingdomAtlas.loadAll((done, total, label) => {
        const pct = 30 + Math.round((done / Math.max(1, total)) * 45);
        setPreloader(pct, `Carregando ${label}...`);
      });
    } catch (atlasErr) {
      console.warn('Kingdom atlas fallback to procedural sprites:', atlasErr);
    }

    setPreloader(78, 'Construindo cenário HD-2D & shader de água...');
    const parentRect = dom.glCanvas.parentElement.getBoundingClientRect();
    dom.debugCanvas.width = Math.max(320, Math.floor(parentRect.width));
    dom.debugCanvas.height = Math.max(180, Math.floor(parentRect.height));

    scene25d = new KingdomScene25D(dom.glCanvas, dom.debugCanvas, kingdomAtlas);
    scene25d.resize(Math.floor(parentRect.width), Math.floor(parentRect.height));

    setPreloader(86, 'Carregando fase Sandbox (2.400 px)...');
    const initialSnap = bridge.startSandbox();
    updateHud(initialSnap);
    syncTouchVisibility();
    bindEvents();

    setPreloader(100, 'Pronto!');
    requestAnimationFrame(() => dom.preloader?.classList.add('is-hidden'));

    let lastRenderMs = performance.now();
    let simAccum = 0;
    let renderTime = 0;
    let fpsAccum = 0;
    let fpsFrames = 0;
    let displayFps = 30;

    function tick(now) {
      requestAnimationFrame(tick);
      const elapsed = now - lastRenderMs;
      if (elapsed < FRAME_INTERVAL_MS - 1.5) {
        return;
      }
      // Phase-compensated frame lock at 30 FPS
      const frameDt = Math.min(0.1, Math.max(0.001, elapsed / 1000));
      lastRenderMs = now - Math.min(FRAME_INTERVAL_MS, Math.max(0, elapsed - FRAME_INTERVAL_MS));

      fpsAccum += frameDt;
      fpsFrames += 1;
      if (fpsAccum >= 0.5) {
        displayFps = Math.round(fpsFrames / fpsAccum);
        fpsAccum = 0;
        fpsFrames = 0;
      }

      if (!paused) {
        renderTime += frameDt;
        simAccum = Math.min(FIXED_DT * MAX_SUBSTEPS, simAccum + frameDt);
        let firstSubstep = true;
        while (simAccum >= FIXED_DT - 0.0001) {
          const ev = bridge.step(FIXED_DT, buildInputMask(firstSubstep));
          firstSubstep = false;
          simAccum -= FIXED_DT;
          handleEvents(ev, bridge.snapshot);
        }

        if (toastTimer > 0) {
          toastTimer -= frameDt;
          if (toastTimer <= 0) dom.toast?.classList.remove('is-visible');
        }
        if (insufficientTimer > 0) {
          insufficientTimer -= frameDt;
          if (insufficientTimer <= 0) {
            dom.trackAnoint?.classList.remove('is-insufficient');
            dom.barAnoint?.classList.remove('is-insufficient');
          }
        }
      }

      const snap = bridge.snapshot || bridge.getSnapshot();
      updateHud(snap);
      scene25d.render(snap, renderTime, paused ? 0 : frameDt, displayFps);
    }

    requestAnimationFrame(tick);
  } catch (err) {
    setPreloader(100, `Erro ao carregar WebGL/WASM: ${err.message}`);
    console.error(err);
  }
}

boot();
