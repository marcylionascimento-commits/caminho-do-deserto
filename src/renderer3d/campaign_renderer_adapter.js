// Adapter bridging web/main.js's DesertRenderer interface to KingdomScene25D (Three.js + Hi-Bit Pixel Art).
// Exposes window.CaminhoDeserto.createKingdomCampaignRenderer(canvas, reducedMotion).

import { KingdomSpriteAtlas } from './kingdom_atlas.js';
import { KingdomScene25D } from './scene_25d.js?v=0.8.2';

function createAdapter(scene25d, canvas) {
  let lastDt = 1 / 60;
  let animTime = 0;
  let lastFrameMs = performance.now();
  let smoothFps = 60;

  const resize = () => {
    const parent = canvas.parentElement || document.body;
    const rect = parent.getBoundingClientRect();
    scene25d.resize(rect.width || window.innerWidth, rect.height || window.innerHeight);
  };

  resize();

  return {
    isHD2D: true,
    scene25d,
    resize,
    setReducedMotion(flag) {
      scene25d.reducedMotion = Boolean(flag);
    },
    clearEffects() {
      scene25d.clearEffects();
      lastDt = 1 / 60;
    },
    updateEffects(dt) {
      const clamped = Number.isFinite(dt) ? Math.min(0.05, Math.max(0, dt)) : 1 / 60;
      lastDt = clamped;
      animTime += clamped;
    },
    render(snapshot) {
      const now = performance.now();
      const frameDelta = (now - lastFrameMs) / 1000;
      lastFrameMs = now;
      if (frameDelta > 0.001 && frameDelta < 1) {
        smoothFps = smoothFps * 0.9 + (1 / frameDelta) * 0.1;
      }
      const time = Number.isFinite(snapshot.worldTime) ? snapshot.worldTime : animTime;
      const dt = lastDt > 0 ? lastDt : 1 / 60;
      scene25d.render(snapshot, time, dt, Math.round(smoothFps));
    },
    triggerShake(intensity) {
      scene25d.triggerShake(intensity);
    },
    spawnDust(x, y, dir = 0, mounted = false) {
      scene25d.spawnDust(x, y, dir, mounted);
    },
    spawnSparks(x, y, hex = '#ffe082') {
      scene25d.spawnSparks(x, y, hex);
    },
    spawnWaterBurst(x, y) {
      scene25d.spawnWaterBurst(x, y);
    },
    spawnArmorBurst(x, y) {
      scene25d.spawnArmorBurst(x, y);
    },
    spawnSmoothStoneBurst(x, y) {
      scene25d.spawnSmoothStoneBurst(x, y);
    },
    spawnAltarBurst(x, y) {
      scene25d.spawnAltarBurst(x, y);
    },
    dispose() {
      scene25d.dispose();
    },
  };
}

async function createKingdomCampaignRenderer(canvas, reducedMotion = false) {
  const atlas = new KingdomSpriteAtlas('assets/kingdom');
  await atlas.loadAll();
  const scene25d = new KingdomScene25D(canvas, null, atlas);
  scene25d.reducedMotion = Boolean(reducedMotion);
  return createAdapter(scene25d, canvas);
}

window.CaminhoDeserto = window.CaminhoDeserto || {};
window.CaminhoDeserto.createKingdomCampaignRenderer = createKingdomCampaignRenderer;
window.dispatchEvent(new CustomEvent('kingdom-renderer-ready'));
