// Entry point for the Kingdom-inspired HD-2D Sandbox (Blood WASM -> Three.js 2.5D).

import {
  BloodWasmBridge,
  GROUND_Y,
  INPUT_LEFT,
  INPUT_RIGHT,
  INPUT_JUMP_HELD,
  INPUT_JUMP_PRESSED,
  INPUT_ATTACK_HELD,
  INPUT_ATTACK_PRESSED,
  INPUT_ATTACK_RELEASED,
  EVENT_SPECIAL,
  EVENT_HIT_ENEMY,
  EVENT_BOSS_SLAM,
  EVENT_PLAYER_HIT,
  EVENT_ALTAR,
  ENEMY_BEAR,
  ENEMY_LION,
  ENEMY_GOLIATH,
} from './blood_bridge.js';
import { KingdomScene25D } from './scene_25d.js';
import { KingdomSpriteAtlas } from './kingdom_atlas.js';

const dom = {
  glCanvas: document.getElementById('sb-gl-canvas'),
  debugCanvas: document.getElementById('sb-debug-canvas'),
  preloader: document.getElementById('sb-preloader'),
  preFill: document.getElementById('sb-pre-fill'),
  preText: document.getElementById('sb-pre-text'),
  barHp: document.getElementById('sb-bar-hp'),
  barArmor: document.getElementById('sb-bar-armor'),
  barWater: document.getElementById('sb-bar-water'),
  barAnoint: document.getElementById('sb-bar-anoint'),
  toast: document.getElementById('sb-toast'),
  btnMount: document.getElementById('sb-btn-mount'),
  btnBear: document.getElementById('sb-btn-bear'),
  btnLion: document.getElementById('sb-btn-lion'),
  btnGoliath: document.getElementById('sb-btn-goliath'),
  btnDebug: document.getElementById('sb-btn-debug'),
  btnPause: document.getElementById('sb-btn-pause'),
  pauseOverlay: document.getElementById('sb-pause-overlay'),
  btnResume: document.getElementById('sb-btn-resume'),
  btnRestart: document.getElementById('sb-btn-restart'),
};

const bridge = new BloodWasmBridge();
let scene25d = null;
let paused = false;
let toastTimer = 0;

const keys = new Set();
let pendingJump = false;
let pendingAtkPress = false;
let pendingAtkRelease = false;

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

function setPaused(next) {
  paused = next;
  if (dom.pauseOverlay) {
    dom.pauseOverlay.classList.toggle('is-open', paused);
    dom.pauseOverlay.setAttribute('aria-hidden', String(!paused));
  }
  if (dom.btnPause) dom.btnPause.classList.toggle('is-active', paused);
  if (paused) {
    keys.clear();
    pendingJump = false;
    pendingAtkPress = false;
    pendingAtkRelease = false;
  }
}

function toggleMount() {
  if (!bridge.exports || paused) return;
  bridge.toggleMount();
  const snap = bridge.getSnapshot();
  if (dom.btnMount) {
    dom.btnMount.classList.toggle('is-active', Boolean(snap.player.mounted));
    dom.btnMount.textContent = snap.player.mounted ? 'Descer (M)' : 'Montar (M)';
  }
  showToast(snap.player.mounted ? 'Montado no Jumento' : 'A pé');
}

function spawnEnemyNearPlayer(kind, label, offsetX = 290) {
  if (!bridge.exports || paused) return;
  const snap = bridge.getSnapshot();
  const spawnX = Math.min(2280, Math.max(120, snap.player.x + offsetX));
  const slot = bridge.spawnEnemy(kind, spawnX, GROUND_Y);
  if (slot >= 0) {
    showToast(`${label} invocado`);
    if (kind === ENEMY_GOLIATH && scene25d) scene25d.triggerShake(0.32);
  }
}

function castSpecialWave() {
  if (!bridge.exports || paused) return;
  const ev = bridge.castSpecial();
  if (ev & EVENT_SPECIAL) {
    showToast('Corte da Unção!');
    if (scene25d) scene25d.triggerShake(0.24);
  } else {
    showToast('Água/Stamina insuficiente');
  }
}

function toggleDebug() {
  if (!scene25d) return;
  scene25d.debugEnabled = !scene25d.debugEnabled;
  if (dom.btnDebug) dom.btnDebug.classList.toggle('is-active', scene25d.debugEnabled);
}

function restartSandbox() {
  if (!bridge.exports) return;
  bridge.startSandbox();
  if (scene25d) scene25d.builtLevelKey = '';
  if (dom.btnMount) {
    dom.btnMount.classList.remove('is-active');
    dom.btnMount.textContent = 'Montar (M)';
  }
  setPaused(false);
  showToast('Sandbox reiniciada');
}

function buildInputMask() {
  let mask = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) mask |= INPUT_LEFT;
  if (keys.has('ArrowRight') || keys.has('KeyD')) mask |= INPUT_RIGHT;
  if (keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW')) mask |= INPUT_JUMP_HELD;
  if (keys.has('KeyE') || keys.has('KeyJ') || keys.has('KeyZ')) mask |= INPUT_ATTACK_HELD;
  if (pendingJump) mask |= INPUT_JUMP_PRESSED;
  if (pendingAtkPress) mask |= INPUT_ATTACK_PRESSED;
  if (pendingAtkRelease) mask |= INPUT_ATTACK_RELEASED;
  pendingJump = false;
  pendingAtkPress = false;
  pendingAtkRelease = false;
  return mask;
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

    if (ev.code === 'KeyM' || k === 'm') {
      toggleMount();
      return;
    }
    if (ev.code === 'KeyC' || k === 'c') {
      castSpecialWave();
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

  window.addEventListener('resize', () => {
    if (!scene25d) return;
    const rect = dom.glCanvas.parentElement.getBoundingClientRect();
    scene25d.resize(Math.floor(rect.width), Math.floor(rect.height));
  });

  dom.btnMount?.addEventListener('click', toggleMount);
  dom.btnBear?.addEventListener('click', () => spawnEnemyNearPlayer(ENEMY_BEAR, 'Urso Sírio', 280));
  dom.btnLion?.addEventListener('click', () => spawnEnemyNearPlayer(ENEMY_LION, 'Leão de Judá', 300));
  dom.btnGoliath?.addEventListener('click', () => spawnEnemyNearPlayer(ENEMY_GOLIATH, 'Golias de Gate', 360));
  dom.btnDebug?.addEventListener('click', toggleDebug);
  dom.btnPause?.addEventListener('click', () => setPaused(!paused));
  dom.btnResume?.addEventListener('click', () => setPaused(false));
  dom.btnRestart?.addEventListener('click', restartSandbox);
}

async function boot() {
  try {
    setPreloader(15, 'Inicializando motor Blood (WASM)...');
    const inlineB64 = window.CaminhoDeserto?.WASM_B64 || null;
    await bridge.init('game.wasm?v=0.4.2-4448', inlineB64);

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
    bindEvents();

    setPreloader(100, 'Pronto!');
    requestAnimationFrame(() => dom.preloader?.classList.add('is-hidden'));

    let lastTime = performance.now();
    let renderTime = 0;
    let fpsAccum = 0;
    let fpsFrames = 0;
    let displayFps = 60;

    function tick(now) {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      fpsAccum += rawDt;
      fpsFrames += 1;
      if (fpsAccum >= 0.4) {
        displayFps = Math.round(fpsFrames / fpsAccum);
        fpsAccum = 0;
        fpsFrames = 0;
      }

      if (!paused) {
        renderTime += rawDt;
        const events = bridge.step(rawDt, buildInputMask());
        if (events & EVENT_HIT_ENEMY) scene25d.triggerShake(0.14);
        if (events & EVENT_PLAYER_HIT) scene25d.triggerShake(0.24);
        if (events & EVENT_BOSS_SLAM) scene25d.triggerShake(0.35);
        if (events & EVENT_ALTAR) showToast('Altar Ativado · Vida & Água restauradas');

        if (toastTimer > 0) {
          toastTimer -= rawDt;
          if (toastTimer <= 0) dom.toast?.classList.remove('is-visible');
        }
      }

      const snap = bridge.getSnapshot();
      updateHud(snap);
      scene25d.render(snap, renderTime, paused ? 0 : rawDt, displayFps);
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  } catch (err) {
    setPreloader(100, `Erro ao carregar WebGL/WASM: ${err.message}`);
    console.error(err);
  }
}

boot();
