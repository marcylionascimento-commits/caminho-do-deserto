// Articulated Hi-Bit pixel-art rig for David (on foot) in Three.js 2.5D.
// Matches the exact palette of web/assets/kingdom/david_foot.png & david_sling.png:
//   - Outlines: #1c1018
//   - Cloak / headband: #9e242c / #cc3a3a / #63151b
//   - Tunic: #e8dcc6 / #c5b293
//   - Hair: #38261f / #573c2e
//   - Skin: #eab996 / #c69271
// Zero per-frame allocations; all animation channels smoothly blended.

import {
  ATK_CHARGE,
  ATK_SLASH,
  ATK_SPECIAL_RELEASE,
  DEATH_ALIVE,
  MOVE_SPEED,
  PLAYER_DEATH_DURATION,
  WEAPON_SLING,
  WEAPON_SWORD,
} from './blood_bridge.js';

function makePixelTex(THREE, w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeGlowSpriteTex(THREE, innerHex, midHex) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 23);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.42, midHex);
  g.addColorStop(1, 'rgba(255, 160, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function makePartMesh(THREE, tex, worldW, worldH, pivotX, pivotY, sharedMats) {
  const geo = new THREE.PlaneGeometry(worldW, worldH);
  // Shift geometry so local origin (0,0) sits at (pivotX: 0=left..1=right, pivotY: 0=bottom..1=top)
  geo.translate(worldW * (0.5 - pivotX), worldH * (0.5 - pivotY), 0);
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    emissive: new THREE.Color('#3a222b'),
    emissiveIntensity: 0.36,
    transparent: true,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  sharedMats.push(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 10;
  return mesh;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class DavidCharacterRig {
  constructor(THREE) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0.56, 0);
    this.group.add(this.bodyPivot);

    this._mats = [];
    this._textures = [];

    // Smooth locomotion blend state (zero per-frame allocs)
    this._runWeight = 0;
    this._chargeWeight = 0;
    this._stridePhase = 0;
    this._whirlAngle = 0;
    this._bobY = 0;
    this._bodyTilt = 0;
    this._capeAngle = 0;
    this._bLegAngle = 0;
    this._fLegAngle = 0;
    this._bArmAngle = 0;
    this._fArmAngle = 0;
    this._headAngle = 0;
    this._lastDeathState = DEATH_ALIVE;

    // 1. Torso (cream tunic, leather belt, cross-strap, crimson shoulder mantle)
    const torsoTex = makePixelTex(THREE, 18, 22, (ctx) => {
      // Outline
      px(ctx, 3, 1, 12, 19, '#1c1018');
      px(ctx, 2, 12, 14, 9, '#1c1018');
      // Tunic base
      px(ctx, 4, 2, 10, 17, '#e8dcc6');
      px(ctx, 3, 13, 12, 7, '#e8dcc6');
      // Tunic shading & hem folds
      px(ctx, 4, 2, 3, 17, '#c5b293');
      px(ctx, 3, 18, 12, 2, '#b09b7c');
      px(ctx, 7, 14, 1, 5, '#c5b293');
      px(ctx, 11, 15, 1, 4, '#c5b293');
      // Cross satchel strap
      px(ctx, 5, 3, 2, 3, '#5c3923');
      px(ctx, 7, 6, 2, 3, '#5c3923');
      px(ctx, 9, 9, 2, 3, '#5c3923');
      // Leather belt & bronze buckle
      px(ctx, 4, 11, 10, 2, '#5c3923');
      px(ctx, 8, 11, 3, 2, '#d4a351');
      // Shepherd pouch
      px(ctx, 3, 12, 4, 4, '#472a18');
      px(ctx, 4, 13, 2, 2, '#855538');
      // Crimson shoulder mantle
      px(ctx, 3, 1, 12, 4, '#1c1018');
      px(ctx, 4, 2, 10, 2, '#9e242c');
      px(ctx, 5, 2, 8, 1, '#cc3a3a');
      px(ctx, 4, 4, 4, 2, '#7d1b22');
      // Warm rim on right edge
      px(ctx, 13, 5, 1, 6, '#f4e6cc');
    });
    this._textures.push(torsoTex);
    this.torsoMesh = makePartMesh(THREE, torsoTex, 0.56, 0.68, 0.5, 0.15, this._mats);
    this.torsoMesh.position.set(0, 0.0, 0.0);
    this.bodyPivot.add(this.torsoMesh);

    // 2. Crimson flowing cape behind torso
    const capeTex = makePixelTex(THREE, 16, 24, (ctx) => {
      px(ctx, 7, 0, 8, 5, '#1c1018');
      px(ctx, 5, 4, 9, 7, '#1c1018');
      px(ctx, 3, 9, 10, 8, '#1c1018');
      px(ctx, 1, 15, 10, 8, '#1c1018');
      px(ctx, 8, 1, 6, 4, '#9e242c');
      px(ctx, 6, 5, 7, 6, '#9e242c');
      px(ctx, 4, 10, 8, 7, '#9e242c');
      px(ctx, 2, 16, 8, 6, '#7d1b22');
      // Highlight folds
      px(ctx, 9, 2, 4, 3, '#cc3a3a');
      px(ctx, 8, 6, 4, 5, '#cc3a3a');
      px(ctx, 6, 11, 4, 5, '#b22e33');
      // Deep shadow trim
      px(ctx, 2, 20, 8, 2, '#63151b');
      px(ctx, 4, 15, 2, 5, '#63151b');
    });
    this._textures.push(capeTex);
    this.capePivot = new THREE.Group();
    this.capePivot.position.set(-0.08, 0.44, -0.055);
    const capeMesh = makePartMesh(THREE, capeTex, 0.56, 0.84, 0.72, 0.92, this._mats);
    this.capePivot.add(capeMesh);
    this.bodyPivot.add(this.capePivot);

    // 3. Head (expressive face, windswept dark hair, crimson headband + trailing ribbon)
    const headTex = makePixelTex(THREE, 16, 16, (ctx) => {
      // Hair silhouette
      px(ctx, 2, 1, 12, 12, '#1c1018');
      px(ctx, 1, 4, 3, 7, '#1c1018');
      // Face skin
      px(ctx, 5, 6, 8, 7, '#eab996');
      px(ctx, 5, 11, 7, 2, '#c69271');
      // Hair top & windswept tufts
      px(ctx, 3, 2, 10, 4, '#38261f');
      px(ctx, 2, 4, 4, 6, '#38261f');
      px(ctx, 5, 2, 6, 2, '#573c2e');
      px(ctx, 11, 3, 2, 2, '#573c2e');
      px(ctx, 12, 5, 2, 2, '#38261f');
      // Crimson headband
      px(ctx, 3, 5, 10, 2, '#1c1018');
      px(ctx, 3, 5, 10, 1, '#cc3a3a');
      px(ctx, 3, 6, 10, 1, '#9e242c');
      // Determined dark eye & brow
      px(ctx, 9, 8, 2, 1, '#2b1b16');
      px(ctx, 10, 9, 1, 2, '#1c1018');
      px(ctx, 11, 9, 1, 1, '#ffffff');
      // Jaw & mouth
      px(ctx, 9, 12, 2, 1, '#9e6c4e');
    });
    this._textures.push(headTex);
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0.02, 0.45, 0.015);
    const headMesh = makePartMesh(THREE, headTex, 0.48, 0.48, 0.5, 0.14, this._mats);
    this.headPivot.add(headMesh);

    const ribbonTex = makePixelTex(THREE, 12, 5, (ctx) => {
      px(ctx, 0, 1, 11, 3, '#1c1018');
      px(ctx, 2, 1, 9, 2, '#cc3a3a');
      px(ctx, 1, 2, 6, 1, '#9e242c');
    });
    this._textures.push(ribbonTex);
    this.ribbonPivot = new THREE.Group();
    this.ribbonPivot.position.set(-0.14, 0.25, -0.01);
    const ribbonMesh = makePartMesh(THREE, ribbonTex, 0.34, 0.14, 0.9, 0.5, this._mats);
    this.ribbonPivot.add(ribbonMesh);
    this.headPivot.add(this.ribbonPivot);
    this.bodyPivot.add(this.headPivot);

    // 4. Legs (back and front, thigh/calf + leather sandal)
    const makeLegTex = (dark) => makePixelTex(THREE, 8, 16, (ctx) => {
      px(ctx, 1, 0, 6, 15, '#1c1018');
      // Tunic/skin leg
      px(ctx, 2, 1, 4, 10, dark ? '#b98867' : '#eab996');
      px(ctx, 2, 1, 4, 4, dark ? '#ad9c82' : '#d8c9af');
      // Sandal straps & sole
      px(ctx, 2, 10, 4, 1, '#5c3923');
      px(ctx, 2, 12, 5, 2, dark ? '#4a2e1b' : '#6e452a');
      px(ctx, 1, 14, 6, 1, '#1c1018');
    });
    const bLegTex = makeLegTex(true);
    const fLegTex = makeLegTex(false);
    this._textures.push(bLegTex, fLegTex);

    this.backLegPivot = new THREE.Group();
    this.backLegPivot.position.set(-0.05, 0.0, -0.03);
    this.backLegPivot.add(makePartMesh(THREE, bLegTex, 0.25, 0.58, 0.5, 0.94, this._mats));
    this.bodyPivot.add(this.backLegPivot);

    this.frontLegPivot = new THREE.Group();
    this.frontLegPivot.position.set(0.05, 0.0, 0.03);
    this.frontLegPivot.add(makePartMesh(THREE, fLegTex, 0.25, 0.58, 0.5, 0.94, this._mats));
    this.bodyPivot.add(this.frontLegPivot);

    // 5. Arms (back arm + front weapon arm)
    const makeArmTex = (dark) => makePixelTex(THREE, 8, 14, (ctx) => {
      px(ctx, 1, 0, 6, 13, '#1c1018');
      // Sleeve
      px(ctx, 2, 1, 4, 5, dark ? '#b9a68a' : '#e8dcc6');
      // Forearm
      px(ctx, 2, 6, 4, 5, dark ? '#b98867' : '#eab996');
      // Leather wrist wrap
      px(ctx, 2, 9, 4, 1, '#5c3923');
      // Hand
      px(ctx, 2, 10, 4, 2, dark ? '#a87859' : '#eab996');
    });
    const bArmTex = makeArmTex(true);
    const fArmTex = makeArmTex(false);
    this._textures.push(bArmTex, fArmTex);

    this.backArmPivot = new THREE.Group();
    this.backArmPivot.position.set(-0.07, 0.36, -0.04);
    this.backArmPivot.add(makePartMesh(THREE, bArmTex, 0.24, 0.42, 0.5, 0.88, this._mats));
    this.bodyPivot.add(this.backArmPivot);

    this.frontArmPivot = new THREE.Group();
    this.frontArmPivot.position.set(0.07, 0.36, 0.055);
    this.frontArmPivot.add(makePartMesh(THREE, fArmTex, 0.24, 0.42, 0.5, 0.88, this._mats));
    this.bodyPivot.add(this.frontArmPivot);

    // 6. Equipped weapons attached to David's front hand (y = -0.32 inside frontArmPivot)
    const glowTex = makeGlowSpriteTex(THREE, 'rgba(255, 248, 180, 0.95)', 'rgba(255, 190, 50, 0.55)');
    this._textures.push(glowTex);

    // 6a. Shepherd's Staff
    this.staffGroup = new THREE.Group();
    this.staffGroup.position.set(0.02, -0.30, 0.02);
    const staffTex = makePixelTex(THREE, 12, 34, (ctx) => {
      // Shaft
      px(ctx, 3, 6, 4, 27, '#1c1018');
      px(ctx, 4, 7, 2, 25, '#6a4326');
      px(ctx, 5, 7, 1, 25, '#9c6e44');
      // Shepherd crook hook at top
      px(ctx, 3, 2, 7, 4, '#1c1018');
      px(ctx, 7, 4, 4, 6, '#1c1018');
      px(ctx, 4, 3, 5, 2, '#9c6e44');
      px(ctx, 8, 5, 2, 4, '#6a4326');
      // Leather grip wrap
      px(ctx, 4, 18, 2, 4, '#d4a351');
    });
    this._textures.push(staffTex);
    const staffMesh = makePartMesh(THREE, staffTex, 0.44, 1.38, 0.42, 0.42, this._mats);
    this.staffGroup.add(staffMesh);
    this.staffTipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }));
    this.staffTipGlow.position.set(0.06, 0.68, 0.03);
    this.staffTipGlow.scale.set(0.01, 0.01, 1);
    this.staffTipGlow.renderOrder = 11;
    this.staffGroup.add(this.staffTipGlow);
    this.frontArmPivot.add(this.staffGroup);

    // 6b. Unlocked Goliath Bronze Sword
    this.swordGroup = new THREE.Group();
    this.swordGroup.position.set(0.02, -0.30, 0.02);
    const swordTex = makePixelTex(THREE, 12, 30, (ctx) => {
      // Blade
      px(ctx, 4, 1, 4, 21, '#1c1018');
      px(ctx, 5, 2, 2, 19, '#d8dde2');
      px(ctx, 6, 3, 1, 17, '#eef4f8');
      px(ctx, 5, 3, 1, 17, '#99a3b0');
      // Crossguard
      px(ctx, 1, 20, 10, 4, '#1c1018');
      px(ctx, 2, 21, 8, 2, '#d4a351');
      // Hilt & pommel
      px(ctx, 4, 24, 4, 5, '#1c1018');
      px(ctx, 5, 24, 2, 4, '#6a4326');
      px(ctx, 5, 27, 2, 1, '#d4a351');
    });
    this._textures.push(swordTex);
    const swordMesh = makePartMesh(THREE, swordTex, 0.44, 1.24, 0.5, 0.16, this._mats);
    this.swordGroup.add(swordMesh);
    this.swordTipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }));
    this.swordTipGlow.position.set(0.0, 0.90, 0.03);
    this.swordTipGlow.scale.set(0.01, 0.01, 1);
    this.swordTipGlow.renderOrder = 11;
    this.swordGroup.add(this.swordTipGlow);
    this.swordGroup.visible = false;
    this.frontArmPivot.add(this.swordGroup);

    // 6c. Braided Leather Sling + Whirling Stone Pouch
    this.slingGroup = new THREE.Group();
    this.slingGroup.position.set(0.02, -0.30, 0.02);
    this.slingWhirlPivot = new THREE.Group();
    const slingTex = makePixelTex(THREE, 10, 18, (ctx) => {
      // Braided cords
      px(ctx, 3, 5, 1, 12, '#734a28');
      px(ctx, 6, 5, 1, 12, '#8f6038');
      // Leather pouch + river stone
      px(ctx, 2, 1, 6, 6, '#1c1018');
      px(ctx, 3, 2, 4, 4, '#5c3923');
      px(ctx, 4, 3, 2, 2, '#d8dde2');
    });
    this._textures.push(slingTex);
    const slingMesh = makePartMesh(THREE, slingTex, 0.34, 0.62, 0.5, 0.08, this._mats);
    this.slingWhirlPivot.add(slingMesh);
    this.slingGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }));
    this.slingGlow.position.set(0, 0.48, 0.03);
    this.slingGlow.scale.set(0.01, 0.01, 1);
    this.slingGlow.renderOrder = 11;
    this.slingWhirlPivot.add(this.slingGlow);
    this.slingGroup.add(this.slingWhirlPivot);
    this.slingGroup.visible = false;
    this.frontArmPivot.add(this.slingGroup);
  }

  _setOpacity(alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    const needFade = a < 0.99;
    for (let i = 0; i < this._mats.length; i += 1) {
      const m = this._mats[i];
      m.opacity = a;
      m.alphaTest = needFade ? 0.05 : 0.42;
      m.depthWrite = !needFade;
    }
  }

  update(p, dt, timeSec, worldX, worldY) {
    this.group.position.set(worldX, worldY, 0.62);
    const rigScale = 1.12;
    const facing = p.facing < 0 ? -1 : 1;
    const isSling = p.weaponKind === WEAPON_SLING;
    const isSword = p.weaponKind === WEAPON_SWORD;
    const isCharging = p.attackState === ATK_CHARGE;
    const chargeRatio = Math.max(0, Math.min(1, p.chargeRatio ?? p.charge_ratio ?? 0));
    const deathState = p.deathState ?? p.death_state ?? DEATH_ALIVE;
    const deathTimer = p.deathTimer ?? p.death_timer ?? 0;

    // Weapon visibility (hide weapon while fainting so dropped weapon prop shows clearly)
    const showWeapon = deathState === DEATH_ALIVE;
    this.staffGroup.visible = showWeapon && !isSling && !isSword;
    this.swordGroup.visible = showWeapon && isSword;
    this.slingGroup.visible = showWeapon && isSling;

    // Smoothly handle fainting collapse (DYING_NORMAL)
    if (deathState !== DEATH_ALIVE) {
      const elapsed = Math.max(0, PLAYER_DEATH_DURATION - deathTimer);
      const t = Math.min(1, elapsed / 0.48);
      const easeOut = 1 - (1 - t) * (1 - t);
      // Slight ground bounce around t=0.55..0.75
      const bounce = elapsed > 0.42 && elapsed < 0.65
        ? Math.sin(((elapsed - 0.42) / 0.23) * Math.PI) * 0.08
        : 0;
      this.group.scale.set(facing * rigScale, rigScale, 1);
      this.bodyPivot.position.set(0, lerp(0.56, 0.14, easeOut) + bounce, 0);
      this.bodyPivot.rotation.z = lerp(0, Math.PI * 0.47, easeOut);
      this.backLegPivot.rotation.z = lerp(0, 0.55, easeOut);
      this.frontLegPivot.rotation.z = lerp(0, -0.45, easeOut);
      this.backArmPivot.rotation.z = lerp(0, 1.15, easeOut);
      this.frontArmPivot.rotation.z = lerp(0, 0.90, easeOut);
      this.headPivot.rotation.z = lerp(0, 0.35, easeOut);
      this.capePivot.rotation.z = lerp(0, -0.6, easeOut);
      this.staffTipGlow.material.opacity = 0;
      this.swordTipGlow.material.opacity = 0;
      this.slingGlow.material.opacity = 0;
      const fade = elapsed > 0.68 ? Math.max(0, 1 - (elapsed - 0.68) / 0.36) : 1;
      this._setOpacity(fade);
      this._lastDeathState = deathState;
      return;
    }

    if (this._lastDeathState !== DEATH_ALIVE) {
      this._lastDeathState = DEATH_ALIVE;
      this.bodyPivot.rotation.z = 0;
      this._setOpacity(1);
    }

    // Invulnerability blink & hit flash
    const invulnAlpha = p.invulnTimer > 0 && Math.floor(timeSec * 16) % 2 === 0 ? 0.52 : 1.0;
    this._setOpacity(invulnAlpha);

    // Squash & stretch
    const sx = p.squashX || 1;
    const sy = p.squashY || 1;
    this.group.scale.set(facing * sx * rigScale, sy * rigScale, 1);

    const absVx = Math.abs(p.vx || 0);
    const moveFactor = Math.min(1, absVx / MOVE_SPEED);
    const isMoving = p.onGround === 1 && absVx > 16;

    // Smooth exponential blending across IDLE <-> RUN <-> CHARGE_WALK
    const blendAlpha = Math.min(1, 1 - Math.exp(-12 * Math.max(0.001, dt)));
    this._runWeight = lerp(this._runWeight, isMoving ? moveFactor : 0, blendAlpha);
    this._chargeWeight = lerp(this._chargeWeight, isCharging ? 1 : 0, blendAlpha);

    // Advance stride phase cleanly synced to |vx|
    const strideFreq = isCharging ? 6.8 : 9.4;
    if (isMoving) {
      this._stridePhase += dt * strideFreq * Math.max(0.38, moveFactor);
    } else {
      // Gentle settle
      this._stridePhase += dt * 1.4;
    }

    const s = Math.sin(this._stridePhase);
    const s2 = Math.abs(Math.sin(this._stridePhase));

    // Legs: smooth sinusoidal swing (firm stride when charging!)
    const legAmp = lerp(0.02, isCharging ? 0.44 : 0.62, this._runWeight);
    let targetBLeg = -s * legAmp;
    let targetFLeg = s * legAmp;

    // Opposing arm swing: left/back arm swings WITH front leg (+s); front/weapon arm swings WITH back leg (-s, slightly damped for weight!)
    const backArmAmp = lerp(0.05, 0.52, this._runWeight);
    const frontArmAmp = lerp(0.04, 0.36, this._runWeight);
    let targetBArm = s * backArmAmp + Math.sin(timeSec * 2.1) * 0.04;
    let targetFArm = -s * frontArmAmp - 0.14;
    let targetBob = lerp(Math.sin(timeSec * 2.4) * 0.015, s2 * (isCharging ? 0.032 : 0.055), this._runWeight);
    let targetTilt = lerp(0, isCharging ? -0.06 : -0.14, this._runWeight);
    let targetCape = -0.10 - this._runWeight * 0.48 - Math.sin(timeSec * 5.2 + this._stridePhase * 0.5) * (0.06 + this._runWeight * 0.10);
    let targetHead = Math.sin(timeSec * 2.2) * 0.025 + this._runWeight * 0.05;

    // Airborne jump pose
    if (p.onGround === 0) {
      const goingUp = p.vy < 0;
      targetFLeg = goingUp ? 0.48 : 0.25;
      targetBLeg = goingUp ? -0.58 : -0.35;
      targetBArm = goingUp ? -0.55 : -0.85;
      targetFArm = goingUp ? 0.42 : 0.18;
      targetBob = 0;
      targetTilt = goingUp ? -0.12 : 0.06;
      targetCape = goingUp ? -0.78 : -1.05;
    }

    // Weapon holding & charged-walk animation
    let vibX = 0;
    let glowOpacity = 0;
    if (isCharging) {
      const vib = 0.015 * chargeRatio * Math.sin(timeSec * 48);
      if (isSling) {
        // Sling raised high overhead, whirling continuously faster with chargeRatio
        targetFArm = 2.18 + Math.sin(timeSec * 8) * 0.06;
        targetBArm = s * (backArmAmp * 0.65) + 0.28;
        this._whirlAngle += dt * (10 + chargeRatio * 20);
        this.slingWhirlPivot.rotation.z = this._whirlAngle;
        glowOpacity = 0.28 + chargeRatio * 0.72;
        const gs = 0.34 + chargeRatio * 0.62;
        this.slingGlow.scale.set(gs, gs, 1);
        this.slingGlow.material.opacity = glowOpacity;
      } else {
        // Staff / Sword pulled back in charged stance with subtle tension vibration & tip glow
        targetFArm = -1.18 + vib * 4.2;
        targetBArm = s * (backArmAmp * 0.5) - 0.58;
        targetTilt += 0.08 * chargeRatio;
        vibX = vib;
        glowOpacity = 0.25 + chargeRatio * 0.75;
        const tipGlow = isSword ? this.swordTipGlow : this.staffTipGlow;
        const gs = 0.40 + chargeRatio * 0.78;
        tipGlow.scale.set(gs, gs, 1);
        tipGlow.material.opacity = glowOpacity;
      }
      if (isSling) {
        this.staffTipGlow.material.opacity = 0;
        this.swordTipGlow.material.opacity = 0;
      } else {
        this.slingGlow.material.opacity = 0;
        if (isSword) this.staffTipGlow.material.opacity = 0;
        else this.swordTipGlow.material.opacity = 0;
      }
    } else {
      this.slingWhirlPivot.rotation.z = -0.35 + Math.sin(timeSec * 2.5) * 0.08;
      this.staffTipGlow.material.opacity = 0;
      this.swordTipGlow.material.opacity = 0;
      this.slingGlow.material.opacity = 0;
      // Default resting weapon orientation
      if (p.attackState === ATK_SLASH || p.attackState === ATK_SPECIAL_RELEASE) {
        const isSpec = p.attackState === ATK_SPECIAL_RELEASE;
        const swingProg = Math.min(1, 1 - (p.attackTimer || 0) / (isSpec ? 0.24 : 0.18));
        targetFArm = lerp(1.45, -0.95, Math.sin(swingProg * Math.PI * 0.55));
        targetTilt = isSpec ? -0.24 : -0.18;
      } else if (isSling) {
        targetFArm += 0.22;
      } else {
        // Slightly angle staff/sword forward for crisp silhouette
        targetFArm += 0.18;
      }
    }

    // Smoothly interpolate channels
    this._bLegAngle = lerp(this._bLegAngle, targetBLeg, blendAlpha);
    this._fLegAngle = lerp(this._fLegAngle, targetFLeg, blendAlpha);
    this._bArmAngle = lerp(this._bArmAngle, targetBArm, blendAlpha);
    this._fArmAngle = lerp(this._fArmAngle, targetFArm, blendAlpha);
    this._bobY = lerp(this._bobY, targetBob, blendAlpha);
    this._bodyTilt = lerp(this._bodyTilt, targetTilt, blendAlpha);
    this._capeAngle = lerp(this._capeAngle, targetCape, blendAlpha);
    this._headAngle = lerp(this._headAngle, targetHead, blendAlpha);

    // Apply transforms
    this.bodyPivot.position.set(vibX, 0.56 + this._bobY, 0);
    this.bodyPivot.rotation.z = this._bodyTilt;
    this.backLegPivot.rotation.z = this._bLegAngle;
    this.frontLegPivot.rotation.z = this._fLegAngle;
    this.backArmPivot.rotation.z = this._bArmAngle;
    this.frontArmPivot.rotation.z = this._fArmAngle;
    this.capePivot.rotation.z = this._capeAngle;
    this.headPivot.rotation.z = this._headAngle;
    this.ribbonPivot.rotation.z = -0.15 - this._runWeight * 0.42 + Math.sin(timeSec * 8.5) * 0.16;

    // Slight weapon tilt so staff stays upright while held during run
    this.staffGroup.rotation.z = isCharging ? -0.35 : -0.32 - this._fArmAngle * 0.28;
    this.swordGroup.rotation.z = isCharging ? -0.55 : -0.95;

    // Hit flash tint
    const flash = p.hitFlash > 0 && Math.floor(p.hitFlash * 26) % 2 === 0;
    for (let i = 0; i < this._mats.length; i += 1) {
      if (flash) {
        this._mats[i].emissive.setHex(0x883322);
        this._mats[i].emissiveIntensity = 0.95;
      } else {
        this._mats[i].emissive.setHex(0x3a222b);
        this._mats[i].emissiveIntensity = 0.36;
      }
    }
  }

  dispose() {
    for (let i = 0; i < this._textures.length; i += 1) {
      this._textures[i].dispose();
    }
    for (let i = 0; i < this._mats.length; i += 1) {
      this._mats[i].dispose();
    }
  }
}
