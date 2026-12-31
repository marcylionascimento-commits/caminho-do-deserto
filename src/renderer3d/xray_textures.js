// Cached pixel-art X-ray skeleton textures (for Corte da Unção special death)
// and dropped weapon sprites (for normal fainting deaths).
// Created once at scene boot -> zero per-frame allocations.

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  return c;
}

function toNearestTex(THREE, canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function r(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawHumanoidXray(ctx) {
  // Charred dark silhouette + amber rim
  r(ctx, 20, 4, 24, 20, '#ff8e1a');
  r(ctx, 22, 6, 20, 16, '#120806');
  r(ctx, 14, 24, 36, 26, '#ff8e1a');
  r(ctx, 16, 26, 32, 22, '#120806');
  r(ctx, 18, 48, 28, 15, '#ff8e1a');
  r(ctx, 20, 48, 24, 13, '#120806');

  // Glowing white-cyan skull
  r(ctx, 25, 8, 14, 10, '#fffce8');
  r(ctx, 27, 17, 10, 4, '#fffce8');
  r(ctx, 27, 11, 3, 4, '#120806');
  r(ctx, 34, 11, 3, 4, '#120806');
  r(ctx, 31, 15, 2, 2, '#120806');

  // Spine & ribcage
  r(ctx, 30, 21, 4, 24, '#e6f7ff');
  r(ctx, 21, 25, 22, 3, '#fffce8');
  r(ctx, 22, 30, 20, 3, '#e6f7ff');
  r(ctx, 23, 35, 18, 3, '#e6f7ff');
  r(ctx, 25, 40, 14, 2, '#e6f7ff');

  // Pelvis & limb bones
  r(ctx, 23, 43, 18, 4, '#fffce8');
  r(ctx, 23, 47, 4, 13, '#e6f7ff');
  r(ctx, 37, 47, 4, 13, '#e6f7ff');
  // Arms raised in shock
  r(ctx, 12, 22, 6, 4, '#e6f7ff');
  r(ctx, 10, 16, 4, 8, '#fffce8');
  r(ctx, 46, 22, 6, 4, '#e6f7ff');
  r(ctx, 50, 16, 4, 8, '#fffce8');
}

function drawQuadrupedXray(ctx) {
  // Amber rim charred beast silhouette
  r(ctx, 6, 18, 52, 26, '#ff8e1a');
  r(ctx, 8, 20, 48, 22, '#120806');
  r(ctx, 42, 10, 18, 18, '#ff8e1a');
  r(ctx, 44, 12, 14, 14, '#120806');
  // Four legs silhouette
  r(ctx, 10, 42, 10, 19, '#ff8e1a');
  r(ctx, 12, 42, 6, 17, '#120806');
  r(ctx, 40, 42, 10, 19, '#ff8e1a');
  r(ctx, 42, 42, 6, 17, '#120806');

  // Glowing beast skull
  r(ctx, 46, 14, 10, 9, '#fffce8');
  r(ctx, 52, 19, 6, 4, '#e6f7ff');
  r(ctx, 50, 16, 3, 2, '#120806');

  // Arched spine & ribcage
  r(ctx, 14, 24, 32, 4, '#fffce8');
  r(ctx, 20, 28, 3, 11, '#e6f7ff');
  r(ctx, 26, 28, 3, 12, '#e6f7ff');
  r(ctx, 32, 28, 3, 12, '#e6f7ff');
  r(ctx, 38, 28, 3, 11, '#e6f7ff');

  // Leg bones
  r(ctx, 14, 34, 3, 23, '#e6f7ff');
  r(ctx, 20, 40, 3, 17, '#e6f7ff');
  r(ctx, 42, 34, 3, 23, '#e6f7ff');
  r(ctx, 48, 40, 3, 17, '#e6f7ff');
}

function drawGoliathXray(ctx) {
  // Colossal rim silhouette
  r(ctx, 16, 2, 32, 22, '#ff8e1a');
  r(ctx, 18, 4, 28, 18, '#120806');
  r(ctx, 6, 22, 52, 26, '#ff8e1a');
  r(ctx, 8, 24, 48, 22, '#120806');
  r(ctx, 14, 46, 36, 17, '#ff8e1a');
  r(ctx, 16, 46, 32, 15, '#120806');

  // Massive horned/crested skull
  r(ctx, 22, 6, 20, 12, '#fffce8');
  r(ctx, 25, 17, 14, 4, '#e6f7ff');
  r(ctx, 25, 10, 4, 4, '#120806');
  r(ctx, 35, 10, 4, 4, '#120806');
  r(ctx, 30, 14, 4, 2, '#120806');

  // Broad spine & massive ribcage
  r(ctx, 29, 21, 6, 25, '#fffce8');
  r(ctx, 15, 25, 34, 4, '#fffce8');
  r(ctx, 17, 31, 30, 4, '#e6f7ff');
  r(ctx, 19, 37, 26, 3, '#e6f7ff');
  r(ctx, 21, 43, 22, 4, '#fffce8');

  // Heavy femur/tibia bones + shoulders
  r(ctx, 9, 24, 6, 16, '#e6f7ff');
  r(ctx, 49, 24, 6, 16, '#e6f7ff');
  r(ctx, 20, 47, 6, 14, '#e6f7ff');
  r(ctx, 38, 47, 6, 14, '#e6f7ff');
}

export function createXrayTextureSet(THREE) {
  return {
    humanoid: toNearestTex(THREE, makeCanvas(64, 64, drawHumanoidXray)),
    quadruped: toNearestTex(THREE, makeCanvas(64, 64, drawQuadrupedXray)),
    goliath: toNearestTex(THREE, makeCanvas(64, 64, drawGoliathXray)),
  };
}

export function createDroppedWeaponTextures(THREE) {
  return {
    spear: toNearestTex(THREE, makeCanvas(32, 32, (ctx) => {
      r(ctx, 2, 14, 24, 4, '#1c1018');
      r(ctx, 3, 15, 21, 2, '#7c5330');
      r(ctx, 23, 12, 8, 8, '#1c1018');
      r(ctx, 24, 14, 6, 4, '#c7b89c');
    })),
    shield: toNearestTex(THREE, makeCanvas(32, 32, (ctx) => {
      r(ctx, 7, 5, 18, 22, '#1c1018');
      r(ctx, 9, 7, 14, 18, '#6e4e2a');
      r(ctx, 11, 9, 10, 14, '#b88b4a');
      r(ctx, 14, 14, 4, 4, '#e5c171');
    })),
    bow: toNearestTex(THREE, makeCanvas(32, 32, (ctx) => {
      r(ctx, 6, 12, 20, 4, '#1c1018');
      r(ctx, 8, 13, 16, 2, '#8b5e34');
      r(ctx, 7, 16, 18, 2, '#e8dcc6');
    })),
    staff: toNearestTex(THREE, makeCanvas(32, 32, (ctx) => {
      r(ctx, 2, 15, 26, 4, '#1c1018');
      r(ctx, 3, 16, 23, 2, '#8a5d36');
      r(ctx, 25, 11, 5, 8, '#1c1018');
      r(ctx, 26, 12, 3, 6, '#9c6e44');
    })),
  };
}
