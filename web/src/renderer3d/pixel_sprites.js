// Hi-Bit Pixel Art procedural sprite & environment texture atlas (Kingdom: Two Crowns inspired).
// Zero external .glb dependencies. Every texture uses THREE.NearestFilter for crisp HD-2D pixels.

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function toPixelTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ---------- Sober adolescent David (foot) ----------
function drawDavidFrame(variant, frameIdx) {
  const { c, ctx } = makeCanvas(40, 48);
  const legOff = variant === 'run' ? [[-3, 3], [0, 0], [3, -3], [0, 0]][frameIdx % 4] : [0, 0];
  const bob = variant === 'idle' ? (frameIdx % 2) : variant === 'run' ? (frameIdx % 2 === 0 ? -1 : 0) : 0;
  const cloakWave = variant === 'run' ? (frameIdx % 2 === 0 ? -4 : -2) : variant === 'jump' ? -3 : (frameIdx % 2 === 0 ? -1 : 0);

  // Flowing crimson cloak (Kingdom-style trailing silhouette)
  px(ctx, 11 + cloakWave, 16 + bob, 9, 20, '#6e1d26');
  px(ctx, 9 + cloakWave, 22 + bob, 7, 15, '#52131b');
  px(ctx, 13 + cloakWave, 16 + bob, 5, 11, '#9d2b36'); // warm rim catch

  // Boots & legs
  const lx = 17 + legOff[0];
  const rx = 21 + legOff[1];
  const liftL = variant === 'jump' ? -3 : 0;
  const liftR = variant === 'jump' ? -1 : 0;
  px(ctx, lx, 36 + liftL, 4, 8, '#3f281b');
  px(ctx, rx, 36 + liftR, 4, 8, '#2d1c12');
  px(ctx, lx - 1, 43 + liftL, 5, 3, '#1e120c');
  px(ctx, rx - 1, 43 + liftR, 5, 3, '#1e120c');

  // Cream/linen tunic (adolescent slender proportion)
  px(ctx, 16, 17 + bob, 9, 19, '#e7d7b8');
  px(ctx, 16, 17 + bob, 3, 18, '#bba482'); // back shadow
  px(ctx, 22, 18 + bob, 3, 17, '#f8edd2'); // sunset front rim
  px(ctx, 15, 29 + bob, 11, 2, '#694022'); // leather belt
  px(ctx, 20, 29 + bob, 2, 2, '#e2b65a'); // bronze buckle
  // Crimson shoulder sash
  px(ctx, 16, 17 + bob, 9, 3, '#9a2934');
  px(ctx, 18, 19 + bob, 4, 10, '#81202a');

  // Head (serious/adolescent ~1:5.5 ratio, NOT chibi)
  px(ctx, 17, 7 + bob, 7, 9, '#d8a67d');
  px(ctx, 22, 8 + bob, 2, 6, '#f0c49a'); // sunlit cheek
  px(ctx, 22, 10 + bob, 1, 1, '#261812'); // sharp dark eye
  px(ctx, 16, 6 + bob, 8, 4, '#3d2415'); // dark wavy hair
  px(ctx, 15, 8 + bob, 2, 5, '#2b180e');
  px(ctx, 16, 7 + bob, 8, 2, '#b8353c'); // crimson headband
  px(ctx, 12 + cloakWave, 8 + bob, 4, 1, '#98262e'); // trailing ribbon

  // Arm & weapon
  const isAtk = variant === 'attack' || variant === 'special';
  if (variant === 'special') {
    px(ctx, 23, 15 + bob, 7, 3, '#d8a67d');
    // Glowing golden anointed blade / staff
    px(ctx, 29, 4 + bob, 3, 22, '#ffe89c');
    px(ctx, 30, 6 + bob, 2, 18, '#ffffff');
    px(ctx, 27, 17 + bob, 7, 2, '#f5b942');
  } else if (isAtk) {
    px(ctx, 23, 18 + bob, 7, 3, '#d8a67d');
    px(ctx, 28, 14 + bob, 10, 2, '#b8834b'); // shepherd staff thrust
    px(ctx, 35, 11 + bob, 3, 4, '#e9be78');
    px(ctx, 31, 9 + bob, 8, 2, 'rgba(255,222,130,0.85)');
  } else {
    px(ctx, 21, 19 + bob, 5, 3, '#d8a67d');
    px(ctx, 25, 11 + bob, 2, 28, '#6e4727'); // shepherd staff
    px(ctx, 25, 11 + bob, 2, 2, '#c8974f');
    px(ctx, 26, 9 + bob, 3, 3, '#8b5c34');
    px(ctx, 28, 10 + bob, 1, 4, '#8b5c34');
  }
  return toPixelTex(c);
}

// ---------- David mounted on Judah Donkey ----------
function drawDavidDonkeyFrame(variant, frameIdx) {
  const { c, ctx } = makeCanvas(56, 56);
  const stride = variant === 'run' ? [[-4, 4, 3, -3], [0, 0, 0, 0], [4, -4, -3, 3], [0, 0, 0, 0]][frameIdx % 4] : [0, 0, 0, 0];
  const bob = variant === 'run' ? (frameIdx % 2 === 0 ? -2 : 0) : (frameIdx % 2);
  const cloakWave = variant === 'run' ? -5 : -2;

  // Donkey legs
  px(ctx, 15 + stride[0], 39, 4, 13, '#4f4a48');
  px(ctx, 19 + stride[1], 39, 4, 13, '#6e6763');
  px(ctx, 32 + stride[2], 39, 4, 13, '#4f4a48');
  px(ctx, 36 + stride[3], 39, 4, 13, '#6e6763');
  px(ctx, 15 + stride[0], 50, 4, 3, '#231f1e');
  px(ctx, 19 + stride[1], 50, 4, 3, '#231f1e');
  px(ctx, 32 + stride[2], 50, 4, 3, '#231f1e');
  px(ctx, 36 + stride[3], 50, 4, 3, '#231f1e');

  // Donkey tail
  px(ctx, 9 + Math.min(0, cloakWave), 30 + bob, 4, 8, '#383332');

  // Donkey torso & neck
  px(ctx, 13, 27 + bob, 27, 13, '#7b746f');
  px(ctx, 13, 27 + bob, 27, 3, '#9d958e'); // sunlit back
  px(ctx, 14, 36 + bob, 24, 4, '#59534f'); // belly shadow
  px(ctx, 35, 19 + bob, 8, 12, '#7b746f');
  px(ctx, 34, 17 + bob, 3, 9, '#39322f'); // mane

  // Donkey head & long ears
  px(ctx, 39, 15 + bob, 11, 7, '#877f79');
  px(ctx, 47, 17 + bob, 4, 5, '#cabfae'); // muzzle
  px(ctx, 44, 16 + bob, 1, 1, '#1d1614'); // eye
  px(ctx, 38, 8 + bob, 2, 8, '#6e6763');
  px(ctx, 41, 7 + bob, 2, 9, '#8e8680');
  px(ctx, 38, 18 + bob, 11, 1, '#4a2e1a'); // leather bridle

  // Crimson saddle blanket with bronze trim
  px(ctx, 20, 26 + bob, 14, 9, '#8e2430');
  px(ctx, 20, 33 + bob, 14, 2, '#d8a64d');

  // David seated on top
  px(ctx, 13 + cloakWave, 14 + bob, 11, 15, '#6e1d26');
  px(ctx, 15 + cloakWave, 14 + bob, 5, 10, '#9d2b36');
  px(ctx, 22, 13 + bob, 8, 14, '#e7d7b8');
  px(ctx, 27, 14 + bob, 3, 12, '#f8edd2');
  px(ctx, 22, 13 + bob, 8, 3, '#9a2934');
  px(ctx, 24, 26 + bob, 5, 11, '#3f281b'); // rider leg

  // Head
  px(ctx, 23, 4 + bob, 7, 9, '#d8a67d');
  px(ctx, 28, 7 + bob, 1, 1, '#261812');
  px(ctx, 22, 3 + bob, 8, 4, '#3d2415');
  px(ctx, 22, 4 + bob, 8, 2, '#b8353c');

  // Weapon / Special
  if (variant === 'special') {
    px(ctx, 32, 0 + bob, 3, 22, '#ffe89c');
    px(ctx, 33, 2 + bob, 1, 18, '#ffffff');
  } else if (variant === 'attack') {
    px(ctx, 31, 14 + bob, 18, 2, '#c08a50');
    px(ctx, 47, 12 + bob, 4, 4, '#f5d078');
  } else {
    px(ctx, 31, 7 + bob, 2, 26, '#6e4727');
    px(ctx, 31, 5 + bob, 3, 3, '#8b5c34');
  }
  return toPixelTex(c);
}

// ---------- Philistine Enemies (dark bronze & crimson) ----------
function drawPhilistine(kind, frameIdx) {
  const { c, ctx } = makeCanvas(44, 52);
  const bob = frameIdx % 2;
  const step = frameIdx % 2 === 0 ? -2 : 2;

  // Cape
  px(ctx, 11, 17 + bob, 11, 21, '#2c1820');
  // Legs in bronze greaves
  px(ctx, 17 + step, 38, 4, 10, '#3a2d24');
  px(ctx, 23 - step, 38, 4, 10, '#5a4431');
  px(ctx, 16 + step, 46, 5, 3, '#1e1612');
  px(ctx, 22 - step, 46, 5, 3, '#1e1612');

  // Dark bronze armor torso
  px(ctx, 15, 17 + bob, 13, 21, '#4b3b2c');
  px(ctx, 24, 17 + bob, 4, 18, '#8a6842'); // sunset bronze highlight
  px(ctx, 16, 30 + bob, 11, 3, '#7b222a'); // crimson skirt trim

  // Helmet & fierce visor
  px(ctx, 16, 6 + bob, 11, 11, '#5d4630');
  px(ctx, 23, 7 + bob, 4, 8, '#a07a4c');
  px(ctx, 18, 12 + bob, 8, 3, '#1b1411'); // dark slit
  px(ctx, 24, 13 + bob, 2, 1, '#f07142'); // warm eye glint
  px(ctx, 13, 2 + bob, 13, 4, '#8d1e2b'); // crimson horsehair crest

  if (kind === 'shield') {
    // Broad bronze tower shield
    px(ctx, 27, 13 + bob, 9, 28, '#533e2b');
    px(ctx, 28, 14 + bob, 7, 26, '#84623d');
    px(ctx, 31, 16 + bob, 2, 22, '#c89b55');
    px(ctx, 29, 24 + bob, 6, 6, '#9c252f');
  } else if (kind === 'archer') {
    // Composite bow
    px(ctx, 29, 12 + bob, 2, 24, '#6e4526');
    px(ctx, 31, 14 + bob, 2, 4, '#a66e3c');
    px(ctx, 31, 30 + bob, 2, 4, '#a66e3c');
    px(ctx, 28, 14 + bob, 1, 20, '#e3d1a9'); // bowstring
    px(ctx, 26, 22 + bob, 11, 1, '#d8d0c5'); // arrow
  } else {
    // Long bronze spear
    px(ctx, 6, 22 + bob, 32, 2, '#5a3a22');
    px(ctx, 36, 20 + bob, 7, 6, '#c7ccd1');
    px(ctx, 39, 22 + bob, 4, 2, '#ffffff');
  }
  return toPixelTex(c);
}

// ---------- Syrian Bear ----------
function drawBear(frameIdx) {
  const { c, ctx } = makeCanvas(64, 52);
  const s = frameIdx % 2 === 0 ? -3 : 3;
  const bob = frameIdx % 2;

  px(ctx, 11 + s, 35, 9, 14, '#362319');
  px(ctx, 21 - s, 35, 9, 14, '#4c3224');
  px(ctx, 36 + s, 35, 9, 14, '#362319');
  px(ctx, 45 - s, 35, 9, 14, '#4c3224');
  // Broad hunched back
  px(ctx, 9, 14 + bob, 43, 23, '#432b1e');
  px(ctx, 13, 10 + bob, 28, 10, '#5a3a28'); // shoulder hump
  px(ctx, 15, 11 + bob, 25, 3, '#8f6041'); // sunset rim
  // Head & snout
  px(ctx, 45, 16 + bob, 13, 14, '#4d3222');
  px(ctx, 55, 22 + bob, 7, 6, '#7a5742');
  px(ctx, 53, 19 + bob, 2, 2, '#ff8e52');
  px(ctx, 46, 13 + bob, 4, 4, '#3a2418');
  return toPixelTex(c);
}

// ---------- Judah Lion ----------
function drawLion(frameIdx) {
  const { c, ctx } = makeCanvas(64, 48);
  const s = frameIdx % 2 === 0 ? -4 : 4;
  const bob = frameIdx % 2;

  px(ctx, 8, 22 + bob, 5, 3, '#b8833e');
  px(ctx, 5, 24 + bob, 4, 4, '#5a3418'); // tail tuft
  px(ctx, 13 + s, 32, 6, 13, '#9a6b31');
  px(ctx, 21 - s, 32, 6, 13, '#c89248');
  px(ctx, 37 + s, 32, 6, 13, '#9a6b31');
  px(ctx, 44 - s, 32, 6, 13, '#c89248');
  // Lean golden body
  px(ctx, 12, 18 + bob, 36, 15, '#c79046');
  px(ctx, 14, 18 + bob, 32, 3, '#f0be6e');
  // Thick dark mane
  px(ctx, 36, 9 + bob, 18, 22, '#4a2915');
  px(ctx, 38, 10 + bob, 14, 6, '#734121');
  px(ctx, 49, 15 + bob, 10, 10, '#cf994d');
  px(ctx, 55, 19 + bob, 5, 5, '#e8c488');
  px(ctx, 54, 17 + bob, 2, 2, '#ffb357');
  return toPixelTex(c);
}

// ---------- Colossal Goliath of Gate ----------
function drawGoliath(frameIdx) {
  const { c, ctx } = makeCanvas(76, 96);
  const bob = frameIdx % 2;
  const step = frameIdx % 2 === 0 ? -2 : 2;

  // Flowing heavy dark crimson war mantle
  px(ctx, 14, 24 + bob, 28, 56, '#36131c');
  px(ctx, 17, 25 + bob, 10, 38, '#5a1e29');

  // Massive bronze greaves & boots
  px(ctx, 24 + step, 68, 11, 22, '#4a3727');
  px(ctx, 39 - step, 68, 11, 22, '#73563a');
  px(ctx, 22 + step, 87, 14, 6, '#1f1611');
  px(ctx, 38 - step, 87, 14, 6, '#1f1611');

  // Scale bronze cuirass
  px(ctx, 20, 25 + bob, 34, 44, '#59412b');
  px(ctx, 22, 27 + bob, 30, 36, '#7e5c3b');
  px(ctx, 42, 27 + bob, 10, 34, '#ba8c52'); // bright sunset glint on bronze
  // Scale pattern
  for (let y = 32; y < 60; y += 6) {
    for (let x = 24; x < 48; x += 6) {
      px(ctx, x, y + bob, 4, 2, '#3d2a19');
    }
  }
  px(ctx, 20, 56 + bob, 34, 6, '#8b1e28'); // crimson belt

  // Huge bronze helmet & towering plume
  px(ctx, 25, 9 + bob, 24, 17, '#644a30');
  px(ctx, 40, 10 + bob, 8, 14, '#c29459');
  px(ctx, 20, 2 + bob, 28, 8, '#a01f2c'); // crimson crest
  px(ctx, 28, 17 + bob, 17, 4, '#1a120f');
  px(ctx, 39, 18 + bob, 3, 2, '#ff6835'); // fierce eye
  // Glowing forehead target glint (gameplay readability for Sling weakpoint)
  px(ctx, 35, 11 + bob, 5, 4, '#ffe58d');
  px(ctx, 36, 12 + bob, 3, 2, '#ffffff');

  // Massive weaver's-beam spear & shield edge
  px(ctx, 56, 4 + bob, 4, 86, '#4f331e');
  px(ctx, 53, 0 + bob, 10, 10, '#d8dde2');
  px(ctx, 57, 1 + bob, 4, 8, '#ffffff');
  px(ctx, 8, 30 + bob, 14, 44, '#503b28');
  px(ctx, 10, 32 + bob, 10, 40, '#967042');
  return toPixelTex(c);
}

// ---------- Environment Props ----------
function drawGroundTile() {
  const { c, ctx } = makeCanvas(64, 64);
  // Grassy top edge catching warm sunset rim light
  px(ctx, 0, 0, 64, 4, '#5e6b35');
  px(ctx, 0, 0, 64, 2, '#999f47'); // golden sunlit rim
  px(ctx, 0, 4, 64, 4, '#363b21');
  // Packed limestone trail & earth layers
  px(ctx, 0, 8, 64, 18, '#664e39');
  px(ctx, 0, 26, 64, 38, '#3b2b20');
  // Limestone cobbles
  const stones = [[2, 9, 12, 6], [17, 10, 14, 5], [35, 9, 11, 6], [49, 10, 13, 5], [8, 17, 16, 6], [28, 18, 15, 5], [46, 17, 14, 6]];
  for (const [x, y, w, h] of stones) {
    px(ctx, x, y, w, h, '#876d53');
    px(ctx, x, y, w, 2, '#b0916d');
    px(ctx, x, y + h - 1, w, 1, '#3d2c20');
  }
  // Sub-surface rock strata
  for (let i = 0; i < 18; i += 1) {
    px(ctx, (i * 19) % 60, 28 + ((i * 11) % 30), 6, 3, i % 2 === 0 ? '#2b1e16' : '#4a3629');
  }
  return toPixelTex(c, 4, 1);
}

function drawOliveTree() {
  const { c, ctx } = makeCanvas(96, 120);
  // Gnarled twisted trunk & roots
  px(ctx, 41, 70, 12, 48, '#2d1f17');
  px(ctx, 48, 70, 5, 46, '#543c2b');
  px(ctx, 37, 108, 22, 10, '#241812');
  px(ctx, 31, 56, 12, 18, '#2d1f17');
  px(ctx, 51, 54, 14, 18, '#3b291e');
  px(ctx, 25, 48, 10, 10, '#241912');
  px(ctx, 59, 46, 12, 10, '#3b291e');

  // Organic layered Mediterranean olive canopy clusters
  const circles = [
    [28, 44, 18, '#1b2618'], [48, 36, 22, '#202d1c'], [68, 44, 17, '#192417'],
    [34, 30, 16, '#263620'], [58, 28, 17, '#293a22'], [46, 22, 16, '#314428'],
    [22, 46, 11, '#26351f'], [72, 46, 10, '#24321e'],
    // Silver-green foliage highlights catching sunset light
    [36, 24, 11, '#4c5f35'], [56, 24, 12, '#5a6b39'], [45, 17, 12, '#7d8143'],
    [28, 36, 10, '#3f512e'], [64, 36, 9, '#495b33'],
  ];
  for (const [cx, cy, r, col] of circles) {
    ctx.fillStyle = col;
    for (let y = -r; y <= r; y += 2) {
      const span = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      ctx.fillRect(Math.round(cx - span), Math.round(cy + y), Math.round(span * 2), 2);
    }
  }
  return toPixelTex(c);
}

function drawTallGrass() {
  const { c, ctx } = makeCanvas(48, 28);
  for (let i = 0; i < 14; i += 1) {
    const bx = 2 + i * 3;
    const bh = 8 + ((i * 7) % 16);
    const lean = (i % 3) - 1;
    px(ctx, bx, 28 - bh, 2, bh, i % 2 === 0 ? '#242b19' : '#3a4424');
    px(ctx, bx + lean, 28 - bh - 2, 2, 4, '#888a43');
  }
  return toPixelTex(c);
}

function drawReedSilhouette() {
  const { c, ctx } = makeCanvas(64, 72);
  // Organic tall lakeside reeds anchored cleanly from the bottom edge (zero floating horizontal bar)
  const stalks = [4, 11, 17, 24, 31, 39, 46, 53, 59];
  stalks.forEach((sx, i) => {
    const h = 24 + ((i * 19) % 42);
    const lean = (i % 2 === 0 ? -1 : 1) * (1 + (i % 3));
    for (let y = 0; y < h; y += 4) {
      const ox = Math.round((y / h) * lean * 2.5);
      const w = y < h * 0.35 ? 3 : 2;
      px(ctx, sx + ox, 72 - y - 4, w, 4, '#0c0910');
    }
    // Cattail tip on alternating tall stalks
    if (h > 42) {
      const ox = Math.round(lean * 2.5);
      px(ctx, sx + ox - 1, 72 - h - 8, 4, 11, '#18101c');
    }
  });
  return toPixelTex(c);
}

function drawAltar(lit, frameIdx) {
  const { c, ctx } = makeCanvas(64, 80);
  // Stepped carved limestone base
  px(ctx, 8, 70, 48, 10, '#362c25');
  px(ctx, 13, 58, 38, 12, '#534538');
  px(ctx, 17, 40, 30, 18, '#6b5948');
  px(ctx, 12, 34, 40, 7, '#87725b');
  px(ctx, 12, 34, 40, 2, lit ? '#f8c873' : '#a89178');
  px(ctx, 24, 44, 16, 10, '#3f3227');
  px(ctx, 27, 46, 10, 6, lit ? '#e6a545' : '#6c5c4c');
  // Brazier & charred wood
  px(ctx, 18, 30, 28, 5, '#261a14');
  px(ctx, 21, 27, 22, 4, '#3d2418');

  if (lit) {
    const sway = frameIdx % 2 === 0 ? -2 : 2;
    px(ctx, 22, 16, 20, 13, '#e05216');
    px(ctx, 24 + sway * 0.5, 9, 16, 18, '#ff982b');
    px(ctx, 26 + sway, 13, 12, 12, '#ffe67d');
    px(ctx, 29 + sway * 0.5, 18, 6, 7, '#ffffff');
    px(ctx, 27 - sway, 4, 3, 4, '#ffe17a');
    px(ctx, 36 + sway, 7, 2, 3, '#ffbc52');
  }
  return toPixelTex(c);
}

function drawCampTent(isPhilistine) {
  const { c, ctx } = makeCanvas(64, 44);
  const body = isPhilistine ? '#4c1e26' : '#c9b392';
  const shade = isPhilistine ? '#2c1015' : '#857157';
  const trim = isPhilistine ? '#b88a4a' : '#2f5a87';
  // A-frame tent silhouette
  for (let y = 8; y < 42; y += 2) {
    const spread = Math.floor(((y - 8) / 34) * 26);
    px(ctx, 32 - spread, y, spread * 2, 2, y % 4 === 0 ? body : shade);
  }
  px(ctx, 28, 22, 8, 20, '#140f12'); // entrance
  px(ctx, 31, 2, 2, 42, '#4a301d'); // pole
  px(ctx, 33, 2, 10, 6, trim); // banner
  return toPixelTex(c);
}

function drawPickup(kind) {
  const { c, ctx } = makeCanvas(24, 24);
  if (kind === 'water') {
    px(ctx, 8, 6, 8, 14, '#3a9fe3');
    px(ctx, 9, 4, 6, 3, '#88d5ff');
    px(ctx, 10, 8, 3, 9, '#b5ebff');
    px(ctx, 7, 13, 10, 6, '#1f6aa6');
  } else if (kind === 'armor') {
    px(ctx, 6, 4, 12, 15, '#c89a4a');
    px(ctx, 8, 6, 8, 11, '#f4d382');
    px(ctx, 11, 6, 2, 12, '#8b232d');
    px(ctx, 7, 10, 10, 2, '#8b232d');
  } else {
    // Smooth glistening Brook stone
    px(ctx, 6, 8, 12, 9, '#9ab2c2');
    px(ctx, 8, 6, 8, 3, '#dcebf2');
    px(ctx, 9, 9, 4, 3, '#ffffff');
  }
  return toPixelTex(c);
}

function drawProjectile(kind) {
  const { c, ctx } = makeCanvas(96, 96);
  if (kind === 'wave') {
    // Smooth radiant golden crescent arc (Corte da Uncao — zero rectangular edges!)
    ctx.save();
    ctx.translate(48, 48);
    const grad = ctx.createRadialGradient(-4, 0, 12, 0, 0, 44);
    grad.addColorStop(0, 'rgba(255,215,90,0)');
    grad.addColorStop(0.45, 'rgba(255,195,65,0.55)');
    grad.addColorStop(0.75, 'rgba(255,235,140,0.92)');
    grad.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(-6, 0, 42, -Math.PI * 0.44, Math.PI * 0.44, false);
    ctx.arc(-20, 0, 36, Math.PI * 0.40, -Math.PI * 0.40, true);
    ctx.closePath();
    ctx.fill();

    // Crisp bright white-gold inner leading edge
    ctx.strokeStyle = 'rgba(255,250,210,0.95)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-8, 0, 36, -Math.PI * 0.36, Math.PI * 0.36, false);
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'stone' || kind === 'anointed') {
    const r = kind === 'anointed' ? 32 : 20;
    const grad = ctx.createRadialGradient(48, 48, 4, 48, 48, r);
    if (kind === 'anointed') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, '#ffe588');
      grad.addColorStop(1, 'rgba(255,180,50,0)');
    } else {
      grad.addColorStop(0, '#f4f8fa');
      grad.addColorStop(0.65, '#8fa3b0');
      grad.addColorStop(1, 'rgba(100,120,135,0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(48, 48, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'boss_wave') {
    const grad = ctx.createRadialGradient(48, 80, 4, 48, 72, 44);
    grad.addColorStop(0, 'rgba(255,240,180,0.95)');
    grad.addColorStop(0.45, 'rgba(255,145,45,0.72)');
    grad.addColorStop(1, 'rgba(230,70,25,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(48, 76, 44, 24, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else {
    // Tapered spear / javelin shaft
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(10, 46, 66, 4);
    ctx.fillStyle = '#dce4ea';
    ctx.beginPath();
    ctx.moveTo(74, 41);
    ctx.lineTo(92, 48);
    ctx.lineTo(74, 55);
    ctx.closePath();
    ctx.fill();
  }
  return toPixelTex(c);
}

export class PixelSpriteAtlas {
  constructor() {
    this.david = {
      idle: [drawDavidFrame('idle', 0), drawDavidFrame('idle', 1)],
      run: [0, 1, 2, 3].map((i) => drawDavidFrame('run', i)),
      jump: [drawDavidFrame('jump', 0)],
      attack: [drawDavidFrame('attack', 0)],
      special: [drawDavidFrame('special', 0)],
    };
    this.davidDonkey = {
      idle: [drawDavidDonkeyFrame('idle', 0), drawDavidDonkeyFrame('idle', 1)],
      run: [0, 1, 2, 3].map((i) => drawDavidDonkeyFrame('run', i)),
      jump: [drawDavidDonkeyFrame('run', 2)],
      attack: [drawDavidDonkeyFrame('attack', 0)],
      special: [drawDavidDonkeyFrame('special', 0)],
    };
    this.enemies = {
      lancer: [drawPhilistine('lancer', 0), drawPhilistine('lancer', 1)],
      shield: [drawPhilistine('shield', 0), drawPhilistine('shield', 1)],
      archer: [drawPhilistine('archer', 0), drawPhilistine('archer', 1)],
      bear: [drawBear(0), drawBear(1)],
      lion: [drawLion(0), drawLion(1)],
      goliath: [drawGoliath(0), drawGoliath(1)],
    };
    this.env = {
      ground: drawGroundTile(),
      oliveTree: drawOliveTree(),
      tallGrass: drawTallGrass(),
      reed: drawReedSilhouette(),
      altarUnlit: drawAltar(false, 0),
      altarLit: [drawAltar(true, 0), drawAltar(true, 1)],
      tentIsrael: drawCampTent(false),
      tentPhilistine: drawCampTent(true),
    };
    this.pickups = {
      water: drawPickup('water'),
      armor: drawPickup('armor'),
      stone: drawPickup('stone'),
    };
    this.projectiles = {
      wave: drawProjectile('wave'),
      stone: drawProjectile('stone'),
      anointed: drawProjectile('anointed'),
      bossWave: drawProjectile('boss_wave'),
      javelin: drawProjectile('javelin'),
    };
  }

  dispose() {
    const visit = (obj) => {
      if (!obj) return;
      if (obj.isTexture) {
        obj.dispose();
      } else if (Array.isArray(obj)) {
        obj.forEach(visit);
      } else if (typeof obj === 'object') {
        Object.values(obj).forEach(visit);
      }
    };
    visit(this);
  }
}
