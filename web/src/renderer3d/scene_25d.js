// Layered 2.5D Three.js scene (Kingdom: Two Crowns inspired HD-2D side view).
// Optimized for stable 30 FPS with zero per-frame allocations, additive glow sprites
// (no EffectComposer/UnrealBloomPass), separated static altar stone + animated fire,
// Pillar of Fire VFX, David weapon swap (Staff <-> Sling + prayer), Bear quadruped walk,
// Goliath forehead/stun/embedded spear visuals, and floating damage/prompt overlay.

import * as THREE from 'three';
import {
  WORLD_SCALE,
  GROUND_Y,
  PLAYER_HALF_W,
  PLAYER_H,
  GOLIATH_HALF_W,
  GOLIATH_H,
  GOLIATH_FOREHEAD_H,
  WEAPON_SLING,
  ATK_SLASH,
  ATK_CHARGE,
  ATK_SPECIAL_RELEASE,
  ATK_PRAYING,
  ENEMY_SHIELD,
  ENEMY_ARCHER,
  ENEMY_GOLIATH,
  ENEMY_BEAR,
  ENEMY_LION,
  DEATH_ALIVE,
  DEATH_DYING_NORMAL,
  DEATH_DYING_SPECIAL,
  DEATH_NORMAL_DURATION,
  DEATH_SPECIAL_XRAY_TIME,
  DEATH_SPECIAL_DURATION,
  WEAPON_SWORD,
  AI_PATROL,
  AI_TELEGRAPH,
  AI_ATTACK,
  AI_STAGGER,
  AI_SLAM_TELEGRAPH,
  AI_SPEAR_TELEGRAPH,
  AI_ROCK_TELEGRAPH,
  AI_BOSS_KNEEL,
  AI_CHARGE_TELEGRAPH,
  AI_LEAP,
  AI_SPEAR_DASH_TELEGRAPH,
  AI_SPEAR_DASH,
  AI_SHIELD_CHARGE_TELEGRAPH,
  AI_SHIELD_CHARGE,
  AI_SHIELD_RECOVERY,
  AI_PROVOKE,
  AI_STATE_NAMES,
  ENEMY_NAMES,
  PICKUP_WATER,
  PICKUP_ARMOR,
  PROJ_ANOINTING_WAVE,
  PROJ_BOSS_WAVE,
  PROJ_BOSS_SPEAR,
  PROJ_FALLING_ROCK,
  PROJ_ANOINTED_STONE,
  PROJ_SMOOTH_STONE,
  PROJ_SLING_STONE,
  bloodToWorld,
  bloodToWorldInto,
  enemyDims,
  MOVE_SPEED,
  PLAYER_DEATH_DURATION,
} from './blood_bridge.js';
import { PixelSpriteAtlas } from './pixel_sprites.js';
import { setSheetFrame } from './kingdom_atlas.js';
import { WaterReflectionSystem } from './water_shader.js';
import { LightingAndBloom } from './lighting_and_bloom.js';
import { createXrayTextureSet, createDroppedWeaponTextures } from './xray_textures.js';

const FIRE_PILLAR_DURATION = 1.15;
const CHARGE_READY_SEC = 0.45;

const SKY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uStageTint;
  varying vec2 vUv;
  void main() {
    vec3 zenith = vec3(0.11, 0.08, 0.19) * uStageTint;
    vec3 violet = vec3(0.30, 0.15, 0.27) * uStageTint;
    vec3 amber  = vec3(0.84, 0.36, 0.22) * uStageTint;
    vec3 gold   = vec3(1.00, 0.72, 0.32);

    float h = clamp(vUv.y, 0.0, 1.0);
    vec3 col = mix(gold, amber, smoothstep(0.0, 0.22, h));
    col = mix(col, violet, smoothstep(0.18, 0.54, h));
    col = mix(col, zenith, smoothstep(0.48, 0.96, h));

    vec2 sunPos = vec2(0.62, 0.14);
    vec2 d = (vUv - sunPos) * vec2(1.78, 1.0);
    float dist = length(d);
    col += vec3(1.0, 0.85, 0.52) * exp(-dist * 11.0) * 0.75;
    col += vec3(1.0, 0.96, 0.82) * smoothstep(0.078, 0.068, dist) * 0.95;

    float angle = atan(d.y, d.x);
    float ray = pow(max(0.0, sin(angle * 11.0 + uTime * 0.08)), 6.0);
    col += vec3(1.0, 0.76, 0.40) * ray * smoothstep(0.55, 0.08, dist) * 0.14;

    float cloud = smoothstep(0.42, 0.72, sin(vUv.x * 16.0 + uTime * 0.05) * sin(vUv.y * 22.0));
    col = mix(col, vec3(0.95, 0.52, 0.30) * uStageTint, cloud * 0.12 * smoothstep(0.05, 0.35, h) * smoothstep(0.75, 0.35, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeSilhouetteTexture(drawFn, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDistantGoliathTex() {
  return makeSilhouetteTexture((ctx) => {
    ctx.fillStyle = '#2b1420';
    ctx.beginPath();
    ctx.moveTo(22, 120);
    ctx.lineTo(24, 72);
    ctx.lineTo(16, 44);
    ctx.lineTo(22, 26);
    ctx.lineTo(31, 22);
    ctx.lineTo(32, 12);
    ctx.lineTo(42, 12);
    ctx.lineTo(43, 22);
    ctx.lineTo(54, 28);
    ctx.lineTo(58, 56);
    ctx.lineTo(50, 74);
    ctx.lineTo(52, 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(24, 5, 22, 6);
    ctx.fillRect(28, 2, 14, 4);
    ctx.fillRect(60, 0, 3, 120);
    ctx.fillRect(57, 0, 9, 10);
    ctx.fillRect(6, 36, 13, 46);
    ctx.fillStyle = '#ff9852';
    ctx.fillRect(35, 16, 3, 2);
  }, 72, 120);
}

function makeHillBandTex(seed, colorTop, colorBot) {
  return makeSilhouetteTexture((ctx, w, h) => {
    ctx.fillStyle = colorBot;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      const n =
        Math.sin((x / w) * Math.PI * 2 * 2 + seed) * 26 +
        Math.sin((x / w) * Math.PI * 2 * 5 + seed * 1.7) * 14 +
        Math.cos((x / w) * Math.PI * 2 * 9 + seed * 0.4) * 5;
      ctx.lineTo(x, Math.round((h * 0.48 + n) / 2) * 2);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = colorTop;
    ctx.lineWidth = 3;
    ctx.stroke();
  }, 512, 160);
}

function makeRadialGlowTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 240, 175, 0.95)');
  g.addColorStop(0.32, 'rgba(255, 160, 56, 0.50)');
  g.addColorStop(0.72, 'rgba(255, 96, 24, 0.14)');
  g.addColorStop(1, 'rgba(255, 84, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBeamTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0.0, 'rgba(255, 132, 32, 0)');
  g.addColorStop(0.24, 'rgba(255, 168, 56, 0.55)');
  g.addColorStop(0.5, 'rgba(255, 248, 200, 1.0)');
  g.addColorStop(0.76, 'rgba(255, 168, 56, 0.55)');
  g.addColorStop(1.0, 'rgba(255, 132, 32, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSlingSpinTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(255, 232, 130, 0.92)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(32, 32, 22, 0.2, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = '#fff6cc';
  ctx.beginPath();
  ctx.arc(32 + Math.cos(Math.PI * 1.45) * 22, 32 + Math.sin(Math.PI * 1.45) * 22, 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStunHaloTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(255, 226, 110, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(64, 24, 48, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff6b8';
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const x = 64 + Math.cos(a) * 48;
    const y = 24 + Math.sin(a) * 12;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class KingdomScene25D {
  constructor(canvas, debugCanvas, kingdomAtlas = null) {
    this.canvas = canvas;
    this.debugCanvas = debugCanvas;
    this.debugCtx = debugCanvas ? debugCanvas.getContext('2d') : null;
    this.width = canvas.clientWidth || 1280;
    this.height = canvas.clientHeight || 720;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#231320');

    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.5, 120);
    this.camera.position.set(10, 2.8, 13.8);
    this.camera.lookAt(10, 1.5, 0);

    this.atlas = new PixelSpriteAtlas();
    this.kingdom = kingdomAtlas && kingdomAtlas.loaded ? kingdomAtlas : null;
    this.lighting = new LightingAndBloom(this.renderer, this.scene, this.camera);
    this.water = new WaterReflectionSystem(this.renderer, this.scene, this.camera, this.width, this.height);

    this.reedInstanced = null;
    this.reedCount = 18;
    this.tallGrassInstanced = null;
    this.reflectionHidden = [];
    this._propCache = new Map();
    this._instDummy = new THREE.Object3D();
    this.levelMeshes = [];
    this.altarSprites = [];
    this.pickupSprites = [];
    this.enemySprites = [];
    this.waveSprites = [];
    this.emberPoints = null;
    this.emberMeta = [];
    this.builtLevelKey = '';
    this.screenShake = 0;
    this.reducedMotion = false;
    this.spearPlatMesh = null;
    this.debugEnabled = false;
    this.isMobile = this.width <= 960 || this.height <= 520;
    this.isPortrait = this.height > this.width;
    this._overlayDirty = false;

    // Pre-allocated scratch vectors & colors (zero per-frame allocations in render)
    this._projVec = new THREE.Vector3();
    this._pPos = { x: 0, y: 0 };
    this._ePos = { x: 0, y: 0 };
    this._wPos = { x: 0, y: 0 };
    this._aPos = { x: 0, y: 0 };
    this._projOut = { x: 0, y: 0 };
    this._projOut2 = { x: 0, y: 0 };
    this._tmpColor = new THREE.Color();
    this._colorWhite = new THREE.Color('#ffffff');
    this._colorHit = new THREE.Color('#ffd8b0');
    this._colorEnemyHit = new THREE.Color('#ffe5be');
    this._colorCharge = new THREE.Color('#d89c2e');
    this._colorChargeReady = new THREE.Color('#fff2b0');
    this._colorPray = new THREE.Color('#ffda75');
    this._colorEmissiveBase = new THREE.Color('#3a222b');
    this._colorEnemyEmissive = new THREE.Color('#321f27');
    this._colorAltarLit = new THREE.Color('#ffac42');
    this._colorAltarDark = new THREE.Color('#261a1e');

    // Pre-allocated floating damage/status text pool (12 entries)
    this._floatingTexts = Array.from({ length: 12 }, () => ({
      active: false, bx: 0, by: 0, vy: 0, life: 0, maxLife: 1, text: '', color: '#ffe49c',
    }));
    this._floatCursor = 0;

    this.radialGlowTex = makeRadialGlowTex();
    this.beamTex = makeBeamTex();
    this.xrayTex = createXrayTextureSet(THREE);
    this.droppedWeaponTex = createDroppedWeaponTextures(THREE);
    this._lastPlayerDeathState = DEATH_ALIVE;

    this._buildSkyAndParallax();
    this._buildPlayer();
    this._buildFirePillar();
    this._buildBossOverlays();
    this._buildEmbers();
    this._buildParticlePool();
    this._buildAshParticlePool();
    this._buildSpecialDeathAuraPool();
    this._buildDroppedWeaponPool();
    this._buildSpearPlatform();
  }

  _buildSkyAndParallax() {
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uStageTint: { value: new THREE.Vector3(1.06, 0.96, 0.90) },
      },
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(110, 44), this.skyMat);
    this.skyMesh.position.set(20, 9.5, -28);
    this.scene.add(this.skyMesh);

    const goliathSil = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeDistantGoliathTex(), transparent: true, opacity: 0.48, fog: true })
    );
    goliathSil.scale.set(9.5, 15.8, 1);
    goliathSil.position.set(29, 6.2, -24);
    this.scene.add(goliathSil);
    this.distantGoliath = goliathSil;

    const farTex = makeHillBandTex(0.5, '#9d5940', '#3d2130');
    this.farHills = [];
    for (let i = -1; i <= 2; i += 1) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(38, 11.5),
        new THREE.MeshBasicMaterial({ map: farTex, transparent: true, depthWrite: false })
      );
      m.position.set(i * 38, 3.8, -18);
      this.scene.add(m);
      this.farHills.push(m);
    }

    const midTex = makeHillBandTex(2.2, '#8b573b', '#261822');
    this.midHills = [];
    for (let i = -1; i <= 2; i += 1) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(32, 8.2),
        new THREE.MeshBasicMaterial({ map: midTex, transparent: true, depthWrite: false })
      );
      m.position.set(i * 32, 2.3, -11);
      this.scene.add(m);
      this.midHills.push(m);
    }

    const reedTex = this.kingdom?.props?.reeds || this.atlas.env.reed;
    const reedMat = new THREE.MeshBasicMaterial({
      map: reedTex,
      color: this.kingdom ? '#160f1a' : '#ffffff',
      transparent: true,
      alphaTest: 0.45,
      depthWrite: false,
    });
    const reedGeo = new THREE.PlaneGeometry(2.05, 1.0);
    this.reedInstanced = new THREE.InstancedMesh(reedGeo, reedMat, this.reedCount);
    this.reedInstanced.renderOrder = 30;
    this.reedInstanced.frustumCulled = false;
    for (let i = 0; i < this.reedCount; i += 1) {
      const h = 1.65 + (i % 3) * 0.46;
      this._instDummy.position.set(i * 3.1 - 3, -2.55 + h * 0.35, 3.1 + (i % 2) * 0.25);
      this._instDummy.scale.set(1, h, 1);
      this._instDummy.updateMatrix();
      this.reedInstanced.setMatrixAt(i, this._instDummy.matrix);
    }
    this.reedInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.reedInstanced);
    this.reflectionHidden = [this.reedInstanced];
  }

  _buildPlayer() {
    if (this.kingdom) {
      this.davidFootSheet = this.kingdom.cloneSheet('david_foot');
      this.davidSlingSheet = this.kingdom.sprites.david_sling
        ? this.kingdom.cloneSheet('david_sling')
        : this.davidFootSheet;
      this.davidChargeWalkSheet = this.kingdom.sprites.david_charge_walk
        ? this.kingdom.cloneSheet('david_charge_walk')
        : null;
      this.davidDonkeySheet = this.kingdom.cloneSheet('david_donkey');
      this.playerMat = new THREE.MeshLambertMaterial({
        map: this.davidFootSheet.tex,
        emissive: new THREE.Color('#3a222b'),
        emissiveIntensity: 0.36,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });
    } else {
      this.davidChargeWalkSheet = null;
      this.playerMat = new THREE.MeshBasicMaterial({
        map: this.atlas.david.idle[0],
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide,
      });
    }
    this._playerStridePhase = 0;
    this._playerRunBlend = 0;
    this._playerChargeBlend = 0;
    this._lastPlayerDeathState = DEATH_ALIVE;

    const geo = new THREE.PlaneGeometry(1.65, 1.65);
    geo.translate(0, 0.825, 0);
    this.playerMesh = new THREE.Mesh(geo, this.playerMat);
    this.playerMesh.position.set(2.5, 0, 0.62);
    this.playerMesh.renderOrder = 10;
    this.scene.add(this.playerMesh);

    // Persistent additive charge glow aura behind David
    this.chargeAuraMat = new THREE.MeshBasicMaterial({
      map: this.radialGlowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.chargeAuraMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), this.chargeAuraMat);
    this.chargeAuraMesh.visible = false;
    this.chargeAuraMesh.renderOrder = 9;
    this.scene.add(this.chargeAuraMesh);

    // Persistent golden glow sprite anchored at David's pulled-back staff tip while charging
    this.staffTipGlowMat = new THREE.MeshBasicMaterial({
      map: this.radialGlowTex,
      color: '#ffe27c',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.staffTipGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), this.staffTipGlowMat);
    this.staffTipGlowMesh.visible = false;
    this.staffTipGlowMesh.renderOrder = 12;
    this.scene.add(this.staffTipGlowMesh);

    // Persistent spinning golden sling arc indicator above David when charging WEAPON_SLING
    this.slingSpinMat = new THREE.MeshBasicMaterial({
      map: makeSlingSpinTex(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.slingSpinMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), this.slingSpinMat);
    this.slingSpinMesh.visible = false;
    this.slingSpinMesh.renderOrder = 12;
    this.scene.add(this.slingSpinMesh);
  }

  _buildFirePillar() {
    this.firePillarGroup = new THREE.Group();
    this.firePillarGroup.visible = false;
    this.firePillarGroup.renderOrder = 18;

    this.pillarOuterMat = new THREE.MeshBasicMaterial({
      map: this.beamTex,
      color: '#ff942e',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerGeo = new THREE.PlaneGeometry(3.4, 22);
    outerGeo.translate(0, 11, 0);
    this.pillarOuter = new THREE.Mesh(outerGeo, this.pillarOuterMat);
    this.firePillarGroup.add(this.pillarOuter);

    this.pillarCoreMat = new THREE.MeshBasicMaterial({
      map: this.beamTex,
      color: '#fff5c8',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coreGeo = new THREE.PlaneGeometry(1.45, 22);
    coreGeo.translate(0, 11, 0);
    this.pillarCore = new THREE.Mesh(coreGeo, this.pillarCoreMat);
    this.pillarCore.position.z = 0.04;
    this.firePillarGroup.add(this.pillarCore);

    this.pillarImpactMat = new THREE.MeshBasicMaterial({
      map: this.radialGlowTex,
      color: '#ffd978',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.pillarImpact = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.2), this.pillarImpactMat);
    this.pillarImpact.position.set(0, 1.35, 0.08);
    this.firePillarGroup.add(this.pillarImpact);

    this.firePillarGroup.position.set(0, 0, 0.35);
    this.scene.add(this.firePillarGroup);
  }

  _buildBossOverlays() {
    // Exposed forehead glint target marker (visible when goliathForeheadOpen && !goliathIsStunned)
    this.foreheadGlintMat = new THREE.MeshBasicMaterial({
      map: this.radialGlowTex,
      color: '#fff2a0',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.foreheadGlintMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), this.foreheadGlintMat);
    this.foreheadGlintMesh.visible = false;
    this.foreheadGlintMesh.renderOrder = 13;
    this.scene.add(this.foreheadGlintMesh);

    // Spinning golden stun halo when Goliath is STUNNED (AI_STAGGER / KNEEL)
    this.stunHaloMat = new THREE.MeshBasicMaterial({
      map: makeStunHaloTex(),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.stunHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.72), this.stunHaloMat);
    this.stunHaloMesh.visible = false;
    this.stunHaloMesh.renderOrder = 13;
    this.scene.add(this.stunHaloMesh);

    // Persistent angled embedded spear stuck in the ground after SPEAR_THROW
    this.embeddedSpearGroup = new THREE.Group();
    const shaftGeo = new THREE.BoxGeometry(0.08, 2.35, 0.08);
    shaftGeo.translate(0, 1.0, 0);
    const shaftMat = new THREE.MeshLambertMaterial({
      color: '#8f6234',
      emissive: new THREE.Color('#301c0e'),
      emissiveIntensity: 0.35,
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    const tipGeo = new THREE.ConeGeometry(0.14, 0.42, 4);
    tipGeo.rotateX(Math.PI);
    const tipMat = new THREE.MeshLambertMaterial({
      color: '#d9b566',
      emissive: new THREE.Color('#705018'),
      emissiveIntensity: 0.45,
    });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = 0.05;
    this.embeddedSpearGroup.add(shaft);
    this.embeddedSpearGroup.add(tip);
    this.embeddedSpearGroup.visible = false;
    this.embeddedSpearGroup.renderOrder = 8;
    this.scene.add(this.embeddedSpearGroup);
  }

  _buildEmbers() {
    const count = 44;
    const positions = new Float32Array(count * 3);
    this.emberMeta = [];
    for (let i = 0; i < count; i += 1) {
      const x = Math.random() * 50;
      const y = 0.2 + Math.random() * 5.2;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
      this.emberMeta.push({
        baseX: x,
        vy: 0.35 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        isAltar: i < 18,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffcf6b',
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(geo, mat);
    this.emberPoints.renderOrder = 15;
    this.scene.add(this.emberPoints);
  }

  _buildParticlePool() {
    const count = 120;
    this.particleCount = count;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.particleMeta = Array.from({ length: count }, () => ({
      active: false, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 0,
    }));
    this.particleCursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.particlePoints.renderOrder = 16;
    this.scene.add(this.particlePoints);
  }

  _buildAshParticlePool() {
    const count = 240;
    this.ashCount = count;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) positions[i * 3] = -999;
    this.ashMeta = Array.from({ length: count }, () => ({
      active: false, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 0.9,
    }));
    this.ashCursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.ashPoints = new THREE.Points(geo, mat);
    this.ashPoints.frustumCulled = false;
    this.ashPoints.renderOrder = 17;
    this.scene.add(this.ashPoints);
  }

  _buildSpecialDeathAuraPool() {
    this.specialAuraPool = [];
    for (let i = 0; i < 4; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.radialGlowTex,
        color: '#ff962e',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.8), mat);
      mesh.visible = false;
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.specialAuraPool.push({ mesh, mat, inUse: false });
    }
  }

  _buildDroppedWeaponPool() {
    this.droppedWeaponPool = [];
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.MeshLambertMaterial({
        map: this.droppedWeaponTex.spear,
        transparent: true,
        alphaTest: 0.25,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat);
      mesh.visible = false;
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      this.droppedWeaponPool.push({
        active: false, mesh, mat, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, life: 0, maxLife: 1.0, groundY: 0.08,
      });
    }
    this._dropCursor = 0;
  }

  _spawnPulverizationBurst(bx, by, heightPx = 54, widthPx = 32, count = 42) {
    if (this.reducedMotion || !this.ashPoints) return;
    const pos = this.ashPoints.geometry.attributes.position;
    const col = this.ashPoints.geometry.attributes.color;
    for (let i = 0; i < count; i += 1) {
      const idx = this.ashCursor;
      this.ashCursor = (idx + 1) % this.ashCount;
      const rx = bx + (Math.random() - 0.5) * widthPx * 1.4;
      const ry = by - Math.random() * heightPx;
      bloodToWorldInto(rx, ry, this._aPos);
      pos.setXYZ(idx, this._aPos.x, this._aPos.y, 0.78);
      const isEmber = i % 3 === 0;
      if (isEmber) {
        this._tmpColor.set(i % 6 === 0 ? '#ffe072' : '#ff6b1a');
      } else {
        const g = 0.14 + Math.random() * 0.16;
        this._tmpColor.setRGB(g + 0.04, g, g);
      }
      col.setXYZ(idx, this._tmpColor.r, this._tmpColor.g, this._tmpColor.b);
      const m = this.ashMeta[idx];
      m.active = true;
      m.vx = (Math.random() - 0.5) * 2.8;
      m.vy = 1.4 + Math.random() * 3.2;
      m.life = 0.45 + Math.random() * 0.45;
      m.maxLife = m.life;
      m.gravity = isEmber ? 0.65 : -0.55;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  _spawnDroppedWeapon(bx, by, weaponKey, dir = 1) {
    if (!this.droppedWeaponPool.length) return;
    const slot = this.droppedWeaponPool[this._dropCursor];
    this._dropCursor = (this._dropCursor + 1) % this.droppedWeaponPool.length;
    bloodToWorldInto(bx, by - 24, this._aPos);
    slot.active = true;
    slot.x = this._aPos.x;
    slot.y = this._aPos.y;
    slot.groundY = bloodToWorld(bx, by).y + 0.10;
    slot.vx = dir * (1.3 + Math.random() * 1.1);
    slot.vy = 2.6 + Math.random() * 1.2;
    slot.rot = 0;
    slot.vrot = dir * -7.2;
    slot.life = 1.15;
    slot.maxLife = 1.15;
    slot.mat.map = this.droppedWeaponTex[weaponKey] || this.droppedWeaponTex.spear;
    slot.mat.opacity = 1;
    slot.mat.needsUpdate = true;
    slot.mesh.visible = true;
    slot.mesh.position.set(slot.x, slot.y, 0.56);
    slot.mesh.rotation.z = 0;
  }

  _updateAshAndDrops(dt) {
    if (this.ashPoints) {
      const pos = this.ashPoints.geometry.attributes.position;
      let dirty = false;
      for (let i = 0; i < this.ashCount; i += 1) {
        const m = this.ashMeta[i];
        if (!m.active) continue;
        m.life -= dt;
        if (m.life <= 0) {
          m.active = false;
          pos.setXYZ(i, -999, -999, -999);
        } else {
          m.vy += m.gravity * dt;
          m.vx *= Math.max(0, 1 - 1.8 * dt);
          pos.setXYZ(i, pos.getX(i) + m.vx * dt, pos.getY(i) + m.vy * dt, pos.getZ(i));
        }
        dirty = true;
      }
      if (dirty) pos.needsUpdate = true;
    }

    for (let i = 0; i < this.droppedWeaponPool.length; i += 1) {
      const d = this.droppedWeaponPool[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vy -= 12.5 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (d.y <= d.groundY) {
        d.y = d.groundY;
        if (Math.abs(d.vy) > 0.6) {
          d.vy = -d.vy * 0.36;
          d.vx *= 0.55;
          d.vrot *= 0.45;
        } else {
          d.vy = 0;
          d.vx *= Math.max(0, 1 - 8 * dt);
          d.vrot *= Math.max(0, 1 - 8 * dt);
        }
      }
      d.mesh.position.set(d.x, d.y, 0.56);
      d.mesh.rotation.z = d.rot;
      d.mat.opacity = d.life < 0.35 ? Math.max(0, d.life / 0.35) : 1;
    }
  }

  _buildSpearPlatform() {
    const geo = new THREE.BoxGeometry(1, 0.24, 0.42);
    const mat = new THREE.MeshLambertMaterial({
      color: '#c9a056',
      emissive: new THREE.Color('#6b4714'),
      emissiveIntensity: 0.55,
    });
    this.spearPlatMesh = new THREE.Mesh(geo, mat);
    this.spearPlatMesh.visible = false;
    this.spearPlatMesh.renderOrder = 7;
    this.scene.add(this.spearPlatMesh);
  }

  _emitParticle(bx, by, vx, vy, life, hex, gravity = -3.8) {
    if (this.reducedMotion || !this.particlePoints) return;
    const idx = this.particleCursor;
    this.particleCursor = (idx + 1) % this.particleCount;
    bloodToWorldInto(bx, by, this._aPos);
    const pos = this.particlePoints.geometry.attributes.position;
    const col = this.particlePoints.geometry.attributes.color;
    pos.setXYZ(idx, this._aPos.x, this._aPos.y, 0.74);
    this._tmpColor.set(hex);
    col.setXYZ(idx, this._tmpColor.r, this._tmpColor.g, this._tmpColor.b);
    const m = this.particleMeta[idx];
    m.active = true;
    m.vx = vx;
    m.vy = vy;
    m.life = life;
    m.maxLife = life;
    m.gravity = gravity;
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  spawnFloatingText(bx, by, text, color = '#ffe49c') {
    const slot = this._floatingTexts[this._floatCursor];
    this._floatCursor = (this._floatCursor + 1) % this._floatingTexts.length;
    slot.active = true;
    slot.bx = bx;
    slot.by = by;
    slot.vy = -44; // rises in Blood Y-down coords
    slot.life = 0.95;
    slot.maxLife = 0.95;
    slot.text = text;
    slot.color = color;
  }

  spawnDust(bx, by, dir = 0, mounted = false) {
    const n = mounted ? 6 : 3;
    for (let i = 0; i < n; i += 1) {
      const vx = (-dir * (0.9 + Math.random() * 1.4)) + (Math.random() - 0.5) * 1.2;
      const vy = 0.6 + Math.random() * (mounted ? 1.8 : 1.0);
      this._emitParticle(bx + (Math.random() - 0.5) * 14, by - 2, vx, vy, 0.34 + Math.random() * 0.2, '#c8ab80', -2.6);
    }
  }

  spawnSparks(bx, by, hex = '#ffe082') {
    for (let i = 0; i < 9; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.6 + Math.random() * 3.4;
      this._emitParticle(bx, by, Math.cos(a) * s, Math.sin(a) * s + 0.8, 0.28 + Math.random() * 0.18, hex, -5.2);
    }
  }

  spawnWaterBurst(bx, by) {
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 2.8;
      this._emitParticle(bx, by, Math.cos(a) * s, Math.sin(a) * s + 1.2, 0.42 + Math.random() * 0.18, '#62c5ff', -4.2);
    }
  }

  spawnArmorBurst(bx, by) {
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * Math.PI * 2;
      this._emitParticle(bx, by, Math.cos(a) * 2.2, Math.sin(a) * 2.2 + 1.0, 0.42, '#f4cf7a', -3.0);
    }
  }

  spawnSmoothStoneBurst(bx, by) {
    for (let i = 0; i < 12; i += 1) {
      const a = Math.random() * Math.PI * 2;
      this._emitParticle(bx, by, Math.cos(a) * 2.6, Math.sin(a) * 2.6 + 1.2, 0.45, i % 2 === 0 ? '#a8e3ff' : '#fff0b3', -2.4);
    }
  }

  spawnAltarBurst(bx, by) {
    for (let i = 0; i < 24; i += 1) {
      const vx = (Math.random() - 0.5) * 3.2;
      const vy = 2.0 + Math.random() * 4.4;
      this._emitParticle(bx + (Math.random() - 0.5) * 32, by - 28, vx, vy, 0.65 + Math.random() * 0.4, i % 2 === 0 ? '#ffcf5c' : '#ff8c38', -1.4);
    }
  }

  updateParticles(dt) {
    if (!this.particlePoints) return;
    const pos = this.particlePoints.geometry.attributes.position;
    let dirty = false;
    for (let i = 0; i < this.particleCount; i += 1) {
      const m = this.particleMeta[i];
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        pos.setXYZ(i, -999, -999, -999);
      } else {
        m.vy += m.gravity * dt;
        pos.setXYZ(i, pos.getX(i) + m.vx * dt, pos.getY(i) + m.vy * dt, pos.getZ(i));
      }
      dirty = true;
    }
    if (dirty) pos.needsUpdate = true;
  }

  clearEffects() {
    this.builtLevelKey = '';
    this.screenShake = 0;
    this.smoothCamX = undefined;
    if (this.particlePoints) {
      const pos = this.particlePoints.geometry.attributes.position;
      for (let i = 0; i < this.particleCount; i += 1) {
        this.particleMeta[i].active = false;
        pos.setXYZ(i, -999, -999, -999);
      }
      pos.needsUpdate = true;
    }
    for (let i = 0; i < this._floatingTexts.length; i += 1) {
      this._floatingTexts[i].active = false;
    }
    if (this.spearPlatMesh) this.spearPlatMesh.visible = false;
    if (this.embeddedSpearGroup) this.embeddedSpearGroup.visible = false;
    if (this.firePillarGroup) this.firePillarGroup.visible = false;
    if (this.foreheadGlintMesh) this.foreheadGlintMesh.visible = false;
    if (this.stunHaloMesh) this.stunHaloMesh.visible = false;
    if (this.staffTipGlowMesh) this.staffTipGlowMesh.visible = false;
    this._playerRunBlend = 0;
    this._playerChargeBlend = 0;
    this._lastPlayerDeathState = DEATH_ALIVE;
    if (this.ashPoints) {
      const pos = this.ashPoints.geometry.attributes.position;
      for (let i = 0; i < this.ashCount; i += 1) {
        this.ashMeta[i].active = false;
        pos.setXYZ(i, -999, -999, -999);
      }
      pos.needsUpdate = true;
    }
    if (this.specialAuraPool) {
      for (let i = 0; i < this.specialAuraPool.length; i += 1) {
        this.specialAuraPool[i].mesh.visible = false;
      }
    }
    if (this.droppedWeaponPool) {
      for (let i = 0; i < this.droppedWeaponPool.length; i += 1) {
        this.droppedWeaponPool[i].active = false;
        this.droppedWeaponPool[i].mesh.visible = false;
      }
    }
    for (let i = 0; i < this.enemySprites.length; i += 1) {
      this.enemySprites[i].lastDeathState = DEATH_ALIVE;
      this.enemySprites[i].pulverized = false;
      this.enemySprites[i].mesh.rotation.z = 0;
    }
  }

  _getCachedProp(key, buildFn) {
    let entry = this._propCache.get(key);
    if (!entry) {
      entry = buildFn();
      this._propCache.set(key, entry);
    }
    return entry;
  }

  _clearLevelMeshes() {
    for (const m of this.levelMeshes) {
      this.scene.remove(m);
      if (m.userData?.disposeGeo && m.geometry) m.geometry.dispose();
    }
    this.levelMeshes.length = 0;
    this.altarSprites.length = 0;
    this.pickupSprites.length = 0;
    this.tallGrassInstanced = null;
    this.reflectionHidden = this.reedInstanced ? [this.reedInstanced] : [];
  }

  _syncLevelGeometry(snapshot) {
    const platCount = snapshot.platformCount ?? snapshot.platforms.length;
    const altarCount = snapshot.altarCount ?? snapshot.altars.length;
    const waterCount = snapshot.waterCount ?? snapshot.waters.length;
    const hazardCount = snapshot.hazardCount ?? (snapshot.hazards ? snapshot.hazards.length : 0);
    const key = `${snapshot.stageId}:${platCount}:${altarCount}:${waterCount}:${hazardCount}`;
    if (key === this.builtLevelKey) return;
    this.builtLevelKey = key;
    this._clearLevelMeshes();

    const grassPositions = [];

    for (let i = 0; i < platCount; i += 1) {
      const p = snapshot.platforms[i];
      if (!p || p.w <= 0 || p.kind === 2) continue;
      const w = p.w * WORLD_SCALE;
      const isGround = p.kind === 0;
      const h = isGround ? 1.45 : Math.max(0.58, p.h * WORLD_SCALE + 0.14);
      const top = bloodToWorld(p.x + p.w * 0.5, p.y);
      const repeatX = Math.max(1, Math.round(w / (isGround ? 8.0 : 5.4)));
      const mapTex = this.kingdom
        ? this.kingdom.cloneTiled(isGround ? 'ground_tile' : 'ledge_tile', repeatX)
        : this.atlas.env.ground;

      if (this.kingdom) {
        const sideMat = this._getCachedProp(isGround ? 'side_ground' : 'side_ledge', () =>
          new THREE.MeshLambertMaterial({ color: isGround ? '#2b1e15' : '#3a2b1f' })
        );
        const frontMat = new THREE.MeshLambertMaterial({
          map: mapTex,
          emissive: new THREE.Color('#21151a'),
          emissiveIntensity: 0.24,
          alphaTest: 0.45,
        });
        const geo = new THREE.BoxGeometry(w, h, isGround ? 1.2 : 0.72);
        const mesh = new THREE.Mesh(geo, [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]);
        mesh.userData.disposeGeo = true;
        mesh.position.set(top.x, top.y - h * 0.5 + (isGround ? 0.14 : 0.02), 0);
        this.scene.add(mesh);
        this.levelMeshes.push(mesh);
      } else {
        const mat = new THREE.MeshLambertMaterial({ map: mapTex });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, isGround ? 1.2 : 0.72), mat);
        mesh.userData.disposeGeo = true;
        mesh.position.set(top.x, top.y - h * 0.5, 0);
        this.scene.add(mesh);
        this.levelMeshes.push(mesh);
      }

      if (isGround) {
        for (let tx = p.x + 95; tx < p.x + p.w - 95; tx += 275) {
          const wp = bloodToWorld(tx, p.y);
          const idx = Math.floor(tx / 275);
          const tKey = idx % 2 === 0 ? 'olive_1' : 'olive_2';
          const prop = this._getCachedProp(tKey, () => {
            const tTex = this.kingdom
              ? (tKey === 'olive_1' ? this.kingdom.props.olive_1 : this.kingdom.props.olive_2)
              : this.atlas.env.oliveTree;
            const tw = tKey === 'olive_1' ? 4.4 : 4.8;
            const th = 4.6;
            const g = new THREE.PlaneGeometry(tw, th);
            g.translate(0, th * 0.49, 0);
            const m = new THREE.MeshLambertMaterial({
              map: tTex,
              emissive: new THREE.Color('#261c22'),
              emissiveIntensity: 0.28,
              alphaTest: 0.5,
            });
            return { geo: g, mat: m };
          });
          const tree = new THREE.Mesh(prop.geo, prop.mat);
          tree.position.set(wp.x, wp.y, -1.15 - (idx % 2) * 0.45);
          this.scene.add(tree);
          this.levelMeshes.push(tree);
        }
        if (this.kingdom?.props?.ruin_wall) {
          const ruin = this._getCachedProp('ruin_wall', () => {
            const g = new THREE.PlaneGeometry(3.2, 3.2);
            g.translate(0, 1.56, 0);
            const m = new THREE.MeshLambertMaterial({
              map: this.kingdom.props.ruin_wall,
              emissive: new THREE.Color('#2b1e20'),
              emissiveIntensity: 0.24,
              alphaTest: 0.5,
            });
            return { geo: g, mat: m };
          });
          for (let rx = p.x + 360; rx < p.x + p.w - 180; rx += 590) {
            const wp = bloodToWorld(rx, p.y);
            const wall = new THREE.Mesh(ruin.geo, ruin.mat);
            wall.position.set(wp.x, wp.y, -1.55);
            this.scene.add(wall);
            this.levelMeshes.push(wall);
          }
        }
        for (let gx = p.x + 35; gx < p.x + p.w - 35; gx += 76) {
          const gp = bloodToWorld(gx, p.y);
          grassPositions.push(gp.x, gp.y);
        }
      }
    }

    // Collapse all tall grass blades into 1 InstancedMesh (excluded from reflection pass)
    if (grassPositions.length > 0) {
      const grassProp = this._getCachedProp('tall_grass', () => {
        const gTex = this.kingdom?.props?.tall_grass || this.atlas.env.tallGrass;
        const g = new THREE.PlaneGeometry(1.1, 0.92);
        g.translate(0, 0.44, 0);
        const m = new THREE.MeshLambertMaterial({
          map: gTex,
          emissive: new THREE.Color('#221d18'),
          emissiveIntensity: 0.25,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
        });
        return { geo: g, mat: m };
      });
      const count = grassPositions.length / 2;
      const inst = new THREE.InstancedMesh(grassProp.geo, grassProp.mat, count);
      for (let i = 0; i < count; i += 1) {
        this._instDummy.position.set(grassPositions[i * 2], grassPositions[i * 2 + 1], 0.36);
        this._instDummy.scale.set(1, 1, 1);
        this._instDummy.updateMatrix();
        inst.setMatrixAt(i, this._instDummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.scene.add(inst);
      this.levelMeshes.push(inst);
      this.tallGrassInstanced = inst;
      this.reflectionHidden.push(inst);
    }

    const tentSpots = [{ x: 185, phil: false }];
    if (snapshot.stageId === 4) {
      tentSpots.push({ x: 1940, phil: true });
    } else if (snapshot.goalX > 600) {
      tentSpots.push({ x: snapshot.goalX, phil: false });
      tentSpots.push({ x: snapshot.goalX - 180, phil: snapshot.stageId === 3 });
    }
    for (const ts of tentSpots) {
      const wp = bloodToWorld(ts.x, GROUND_Y);
      const tKey = ts.phil ? 'tent_philistine' : 'tent_israel';
      const tent = this._getCachedProp(tKey, () => {
        const tTex = this.kingdom
          ? (ts.phil ? this.kingdom.props.tent_philistine : this.kingdom.props.tent_israel)
          : (ts.phil ? this.atlas.env.tentPhilistine : this.atlas.env.tentIsrael);
        const g = new THREE.PlaneGeometry(3.8, 3.25);
        g.translate(0, 1.6, 0);
        const m = new THREE.MeshLambertMaterial({
          map: tTex,
          emissive: new THREE.Color('#2a1d21'),
          emissiveIntensity: 0.26,
          alphaTest: 0.5,
        });
        return { geo: g, mat: m };
      });
      const mesh = new THREE.Mesh(tent.geo, tent.mat);
      mesh.position.set(wp.x, wp.y, -1.35);
      this.scene.add(mesh);
      this.levelMeshes.push(mesh);
    }

    if (snapshot.hazards && hazardCount > 0) {
      const spMat = this._getCachedProp('hazard_spike_mat', () =>
        new THREE.MeshLambertMaterial({
          color: '#5c3c2a',
          emissive: new THREE.Color('#2b1512'),
          emissiveIntensity: 0.25,
        })
      );
      for (let i = 0; i < hazardCount; i += 1) {
        const hz = snapshot.hazards[i];
        if (!hz || !hz.active || hz.w <= 0) continue;
        const hw = hz.w * WORLD_SCALE;
        const hh = Math.max(0.45, hz.h * WORLD_SCALE);
        const wp = bloodToWorld(hz.x + hz.w * 0.5, hz.y + hz.h);
        const spikeCount = Math.max(3, Math.round(hw / 0.28));
        for (let s = 0; s < spikeCount; s += 1) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, hh, 4), spMat);
          cone.userData.disposeGeo = true;
          const ox = -hw * 0.44 + (spikeCount > 1 ? (s / (spikeCount - 1)) * hw * 0.88 : 0);
          cone.position.set(wp.x + ox, wp.y + hh * 0.45, 0.25);
          this.scene.add(cone);
          this.levelMeshes.push(cone);
        }
      }
    }

    const springPositions = [];
    if (snapshot.oasisX > 0) springPositions.push(snapshot.oasisX);
    if (snapshot.creekX > 0 && Math.abs(snapshot.creekX - snapshot.oasisX) > 80) {
      springPositions.push(snapshot.creekX);
    }
    for (const sx of springPositions) {
      const wp = bloodToWorld(sx, GROUND_Y);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 0.42),
        new THREE.MeshBasicMaterial({
          color: '#57b8ff',
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.userData.disposeGeo = true;
      glow.position.set(wp.x, wp.y + 0.08, 0.42);
      this.scene.add(glow);
      this.levelMeshes.push(glow);
    }

    if (snapshot.stageId === 1 && snapshot.camelX > 0 && this.kingdom?.sprites?.david_donkey) {
      const wp = bloodToWorld(snapshot.camelX, GROUND_Y);
      const ds = this.kingdom.cloneSheet('david_donkey');
      setSheetFrame(ds.tex, 0, 0, ds.cols, ds.rows);
      const dMat = new THREE.MeshLambertMaterial({
        map: ds.tex,
        emissive: new THREE.Color('#5a4224'),
        emissiveIntensity: 0.42,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });
      const dGeo = new THREE.PlaneGeometry(2.2, 2.2);
      dGeo.translate(0, 1.1, 0);
      const dm = new THREE.Mesh(dGeo, dMat);
      dm.userData.disposeGeo = true;
      dm.position.set(wp.x, wp.y, 0.45);
      dm.scale.x = -1;
      this.scene.add(dm);
      this.levelMeshes.push(dm);
    }

    // Separated static altarBase (stone never moves/swaps) + animated altarFire group above bowl
    this.fireFrames = this.kingdom
      ? [this.kingdom.props.altar_fire_0, this.kingdom.props.altar_fire_1, this.kingdom.props.altar_fire_2].filter(Boolean)
      : [];

    for (let i = 0; i < altarCount; i += 1) {
      const a = snapshot.altars[i];
      if (!a || !a.active) continue;
      const wp = bloodToWorld(a.x, a.y);
      const unlitTex = this.kingdom?.props?.altar_unlit || this.atlas.env.altarUnlit;

      // 100% STATIC STONE BASE
      const baseMat = this.kingdom
        ? new THREE.MeshLambertMaterial({
            map: unlitTex,
            emissive: new THREE.Color('#261a1e'),
            emissiveIntensity: 0.22,
            alphaTest: 0.5,
          })
        : new THREE.MeshBasicMaterial({ map: unlitTex, transparent: true, alphaTest: 0.15 });
      const baseGeo = new THREE.PlaneGeometry(2.55, 2.98);
      baseGeo.translate(0, 1.46, 0);
      const altarBase = new THREE.Mesh(baseGeo, baseMat);
      altarBase.userData.disposeGeo = true;
      altarBase.position.set(wp.x, wp.y, -0.35);
      altarBase.renderOrder = 5;
      this.scene.add(altarBase);
      this.levelMeshes.push(altarBase);

      // SEPARATE ANIMATED FIRE GROUP (visible only when lit)
      const altarFire = new THREE.Group();
      altarFire.position.set(wp.x, wp.y + 1.50, -0.28);
      altarFire.visible = Boolean(a.activated);
      altarFire.renderOrder = 6;

      const fireTex0 = this.fireFrames[0] || this.atlas.env.altarLit[0];
      const fireMat = new THREE.MeshBasicMaterial({
        map: fireTex0,
        transparent: true,
        alphaTest: 0.15,
        depthWrite: false,
      });
      const fireGeo = new THREE.PlaneGeometry(1.75, 1.75);
      fireGeo.translate(0, 0.72, 0);
      const fireMesh = new THREE.Mesh(fireGeo, fireMat);
      altarFire.add(fireMesh);

      const glowMat = new THREE.MeshBasicMaterial({
        map: this.radialGlowTex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), glowMat);
      glowMesh.position.set(0, 0.55, -0.02);
      altarFire.add(glowMesh);

      this.scene.add(altarFire);
      this.levelMeshes.push(altarFire);

      this.altarSprites.push({ altarBase, altarFire, fireMesh, fireMat, glowMesh, glowMat, wp, index: i });
    }

    for (let i = 0; i < waterCount; i += 1) {
      const w = snapshot.waters[i];
      if (!w) continue;
      const wp = bloodToWorld(w.x, w.y);
      const tex = this.kingdom
        ? (w.kind === PICKUP_ARMOR
            ? this.kingdom.props.pickup_armor
            : w.kind === PICKUP_WATER
            ? this.kingdom.props.pickup_water
            : this.kingdom.props.pickup_stone)
        : (w.kind === PICKUP_ARMOR
            ? this.atlas.pickups.armor
            : w.kind === PICKUP_WATER
            ? this.atlas.pickups.water
            : this.atlas.pickups.stone);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.45 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), mat);
      mesh.userData.disposeGeo = true;
      mesh.position.set(wp.x, wp.y, 0.56);
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      this.levelMeshes.push(mesh);
      this.pickupSprites.push({ mesh, baseY: wp.y, index: i, bobPhase: w.bobPhase });
    }
  }

  _enemySheetKey(kind) {
    if (kind === ENEMY_SHIELD) return 'shield_guard';
    if (kind === ENEMY_ARCHER) return 'archer';
    if (kind === ENEMY_BEAR) return 'bear';
    if (kind === ENEMY_LION) return 'lion';
    if (kind === ENEMY_GOLIATH) return 'goliath';
    return 'spearman';
  }

  _syncEnemies(snapshot, time, dt) {
    const eCount = snapshot.enemyCount ?? snapshot.enemies.length;
    while (this.enemySprites.length < eCount) {
      const mat = this.kingdom
        ? new THREE.MeshLambertMaterial({
            emissive: new THREE.Color('#321f27'),
            emissiveIntensity: 0.34,
            alphaTest: 0.5,
            side: THREE.DoubleSide,
          })
        : new THREE.MeshBasicMaterial({
            map: this.atlas.enemies.lancer[0],
            transparent: true,
            alphaTest: 0.15,
            side: THREE.DoubleSide,
          });
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.translate(0, 0.5, 0);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 9;
      this.scene.add(mesh);
      this.enemySprites.push({
        mesh, mat, sheetKey: null, sheet: null, walkPhase: 0, lastStepCol: -1,
        lastDeathState: DEATH_ALIVE, pulverized: false,
      });
    }

    // Reset special death aura pool each frame
    let auraCursor = 0;
    for (let i = 0; i < this.specialAuraPool.length; i += 1) {
      this.specialAuraPool[i].mesh.visible = false;
    }

    let goliathSlotInfo = null;

    for (let i = 0; i < this.enemySprites.length; i += 1) {
      const slot = this.enemySprites[i];
      const e = i < eCount ? snapshot.enemies[i] : null;
      if (!e || !e.active) {
        slot.mesh.visible = false;
        slot.lastDeathState = DEATH_ALIVE;
        slot.pulverized = false;
        continue;
      }
      slot.mesh.visible = true;
      bloodToWorldInto(e.x, e.y, this._ePos);

      let sx = 1.65;
      let sy = 1.65;
      let bobY = 0;
      if (e.kind === ENEMY_SHIELD) { sx = 1.72; sy = 1.72; }
      else if (e.kind === ENEMY_ARCHER) { sx = 1.68; sy = 1.68; }
      else if (e.kind === ENEMY_BEAR) { sx = 2.48; sy = 1.98; }
      else if (e.kind === ENEMY_LION) { sx = 2.38; sy = 1.88; }
      else if (e.kind === ENEMY_GOLIATH) { sx = 3.05; sy = 3.05; }

      const deathState = e.deathState ?? e.death_state ?? DEATH_ALIVE;
      const deathTimer = e.deathTimer ?? e.death_timer ?? 0;

      // Ensure sheet texture is assigned (restored after X-ray flash or death reset)
      if (this.kingdom) {
        const key = this._enemySheetKey(e.kind);
        if (slot.sheetKey !== key) {
          slot.sheetKey = key;
          slot.sheet = this.kingdom.cloneSheet(key);
        }
        if (slot.mat.map !== slot.sheet.tex && deathState !== DEATH_DYING_SPECIAL) {
          slot.mat.map = slot.sheet.tex;
          slot.mat.needsUpdate = true;
        }
      }

      // Death transition handling (DYING_NORMAL: collapse + drop weapon; DYING_SPECIAL: X-ray + pulverize)
      if (deathState === DEATH_DYING_NORMAL) {
        if (slot.lastDeathState !== DEATH_DYING_NORMAL) {
          slot.lastDeathState = DEATH_DYING_NORMAL;
          slot.pulverized = false;
          this.spawnDust(e.x, e.y, e.facing >= 0 ? 1 : -1, e.kind === ENEMY_GOLIATH);
          if (e.kind !== ENEMY_BEAR && e.kind !== ENEMY_LION) {
            const wKey = e.kind === ENEMY_SHIELD ? 'shield' : e.kind === ENEMY_ARCHER ? 'bow' : 'spear';
            this._spawnDroppedWeapon(e.x, e.y, wKey, e.facing >= 0 ? -1 : 1);
          }
        }
        const elapsed = Math.max(0, DEATH_NORMAL_DURATION - deathTimer);
        const t = Math.min(1, elapsed / 0.44);
        const easeOut = 1 - (1 - t) * (1 - t);
        const bounce = elapsed > 0.38 && elapsed < 0.62
          ? Math.sin(((elapsed - 0.38) / 0.24) * Math.PI) * 0.14
          : 0;
        const fade = elapsed > 0.68 ? Math.max(0, 1 - (elapsed - 0.68) / 0.36) : 1;
        const needFade = fade < 0.99;
        slot.mat.transparent = true;
        slot.mat.opacity = fade;
        slot.mat.alphaTest = needFade ? 0.05 : 0.45;
        slot.mat.depthWrite = !needFade;
        slot.mat.color.copy(this._colorWhite);
        if (this.kingdom) {
          slot.mat.emissive.copy(this._colorEnemyEmissive);
          slot.mat.emissiveIntensity = 0.24;
        }
        const collapseDir = e.facing < 0 ? 1 : -1;
        slot.mesh.position.set(this._ePos.x, this._ePos.y + bounce + easeOut * 0.12, 0.50);
        slot.mesh.rotation.z = collapseDir * easeOut * 1.46;
        slot.mesh.scale.set(e.facing < 0 ? -sx : sx, sy * (1 - easeOut * 0.18), 1);
        continue;
      }

      if (deathState === DEATH_DYING_SPECIAL) {
        slot.lastDeathState = DEATH_DYING_SPECIAL;
        const elapsed = Math.max(0, DEATH_SPECIAL_DURATION - deathTimer);
        const dims = enemyDims(e.kind);

        if (elapsed < DEATH_SPECIAL_XRAY_TIME) {
          // Phase 1 (~0.30s): freeze, rapid jitter, 24 Hz X-ray skeleton flash + golden fire aura!
          const jitter = Math.sin(time * 95 + i) * 0.14;
          const showXray = Math.floor(elapsed * 24) % 2 === 0;
          if (showXray) {
            const xTex = e.kind === ENEMY_GOLIATH
              ? this.xrayTex.goliath
              : (e.kind === ENEMY_BEAR || e.kind === ENEMY_LION)
              ? this.xrayTex.quadruped
              : this.xrayTex.humanoid;
            if (slot.mat.map !== xTex) {
              slot.mat.map = xTex;
              slot.mat.needsUpdate = true;
            }
            slot.mat.color.setHex(0xffffff);
            if (this.kingdom) {
              slot.mat.emissive.setHex(0xffb84a);
              slot.mat.emissiveIntensity = 1.1;
            }
          } else {
            if (this.kingdom && slot.mat.map !== slot.sheet.tex) {
              slot.mat.map = slot.sheet.tex;
              slot.mat.needsUpdate = true;
            }
            slot.mat.color.setHex(0xffe09c);
            if (this.kingdom) {
              slot.mat.emissive.setHex(0xff7722);
              slot.mat.emissiveIntensity = 0.85;
            }
          }
          slot.mat.transparent = true;
          slot.mat.opacity = 1;
          slot.mat.alphaTest = 0.35;
          slot.mat.depthWrite = true;
          slot.mesh.rotation.z = 0;
          slot.mesh.position.set(this._ePos.x + jitter, this._ePos.y, 0.56);
          slot.mesh.scale.set(e.facing < 0 ? -sx : sx, sy, 1);

          if (auraCursor < this.specialAuraPool.length) {
            const aura = this.specialAuraPool[auraCursor];
            auraCursor += 1;
            const pulse = (e.kind === ENEMY_GOLIATH ? 1.85 : 1.05) + Math.sin(time * 38) * 0.18;
            aura.mesh.visible = true;
            aura.mesh.position.set(this._ePos.x + jitter, this._ePos.y + sy * 0.45, 0.58);
            aura.mesh.scale.set(pulse, pulse * 1.1, 1);
            aura.mat.opacity = 0.68 + Math.sin(time * 42) * 0.2;
          }
        } else {
          // Phase 2 (~0.42s): pulverize body into 42 pooled ash & ember particles + rapid fade!
          if (!slot.pulverized) {
            slot.pulverized = true;
            this._spawnPulverizationBurst(
              e.x,
              e.y,
              dims.h,
              dims.halfW * 2,
              e.kind === ENEMY_GOLIATH ? 72 : 42
            );
          }
          const fadeT = (elapsed - DEATH_SPECIAL_XRAY_TIME) / Math.max(0.01, DEATH_SPECIAL_DURATION - DEATH_SPECIAL_XRAY_TIME);
          const alpha = Math.max(0, 1 - fadeT * 2.1);
          slot.mat.transparent = true;
          slot.mat.opacity = alpha;
          slot.mat.alphaTest = 0.05;
          slot.mat.depthWrite = false;
          slot.mesh.visible = alpha > 0.02;
          slot.mesh.position.set(this._ePos.x, this._ePos.y + fadeT * 0.25, 0.54);
          slot.mesh.scale.set((e.facing < 0 ? -sx : sx) * (1 + fadeT * 0.12), sy * Math.max(0.1, 1 - fadeT * 0.35), 1);

          if (auraCursor < this.specialAuraPool.length && fadeT < 0.7) {
            const aura = this.specialAuraPool[auraCursor];
            auraCursor += 1;
            const sc = (e.kind === ENEMY_GOLIATH ? 2.1 : 1.2) * (1 + fadeT * 0.4);
            aura.mesh.visible = true;
            aura.mesh.position.set(this._ePos.x, this._ePos.y + sy * 0.5, 0.58);
            aura.mesh.scale.set(sc, sc, 1);
            aura.mat.opacity = Math.max(0, 0.55 * (1 - fadeT / 0.7));
          }
        }
        continue;
      }

      // Restore clean alive material state when slot is recycled or alive
      if (slot.lastDeathState !== DEATH_ALIVE) {
        slot.lastDeathState = DEATH_ALIVE;
        slot.pulverized = false;
        slot.mesh.rotation.z = 0;
        slot.mat.opacity = 1;
        slot.mat.alphaTest = this.kingdom ? 0.5 : 0.15;
        slot.mat.depthWrite = true;
        slot.mat.transparent = !this.kingdom;
      }

      if (this.kingdom) {
        const speed = Math.abs(e.vx);
        let col = 0;
        let row = 0;
        if (e.kind === ENEMY_GOLIATH) {
          if (e.aiState === AI_BOSS_KNEEL) { row = 1; col = 3; }
          else if (e.aiState === AI_STAGGER) { row = 1; col = 2; }
          else if (e.aiState === AI_SPEAR_DASH || e.aiState === AI_ATTACK) { row = 1; col = 0; }
          else if (
            e.aiState === AI_SHIELD_CHARGE ||
            e.aiState === AI_SHIELD_CHARGE_TELEGRAPH ||
            e.aiState === AI_ROCK_TELEGRAPH ||
            e.aiState === AI_PROVOKE
          ) { row = 1; col = 1; }
          else if (e.aiState === AI_SHIELD_RECOVERY) { row = 0; col = 0; }
          else if (
            e.aiState === AI_SPEAR_DASH_TELEGRAPH ||
            e.aiState === AI_SPEAR_TELEGRAPH ||
            e.aiState === AI_SLAM_TELEGRAPH ||
            e.aiState === AI_TELEGRAPH ||
            e.aiState === AI_CHARGE_TELEGRAPH
          ) { row = 0; col = 3; }
          else {
            row = 0;
            col = speed > 10 ? (1 + (Math.floor(time * 5 + i) % 2)) : 0;
          }
          goliathSlotInfo = e;
        } else if (e.kind === ENEMY_BEAR && slot.sheet.rows >= 2) {
          // Real quadruped walk cycle synced to horizontal velocity vx
          if (e.aiState === AI_LEAP || e.onGround === 0) {
            row = 1; col = 3;
          } else if (e.aiState === AI_TELEGRAPH || e.aiState === AI_ATTACK || e.aiState === AI_CHARGE_TELEGRAPH) {
            row = 1; col = 2;
          } else if (speed > 6) {
            slot.walkPhase += speed * dt * 0.055;
            const walkCol = Math.floor(slot.walkPhase) % 4;
            row = 0; col = walkCol;
            bobY = Math.abs(Math.sin(slot.walkPhase * Math.PI * 0.5)) * 0.065;
            if ((walkCol === 0 || walkCol === 2) && walkCol !== slot.lastStepCol) {
              slot.lastStepCol = walkCol;
              this.spawnDust(e.x, e.y, e.vx >= 0 ? 1 : -1, false);
            }
          } else {
            row = 1; col = Math.floor(time * 2.4 + i) % 2;
            slot.lastStepCol = -1;
          }
        } else if (e.kind === ENEMY_BEAR || e.kind === ENEMY_LION) {
          if (e.aiState === AI_LEAP || e.onGround === 0) { col = 3; }
          else if (e.aiState === AI_TELEGRAPH || e.aiState === AI_ATTACK || e.aiState === AI_CHARGE_TELEGRAPH) { col = 2; }
          else { col = Math.floor(time * (speed > 16 ? 7 : 3.2) + i) % 2; }
        } else {
          if (e.aiState === AI_ATTACK) { col = 3; }
          else if (e.aiState === AI_TELEGRAPH) { col = 2; }
          else if (e.aiState === AI_PATROL && speed > 10) { col = 1 + (Math.floor(time * 6 + i) % 2); }
          else { col = 0; }
        }
        setSheetFrame(slot.sheet.tex, col, row, slot.sheet.cols, slot.sheet.rows);
      } else {
        const frame = Math.floor(time * 5.5) % 2;
        let texArr = this.atlas.enemies.lancer;
        if (e.kind === ENEMY_SHIELD) texArr = this.atlas.enemies.shield;
        else if (e.kind === ENEMY_ARCHER) texArr = this.atlas.enemies.archer;
        else if (e.kind === ENEMY_BEAR) texArr = this.atlas.enemies.bear;
        else if (e.kind === ENEMY_LION) texArr = this.atlas.enemies.lion;
        else if (e.kind === ENEMY_GOLIATH) texArr = this.atlas.enemies.goliath;
        slot.mat.map = texArr[frame];
        if (e.kind === ENEMY_GOLIATH) goliathSlotInfo = e;
      }

      slot.mat.color.copy(e.hitFlash > 0 ? this._colorEnemyHit : this._colorWhite);
      if (this.kingdom) {
        slot.mat.emissive.copy(this._colorEnemyEmissive);
        slot.mat.emissiveIntensity = e.hitFlash > 0 ? 1.05 : 0.34;
      }
      slot.mesh.rotation.z = 0;
      slot.mesh.position.set(this._ePos.x, this._ePos.y + bobY, 0.52);
      slot.mesh.scale.set(e.facing < 0 ? -sx : sx, sy, 1);
    }

    // Goliath forehead glint & stun halo overlays
    if (goliathSlotInfo) {
      bloodToWorldInto(goliathSlotInfo.x, goliathSlotInfo.y - (GOLIATH_H - 18), this._ePos);
      const showGlint = snapshot.goliathForeheadOpen === 1 && snapshot.goliathIsStunned === 0;
      this.foreheadGlintMesh.visible = showGlint;
      if (showGlint) {
        const pulse = 0.85 + Math.sin(time * 14) * 0.25;
        this.foreheadGlintMesh.position.set(this._ePos.x, this._ePos.y + 0.25, 0.72);
        this.foreheadGlintMesh.scale.set(pulse, pulse, 1);
        this.foreheadGlintMat.opacity = 0.65 + Math.sin(time * 18) * 0.28;
      }

      const showStun = snapshot.goliathIsStunned === 1;
      this.stunHaloMesh.visible = showStun;
      if (showStun) {
        const kneelOffset = goliathSlotInfo.aiState === AI_BOSS_KNEEL ? -0.55 : 0.15;
        this.stunHaloMesh.position.set(this._ePos.x, this._ePos.y + 0.72 + kneelOffset, 0.72);
        this.stunHaloMesh.rotation.z = Math.sin(time * 6) * 0.08;
      }
    } else {
      this.foreheadGlintMesh.visible = false;
      this.stunHaloMesh.visible = false;
    }

    // Persistent embedded spear on ground after SPEAR_THROW
    const es = snapshot.embeddedSpear;
    if (es && es.active === 1) {
      bloodToWorldInto(es.x, es.y || GROUND_Y, this._ePos);
      this.embeddedSpearGroup.visible = true;
      this.embeddedSpearGroup.position.set(this._ePos.x, this._ePos.y, 0.48);
      this.embeddedSpearGroup.rotation.z = (es.dir >= 0 ? -1 : 1) * 0.34;
    } else {
      this.embeddedSpearGroup.visible = false;
    }
  }

  _syncWaves(snapshot) {
    while (this.waveSprites.length < 16) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.atlas.projectiles.wave,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.renderOrder = 14;
      this.scene.add(mesh);
      this.waveSprites.push({ mesh, mat });
    }

    let foundSpecial = false;
    for (let i = 0; i < this.waveSprites.length; i += 1) {
      const slot = this.waveSprites[i];
      const w = snapshot.waves[i];
      if (!w || !w.active) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      bloodToWorldInto(w.x, w.y, this._wPos);
      const isWave = w.kind === PROJ_ANOINTING_WAVE;
      const isBossWave = w.kind === PROJ_BOSS_WAVE;
      const isBossSpear = w.kind === PROJ_BOSS_SPEAR;
      const isRock = w.kind === PROJ_FALLING_ROCK;
      const isStone = w.kind === PROJ_SLING_STONE || w.kind === PROJ_ANOINTED_STONE || w.kind === PROJ_SMOOTH_STONE;

      if (isWave) {
        slot.mat.map = this.atlas.projectiles.wave;
        slot.mat.blending = THREE.AdditiveBlending;
        const sz = Math.max(1.6, w.radius * WORLD_SCALE * 2.7);
        slot.mesh.scale.set(w.vx < 0 ? -sz * 0.85 : sz * 0.85, sz * 1.25, 1);
        if (!foundSpecial) {
          this._specialX = this._wPos.x;
          this._specialY = this._wPos.y;
          foundSpecial = true;
        }
      } else if (isBossWave) {
        slot.mat.map = this.atlas.projectiles.bossWave;
        slot.mat.blending = THREE.AdditiveBlending;
        slot.mesh.scale.set(2.1, 1.4, 1);
      } else if (isStone) {
        slot.mat.map = w.kind === PROJ_SLING_STONE ? this.atlas.projectiles.stone : this.atlas.projectiles.anointed;
        slot.mat.blending = w.kind === PROJ_SLING_STONE ? THREE.NormalBlending : THREE.AdditiveBlending;
        slot.mesh.scale.set(w.kind === PROJ_SLING_STONE ? 0.56 : 0.78, w.kind === PROJ_SLING_STONE ? 0.56 : 0.78, 1);
        if (w.kind !== PROJ_SLING_STONE && !foundSpecial) {
          this._specialX = this._wPos.x;
          this._specialY = this._wPos.y;
          foundSpecial = true;
        }
      } else if (isRock) {
        slot.mat.map = this.atlas.projectiles.stone;
        slot.mat.blending = THREE.NormalBlending;
        slot.mesh.scale.set(0.95, 0.95, 1);
      } else if (isBossSpear) {
        slot.mat.map = this.atlas.projectiles.javelin;
        slot.mat.blending = THREE.NormalBlending;
        slot.mesh.scale.set(w.vx < 0 ? -2.0 : 2.0, 0.65, 1);
      } else {
        slot.mat.map = this.atlas.projectiles.javelin;
        slot.mat.blending = THREE.NormalBlending;
        slot.mesh.scale.set(w.vx < 0 ? -1.4 : 1.4, 0.55, 1);
      }
      slot.mesh.position.set(this._wPos.x, this._wPos.y, 0.24);
    }
    return foundSpecial;
  }

  _updateEmbers(time, altarLit, altarX) {
    const pos = this.emberPoints.geometry.attributes.position;
    const camX = this.smoothCamX ?? 10;
    const span = 44;
    for (let i = 0; i < this.emberMeta.length; i += 1) {
      const m = this.emberMeta[i];
      const y = ((time * m.vy + m.phase) % 4.6) + 0.25;
      let x;
      if (m.isAltar && altarLit) {
        x = altarX + Math.sin(time * 2.1 + m.phase) * 1.3;
      } else {
        const rel = (((m.baseX - camX) % span) + span) % span;
        x = camX + rel - span * 0.5 + Math.sin(time * 1.2 + m.phase) * 0.6;
      }
      pos.setXYZ(i, x, y, pos.getZ(i));
    }
    pos.needsUpdate = true;
  }

  _projectInto(wx, wy, wz, out) {
    this._projVec.set(wx, wy, wz);
    this._projVec.project(this.camera);
    out.x = (this._projVec.x * 0.5 + 0.5) * this.width;
    out.y = (-this._projVec.y * 0.5 + 0.5) * this.height;
    return out;
  }

  _drawOverlay(snapshot, dt, fps, animLabel) {
    if (!this.debugCtx || !this.debugCanvas) return;
    const ctx = this.debugCtx;

    let hasFloating = false;
    for (let i = 0; i < this._floatingTexts.length; i += 1) {
      const ft = this._floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
      } else {
        ft.by += ft.vy * dt;
        hasFloating = true;
      }
    }

    const nearIdx = snapshot.nearAltarIdx ?? -1;
    const showPrompt =
      nearIdx >= 0 &&
      nearIdx < snapshot.altars.length &&
      snapshot.player.attackState !== ATK_PRAYING &&
      snapshot.altars[nearIdx]?.active === 1 &&
      snapshot.altars[nearIdx]?.activated === 0;

    let hasEnemyHpBars = false;
    const eCount = snapshot.enemyCount ?? snapshot.enemies.length;
    for (let i = 0; i < eCount; i += 1) {
      const e = snapshot.enemies[i];
      if (!e || !e.active) continue;
      const ds = e.deathState ?? e.death_state ?? DEATH_ALIVE;
      if (ds === DEATH_ALIVE && (e.hp < e.maxHp || e.hpBarTimer > 0)) {
        hasEnemyHpBars = true;
        break;
      }
    }

    if (!this.debugEnabled && !hasFloating && !showPrompt && !hasEnemyHpBars) {
      if (this._overlayDirty) {
        ctx.clearRect(0, 0, this.width, this.height);
        this._overlayDirty = false;
      }
      return;
    }

    this._overlayDirty = true;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();

    // Compact enemy HP bars (hidden at 100% HP; #2E1E16 track / #A6382E fill + bronze rim)
    const barTopByEnemy = this._barTopByEnemy || (this._barTopByEnemy = new Float32Array(32));
    for (let i = 0; i < eCount && i < 32; i += 1) barTopByEnemy[i] = -1;
    if (hasEnemyHpBars) {
      for (let i = 0; i < eCount; i += 1) {
        const e = snapshot.enemies[i];
        if (!e || !e.active) continue;
        const ds = e.deathState ?? e.death_state ?? DEATH_ALIVE;
        if (ds !== DEATH_ALIVE) continue;
        if (e.hp >= e.maxHp && !(e.hpBarTimer > 0)) continue;
        const dims = enemyDims(e.kind);
        const bw = e.kind === ENEMY_GOLIATH ? 96 : (e.kind === ENEMY_BEAR || e.kind === ENEMY_LION) ? 66 : 52;
        const bh = e.kind === ENEMY_GOLIATH ? 9 : (e.kind === ENEMY_BEAR || e.kind === ENEMY_LION) ? 8 : 7;
        bloodToWorldInto(e.x, e.y - dims.h - (e.kind === ENEMY_GOLIATH ? 20 : 14), this._aPos);
        this._projectInto(this._aPos.x, this._aPos.y, 0.72, this._projOut);
        const bx = Math.round(this._projOut.x - bw * 0.5);
        const by = Math.round(this._projOut.y - bh);
        if (i < 32) barTopByEnemy[i] = by - 2;
        const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
        ctx.fillStyle = 'rgba(14, 8, 12, 0.88)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
        ctx.fillStyle = '#2E1E16';
        ctx.fillRect(bx, by, bw, bh);
        if (ratio > 0) {
          const fw = Math.round((bw - 2) * ratio);
          ctx.fillStyle = '#A6382E';
          ctx.fillRect(bx + 1, by + 1, fw, bh - 2);
          ctx.fillStyle = '#c44a3f';
          ctx.fillRect(bx + 1, by + 1, fw, 1);
        }
        ctx.strokeStyle = '#c89b5c';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
      }
    }

    // Discreet [F] Orar prompt above nearest unlit altar
    if (showPrompt) {
      const alt = snapshot.altars[nearIdx];
      bloodToWorldInto(alt.x, alt.y - 122, this._aPos);
      this._projectInto(this._aPos.x, this._aPos.y, 0.2, this._projOut);
      const pw = 92;
      const ph = 24;
      const px = this._projOut.x - pw * 0.5;
      const py = this._projOut.y - ph;
      ctx.fillStyle = 'rgba(20, 12, 18, 0.86)';
      ctx.strokeStyle = '#ffd877';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('[F] Orar', this._projOut.x, py + ph * 0.5 + 0.5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }

    // Floating damage / status numbers
    if (hasFloating) {
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < this._floatingTexts.length; i += 1) {
        const ft = this._floatingTexts[i];
        if (!ft.active) continue;
        bloodToWorldInto(ft.bx, ft.by, this._aPos);
        this._projectInto(this._aPos.x, this._aPos.y, 0.8, this._projOut);
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife * 1.4));
        ctx.fillStyle = '#12080d';
        ctx.fillText(ft.text, this._projOut.x + 1, this._projOut.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, this._projOut.x, this._projOut.y);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }

    // F1 Debug Telemetry & Hitboxes
    if (this.debugEnabled) {
      ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
      ctx.lineWidth = 1.5;

      // Player hitbox & foot anchor
      bloodToWorldInto(snapshot.player.x, snapshot.player.y, this._aPos);
      const pfX = this._aPos.x;
      const pfY = this._aPos.y;
      bloodToWorldInto(snapshot.player.x, snapshot.player.y - PLAYER_H, this._aPos);
      this._projectInto(pfX - PLAYER_HALF_W * WORLD_SCALE, this._aPos.y, 0, this._projOut);
      this._projectInto(pfX + PLAYER_HALF_W * WORLD_SCALE, pfY, 0, this._projOut2);
      ctx.strokeStyle = '#5ef2a5';
      ctx.strokeRect(this._projOut.x, this._projOut.y, this._projOut2.x - this._projOut.x, this._projOut2.y - this._projOut.y);
      this._projectInto(pfX, pfY, 0, this._projOut2);
      ctx.fillStyle = '#ffe58d';
      ctx.fillRect(this._projOut2.x - 4, this._projOut2.y - 1, 8, 2);
      ctx.fillRect(this._projOut2.x - 1, this._projOut2.y - 4, 2, 8);
      ctx.fillText(
        `DAVID [${animLabel}|${snapshot.player.equipped_weapon}] (${Math.round(snapshot.player.x)},${Math.round(snapshot.player.y)})`,
        this._projOut.x - 4,
        this._projOut.y - 6
      );

      // Enemy hitboxes, Goliath forehead_hitbox, AI states & look-ahead sensors
      for (let i = 0; i < snapshot.enemies.length; i += 1) {
        const e = snapshot.enemies[i];
        if (!e.active) continue;
        const d = enemyDims(e.kind);
        bloodToWorldInto(e.x, e.y, this._aPos);
        const efX = this._aPos.x;
        const efY = this._aPos.y;
        bloodToWorldInto(e.x, e.y - d.h, this._aPos);
        this._projectInto(efX - d.halfW * WORLD_SCALE, this._aPos.y, 0, this._projOut);
        this._projectInto(efX + d.halfW * WORLD_SCALE, efY, 0, this._projOut2);
        ctx.strokeStyle = e.kind === ENEMY_GOLIATH ? (snapshot.goliathIsStunned ? '#5ef2a5' : '#ff9f43') : '#ff6b6b';
        ctx.strokeRect(this._projOut.x, this._projOut.y, this._projOut2.x - this._projOut.x, this._projOut2.y - this._projOut.y);

        // Goliath dedicated forehead_hitbox
        if (e.kind === ENEMY_GOLIATH) {
          bloodToWorldInto(e.x, e.y - GOLIATH_H + GOLIATH_FOREHEAD_H, this._aPos);
          this._projectInto(efX + (GOLIATH_HALF_W * 0.65) * WORLD_SCALE, this._aPos.y, 0, this._projOut2);
          ctx.strokeStyle = snapshot.goliathForeheadOpen ? '#fff27a' : '#80644a';
          ctx.strokeRect(this._projOut.x + 4, this._projOut.y, this._projOut2.x - this._projOut.x, this._projOut2.y - this._projOut.y);
        }

        // Look-ahead ground sensor dot
        bloodToWorldInto(e.x + (e.facing >= 0 ? 1 : -1) * (d.halfW * 2 * 0.7), e.y + 4, this._aPos);
        this._projectInto(this._aPos.x, this._aPos.y, 0, this._projOut2);
        ctx.fillStyle = '#6ec8ff';
        ctx.fillRect(this._projOut2.x - 3, this._projOut2.y - 3, 6, 6);

        const barTop = i < 32 ? barTopByEnemy[i] : -1;
        const labelY = barTop >= 0 ? Math.min(this._projOut.y - 6, barTop - 7) : this._projOut.y - 6;
        ctx.fillStyle = '#ffe8a8';
        const stateName = AI_STATE_NAMES[e.aiState] || String(e.aiState);
        ctx.fillText(
          `${ENEMY_NAMES[e.kind] || '?'} · ${stateName} HP:${e.hp}`,
          this._projOut.x - 4,
          labelY
        );
      }

      // Top-left telemetry strip
      const boxX = 16;
      const boxY = 128;
      const boxW = 468;
      ctx.fillStyle = 'rgba(18, 12, 16, 0.86)';
      ctx.fillRect(boxX, boxY, boxW, 24);
      ctx.strokeStyle = '#c8974f';
      ctx.strokeRect(boxX, boxY, boxW, 24);
      ctx.fillStyle = '#ffe49c';
      ctx.fillText(
        `FPS: ${fps} | BLOOM: OFF | WEAPON: ${snapshot.player.equipped_weapon} | MOUNT: ${snapshot.player.mounted ? 'DONKEY' : 'FOOT'} | WAVES: ${snapshot.waves.length}`,
        boxX + 10,
        boxY + 16
      );
    }

    ctx.restore();
  }

  triggerShake(amount = 0.25) {
    const scaled = amount > 1 ? Math.min(0.45, amount * 0.045) : amount;
    this.screenShake = Math.max(this.screenShake, this.reducedMotion ? 0 : scaled);
  }

  resize(width, height) {
    this.width = Math.max(320, width);
    this.height = Math.max(180, height);
    this.isMobile = this.width <= 960 || this.height <= 520;
    this.isPortrait = this.height > this.width;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.water.resize(this.width, this.height);
    this.lighting.resize(this.width, this.height);
    if (this.debugCanvas) {
      this.debugCanvas.width = this.width;
      this.debugCanvas.height = this.height;
    }
  }

  _levelWidthForStage(stageId) {
    if (stageId === 2) return 14400;
    if (stageId === 3) return 9200;
    if (stageId === 4) return 2400;
    return 8800;
  }

  render(snapshot, time, dt, fps = 30) {
    this._syncLevelGeometry(snapshot);
    this.skyMat.uniforms.uTime.value = time;
    if (snapshot.stageId === 2) {
      this.skyMat.uniforms.uStageTint.value.set(1.14, 0.92, 0.78);
    } else if (snapshot.stageId === 3) {
      this.skyMat.uniforms.uStageTint.value.set(0.95, 0.78, 0.96);
    } else {
      this.skyMat.uniforms.uStageTint.value.set(1.06, 0.96, 0.90);
    }

    // Dynamic Goliath embedded spear platform (PLAT_SPEAR)
    if (this.spearPlatMesh) {
      const spIdx = snapshot.spearPlatIdx;
      const spTimer = snapshot.spearPlatTimer || 0;
      const spPlat = spIdx >= 0 && spIdx < snapshot.platforms.length ? snapshot.platforms[spIdx] : null;
      if (spPlat && spTimer > 0 && spPlat.w > 0) {
        const sw = spPlat.w * WORLD_SCALE;
        bloodToWorldInto(spPlat.x + spPlat.w * 0.5, spPlat.y, this._aPos);
        this.spearPlatMesh.visible = true;
        this.spearPlatMesh.position.set(this._aPos.x, this._aPos.y - 0.12, 0.35);
        this.spearPlatMesh.scale.set(sw, 1, 1);
      } else {
        this.spearPlatMesh.visible = false;
      }
    }

    const maxCamX = Math.max(8.2, (this._levelWidthForStage(snapshot.stageId) - 480) * WORLD_SCALE);
    const camCenterBloodX = snapshot.cameraX + 480;
    const targetCamX = Math.max(8.2, Math.min(maxCamX, camCenterBloodX * WORLD_SCALE));
    if (this.smoothCamX === undefined) this.smoothCamX = targetCamX;
    this.smoothCamX += (targetCamX - this.smoothCamX) * Math.min(1, Math.max(0.08, dt * 10));
    this.screenShake = Math.max(0, this.screenShake - dt * 1.4);
    const sx = (Math.random() - 0.5) * this.screenShake;
    const sy = (Math.random() - 0.5) * this.screenShake * 0.6;

    let camY = 2.75;
    let lookY = 1.35;
    let camZ = 13.8;
    if (this.isPortrait) {
      const aspect = this.width / Math.max(1, this.height);
      camZ = Math.min(24.5, Math.max(15.5, 13.8 / Math.max(0.54, aspect / 1.35)));
      camY = 2.4;
      lookY = 0.7;
    } else if (this.isMobile) {
      camY = 2.25;
      lookY = 0.65;
      camZ = 14.6;
    }

    this.camera.position.set(this.smoothCamX + sx, camY + sy, camZ);
    this.camera.lookAt(this.smoothCamX, lookY, 0);

    this.skyMesh.position.x = this.smoothCamX;
    this.distantGoliath.visible = snapshot.stageId === 3 || snapshot.stageId === 4;
    this.distantGoliath.position.x = this.smoothCamX + 10.5;
    for (let i = 0; i < this.farHills.length; i += 1) {
      const span = 38;
      const base = -Math.floor((this.smoothCamX * 0.28) / span) * span + this.smoothCamX * 0.28;
      this.farHills[i].position.x = this.smoothCamX + (i - 1) * span - (base % span);
    }
    for (let i = 0; i < this.midHills.length; i += 1) {
      const span = 32;
      const base = (this.smoothCamX * 0.58) % span;
      this.midHills[i].position.x = this.smoothCamX + (i - 1) * span - base;
    }
    if (this.reedInstanced) {
      const reedSpan = this.reedCount * 3.1;
      for (let i = 0; i < this.reedCount; i += 1) {
        const h = 1.65 + (i % 3) * 0.46;
        const rel = (((i * 3.1 - this.smoothCamX) % reedSpan) + reedSpan) % reedSpan;
        this._instDummy.position.set(this.smoothCamX + rel - reedSpan * 0.5, -2.55 + h * 0.35, 3.1 + (i % 2) * 0.25);
        this._instDummy.scale.set(1, h, 1);
        this._instDummy.updateMatrix();
        this.reedInstanced.setMatrixAt(i, this._instDummy.matrix);
      }
      this.reedInstanced.instanceMatrix.needsUpdate = true;
    }

    // Update Player: 100% Hi-Bit Kingdom sprites (david_foot, david_sling, david_charge_walk, david_donkey)
    // with smooth sinusoidal stride bob, subtle forward lean, whirling sling arc, staff tip glow, and fainting collapse.
    const p = snapshot.player;
    bloodToWorldInto(p.x, p.y, this._pPos);
    let animLabel = 'IDLE';
    const dir = p.facing < 0 ? -1 : 1;
    const isSling = p.weaponKind === WEAPON_SLING;
    const isPraying = p.attackState === ATK_PRAYING;
    const isCharging = p.attackState === ATK_CHARGE;
    const pDeathState = p.deathState ?? p.death_state ?? DEATH_ALIVE;
    const speed = Math.abs(p.vx);
    const isMoving = speed > 16;
    const blendAlpha = 1 - Math.exp(-12 * Math.max(0.001, dt));
    const strideRate = isMoving ? speed * dt * (p.mounted ? 0.048 : 0.045) : dt * 1.2;
    this._playerStridePhase += strideRate;
    const runTarget = (p.onGround && isMoving && !isCharging && !isPraying && pDeathState === DEATH_ALIVE)
      ? Math.min(1, speed / Math.max(1, MOVE_SPEED * 0.72))
      : 0;
    const chargeTarget = (isCharging && pDeathState === DEATH_ALIVE) ? 1 : 0;
    this._playerRunBlend += (runTarget - this._playerRunBlend) * blendAlpha;
    this._playerChargeBlend += (chargeTarget - this._playerChargeBlend) * blendAlpha;
    const chargeRatio = p.chargeRatio ?? p.charge_ratio ?? Math.min(1, p.chargeTime / CHARGE_READY_SEC);

    // Trigger dropped weapon & dust when David begins fainting collapse
    if (pDeathState !== DEATH_ALIVE && this._lastPlayerDeathState === DEATH_ALIVE) {
      this._lastPlayerDeathState = pDeathState;
      this.spawnDust(p.x, p.y, dir, false);
      if (p.weaponKind !== WEAPON_SLING) {
        this._spawnDroppedWeapon(p.x, p.y, p.weaponKind === WEAPON_SWORD ? 'spear' : 'staff', -dir);
      }
    } else if (pDeathState === DEATH_ALIVE) {
      this._lastPlayerDeathState = DEATH_ALIVE;
    }

    this.playerMesh.visible = true;
    let vibX = 0;
    let bobY = 0;
    let leanZ = 0;
    let strideScaleX = 1;
    let strideScaleY = 1;

    if (this.kingdom) {
      const useChargeWalk = isCharging && !p.mounted && !isPraying && pDeathState === DEATH_ALIVE && Boolean(this.davidChargeWalkSheet);
      const sheet = useChargeWalk
        ? this.davidChargeWalkSheet
        : isPraying
        ? this.davidSlingSheet
        : p.mounted
        ? this.davidDonkeySheet
        : isSling
        ? this.davidSlingSheet
        : this.davidFootSheet;
      if (this.playerMat.map !== sheet.tex) {
        this.playerMat.map = sheet.tex;
        this.playerMat.needsUpdate = true;
      }

      const sc = p.mounted ? 1.44 : 1.04;
      let col = 0;
      let row = 0;

      if (pDeathState !== DEATH_ALIVE) {
        row = 1;
        col = 3;
        animLabel = 'DEATH';
        const dTimer = p.deathTimer ?? p.death_timer ?? 0;
        const elapsed = Math.max(0, PLAYER_DEATH_DURATION - dTimer);
        const t = Math.min(1, elapsed / 0.44);
        const easeOut = 1 - (1 - t) * (1 - t);
        const bounce = elapsed > 0.38 && elapsed < 0.62
          ? Math.sin(((elapsed - 0.38) / 0.24) * Math.PI) * 0.14
          : 0;
        const fade = elapsed > 0.68 ? Math.max(0, 1 - (elapsed - 0.68) / 0.36) : 1;
        const needFade = fade < 0.99;
        this.playerMat.transparent = true;
        this.playerMat.opacity = fade;
        this.playerMat.alphaTest = needFade ? 0.05 : 0.45;
        this.playerMat.depthWrite = !needFade;
        this.playerMat.color.copy(this._colorWhite);
        this.playerMat.emissive.copy(this._colorEmissiveBase);
        this.playerMat.emissiveIntensity = 0.24;
        setSheetFrame(sheet.tex, col, row, sheet.cols, sheet.rows);
        this.playerMesh.position.set(this._pPos.x, this._pPos.y + bounce + easeOut * 0.12, 0.62);
        this.playerMesh.rotation.z = -dir * easeOut * 1.44;
        this.playerMesh.scale.set(dir * sc * p.squashX, sc * p.squashY * (1 - easeOut * 0.16), 1);
      } else {
        this.playerMat.transparent = false;
        this.playerMat.opacity = 1;
        this.playerMat.alphaTest = 0.5;
        this.playerMat.depthWrite = true;

        if (isPraying) {
          row = 1; col = 3; animLabel = 'PRAYING';
        } else if (p.hitFlash > 0.08 && !p.mounted && !isSling) {
          row = 1; col = 3; animLabel = 'HURT';
        } else if (p.attackState === ATK_SPECIAL_RELEASE) {
          row = 1; col = p.mounted ? 3 : isSling ? 1 : 2; animLabel = 'SPECIAL';
        } else if (p.attackState === ATK_SLASH) {
          row = 1; col = p.mounted ? 2 : 1; animLabel = 'ATTACK';
        } else if (useChargeWalk) {
          if (isSling) {
            row = 0;
            col = isMoving ? (Math.floor(this._playerStridePhase) % 4) : (Math.floor(time * 9) % 4);
          } else {
            row = 1;
            col = isMoving ? (Math.floor(this._playerStridePhase) % 4) : Math.min(3, Math.floor(chargeRatio * 3.5));
            vibX = Math.sin(time * 42) * 0.024 * chargeRatio;
          }
          bobY = isMoving ? Math.abs(Math.sin(this._playerStridePhase * Math.PI * 0.5)) * 0.045 : 0;
          leanZ = isMoving ? -dir * 0.04 * this._playerChargeBlend : 0;
          animLabel = isMoving ? 'CHARGE_WALK' : 'CHARGE';
        } else if (isCharging) {
          row = 1; col = p.mounted ? 3 : 2; animLabel = isMoving ? 'CHARGE_WALK' : 'CHARGE';
        } else if (!p.onGround) {
          row = 1; col = p.mounted ? 1 : 0; animLabel = 'JUMP';
        } else if (isMoving) {
          if (p.mounted) {
            const g = Math.floor(time * 9) % 4;
            if (g === 3) { row = 1; col = 0; } else { row = 0; col = 1 + g; }
            bobY = Math.abs(Math.sin(this._playerStridePhase * Math.PI * 0.5)) * 0.06 * this._playerRunBlend;
            animLabel = 'GALLOP';
          } else {
            const pingPong = [1, 2, 3, 2];
            row = 0;
            col = pingPong[Math.floor(this._playerStridePhase) % 4];
            bobY = Math.abs(Math.sin(this._playerStridePhase * Math.PI * 0.5)) * 0.075 * this._playerRunBlend;
            leanZ = -dir * 0.065 * this._playerRunBlend;
            strideScaleX = 1 + Math.sin(this._playerStridePhase * Math.PI) * 0.025 * this._playerRunBlend;
            strideScaleY = 1 - Math.sin(this._playerStridePhase * Math.PI) * 0.02 * this._playerRunBlend;
            animLabel = 'RUN';
          }
        }
        setSheetFrame(sheet.tex, col, row, sheet.cols, sheet.rows);
        const chargeReady = isCharging && p.chargeTime >= CHARGE_READY_SEC;
        this.playerMat.color.copy(p.hitFlash > 0 ? this._colorHit : this._colorWhite);
        this.playerMat.emissive.copy(
          isPraying ? this._colorPray : chargeReady ? this._colorCharge : isCharging ? this._colorCharge : this._colorEmissiveBase
        );
        this.playerMat.emissiveIntensity = isPraying ? 0.24 : chargeReady ? 0.16 : isCharging ? 0.10 : p.hitFlash > 0 ? 0.45 : 0.34;
        this.playerMesh.rotation.z = leanZ;
        this.playerMesh.position.set(this._pPos.x + vibX, this._pPos.y + bobY, 0.62);
        this.playerMesh.scale.set(dir * sc * p.squashX * strideScaleX, sc * p.squashY * strideScaleY, 1);
      }
    } else {
      const set = p.mounted ? this.atlas.davidDonkey : this.atlas.david;
      let tex = set.idle[Math.floor(time * 2.4) % set.idle.length];
      if (isPraying) { tex = set.idle[0]; animLabel = 'PRAYING'; }
      else if (p.attackState === ATK_SPECIAL_RELEASE) { tex = set.special[0]; animLabel = 'SPECIAL'; }
      else if (p.attackState === ATK_SLASH) { tex = set.attack[0]; animLabel = 'ATTACK'; }
      else if (isCharging) { tex = set.special[0]; animLabel = isMoving ? 'CHARGE_WALK' : 'CHARGE'; }
      else if (!p.onGround) { tex = set.jump[0]; animLabel = 'JUMP'; }
      else if (isMoving) { tex = set.run[Math.floor(time * (p.mounted ? 9 : 7)) % set.run.length]; animLabel = p.mounted ? 'GALLOP' : 'RUN'; }
      this.playerMat.map = tex;
      this.playerMat.color.copy(p.hitFlash > 0 ? this._colorHit : isCharging ? this._colorChargeReady : this._colorWhite);
      const baseW = p.mounted ? 2.25 : 1.5;
      const baseH = p.mounted ? 2.25 : 1.8;
      this.playerMesh.rotation.z = 0;
      this.playerMesh.position.set(this._pPos.x, this._pPos.y, 0.62);
      this.playerMesh.scale.set(dir * (baseW / 1.5) * p.squashX, (baseH / 1.8) * p.squashY, 1);
    }

    // Charge aura + additive staff tip glow + whirling sling arc
    if (isCharging && p.chargeTime > 0.04 && pDeathState === DEATH_ALIVE) {
      const pct = Math.min(1, p.chargeTime / CHARGE_READY_SEC);
      const pulse = pct >= 1 ? (1.12 + Math.sin(time * 26) * 0.16) : (0.62 + pct * 0.44);
      this.chargeAuraMesh.visible = true;
      this.chargeAuraMesh.position.set(this._pPos.x + vibX, this._pPos.y + 0.78 + bobY, 0.54);
      this.chargeAuraMesh.scale.set(pulse, pulse, 1);
      this.chargeAuraMat.opacity = 0.10 + pct * 0.18;
      this.chargeAuraMat.color.copy(pct >= 1 ? this._colorChargeReady : this._colorCharge);

      const showStaffGlow = !isSling && !p.mounted;
      this.staffTipGlowMesh.visible = showStaffGlow;
      if (showStaffGlow) {
        const gScale = (0.58 + pct * 0.56) + (pct >= 1 ? Math.sin(time * 28) * 0.12 : 0);
        this.staffTipGlowMesh.position.set(this._pPos.x - dir * 0.54 + vibX, this._pPos.y + 1.06 + bobY, 0.72);
        this.staffTipGlowMesh.scale.set(gScale, gScale, 1);
        this.staffTipGlowMat.opacity = 0.18 + pct * 0.32;
        this.staffTipGlowMat.color.copy(pct >= 1 ? this._colorChargeReady : this._colorCharge);
      }

      this.slingSpinMesh.visible = isSling;
      if (isSling) {
        const useWalkSling = Boolean(this.davidChargeWalkSheet) && !p.mounted;
        this.slingSpinMesh.position.set(
          this._pPos.x + (useWalkSling ? -dir * 0.06 : dir * 0.14),
          this._pPos.y + (p.mounted ? 1.72 : useWalkSling ? 1.34 + bobY : 1.48),
          0.72
        );
        this.slingSpinMesh.rotation.z = time * (10 + pct * 14) * dir;
        const spinScale = useWalkSling ? (0.65 + pct * 0.20) : (0.72 + pct * 0.36);
        this.slingSpinMesh.scale.set(spinScale, spinScale, 1);
        this.slingSpinMat.opacity = useWalkSling ? (0.12 + pct * 0.16) : (0.36 + pct * 0.42);
      }
    } else if (isPraying) {
      this.chargeAuraMesh.visible = true;
      const pPulse = 0.85 + Math.sin(time * 9) * 0.16;
      this.chargeAuraMesh.position.set(this._pPos.x, this._pPos.y + 0.65, 0.58);
      this.chargeAuraMesh.scale.set(pPulse, pPulse, 1);
      this.chargeAuraMat.opacity = 0.36;
      this.chargeAuraMat.color.copy(this._colorPray);
      this.staffTipGlowMesh.visible = false;
      this.slingSpinMesh.visible = false;
    } else {
      this.chargeAuraMesh.visible = false;
      this.staffTipGlowMesh.visible = false;
      this.slingSpinMesh.visible = false;
    }

    // Update separated Altar fires ONLY (stone altarBase stays 100% static)
    const fireFrame = this.fireFrames.length > 0 ? Math.floor(time * 9) % this.fireFrames.length : 0;
    let nearestLitDist = 1e9;
    let mainLitX = -999;
    let mainLitY = 0;
    let anyLit = false;
    for (let i = 0; i < this.altarSprites.length; i += 1) {
      const a = this.altarSprites[i];
      const stateAltar = snapshot.altars[a.index];
      const lit = Boolean(stateAltar && stateAltar.activated);
      a.altarFire.visible = lit;
      if (lit) {
        if (this.fireFrames.length > 0) {
          a.fireMat.map = this.fireFrames[fireFrame];
        } else {
          a.fireMat.map = this.atlas.env.altarLit[fireFrame % this.atlas.env.altarLit.length];
        }
        const fPulse = 0.94 + Math.sin(time * 13 + i * 1.7) * 0.08;
        a.fireMesh.scale.set(fPulse, 0.96 + Math.cos(time * 17 + i) * 0.09, 1);
        a.glowMat.opacity = 0.38 + Math.sin(time * 9 + i) * 0.09;
        const d = Math.abs(a.wp.x - this.smoothCamX);
        if (d < nearestLitDist) {
          nearestLitDist = d;
          mainLitX = a.wp.x;
          mainLitY = a.wp.y;
          anyLit = true;
        }
      }
    }

    // Pillar of Fire descending from heaven
    let pillarActive = false;
    let pillarX = -999;
    let pillarLightBoost = 0;
    const fpt = snapshot.firePillarTimer || 0;
    if (fpt > 0) {
      pillarActive = true;
      bloodToWorldInto(snapshot.firePillarX, GROUND_Y, this._aPos);
      pillarX = this._aPos.x;
      const progress = 1 - Math.max(0, Math.min(1, fpt / FIRE_PILLAR_DURATION));
      let dropY = 0;
      let alpha = 1;
      let widthScale = 1;
      if (progress < 0.22) {
        // Descending sharply from top of screen onto the altar
        const k = progress / 0.22;
        dropY = (1 - k) * 16;
        widthScale = 0.85 + k * 0.35;
        alpha = 0.95;
      } else if (progress < 0.55) {
        // Blazing impact flash & expansion
        const k = (progress - 0.22) / 0.33;
        widthScale = 1.2 + Math.sin(k * Math.PI) * 0.5;
        alpha = 0.95 - k * 0.2;
      } else {
        // Smooth upward fade into permanent altar flame
        const k = (progress - 0.55) / 0.45;
        widthScale = Math.max(0.25, 1.15 * (1 - k));
        alpha = Math.max(0, 0.75 * (1 - k));
      }
      this.firePillarGroup.visible = alpha > 0.02;
      this.firePillarGroup.position.set(pillarX, dropY, 0.40);
      this.pillarOuter.scale.set(widthScale, 1, 1);
      this.pillarCore.scale.set(widthScale * 0.9, 1, 1);
      this.pillarOuterMat.opacity = alpha * 0.75;
      this.pillarCoreMat.opacity = alpha;
      this.pillarImpact.scale.set(widthScale * 1.15, widthScale * 0.9, 1);
      this.pillarImpactMat.opacity = progress >= 0.18 ? alpha * 0.95 : alpha * 0.25;
      pillarLightBoost = 4.2 * alpha;
    } else {
      this.firePillarGroup.visible = false;
    }

    // Pickups
    for (let i = 0; i < this.pickupSprites.length; i += 1) {
      const pk = this.pickupSprites[i];
      const stateW = snapshot.waters[pk.index];
      pk.mesh.visible = Boolean(stateW && stateW.active);
      if (pk.mesh.visible) {
        pk.mesh.position.y = pk.baseY + Math.sin(time * 3.0 + pk.bobPhase) * 0.12;
      }
    }

    this._syncEnemies(snapshot, time, dt);
    const hasWave = this._syncWaves(snapshot);
    this._updateEmbers(time, anyLit || pillarActive, pillarActive ? pillarX : mainLitX);
    this.updateParticles(dt);
    this._updateAshAndDrops(dt);

    // Dynamic lights (max 2 PointLights: altarLight + specialLight)
    const specX = pillarActive ? pillarX : hasWave ? this._specialX : -999;
    const specY = pillarActive ? 1.5 : hasWave ? this._specialY : 0;
    const specInt = pillarActive ? pillarLightBoost : hasWave ? 2.6 : 0;
    this.lighting.update(time, mainLitX, mainLitY, anyLit, specX, specY, specInt);

    // Water reflection (40% RT, throttled every 2 frames unless pillar flashes)
    this.water.renderReflection(
      time,
      this.reflectionHidden,
      anyLit ? mainLitX : -999,
      anyLit ? 1.0 : 0.0,
      specX,
      pillarActive ? Math.max(1.5, pillarLightBoost * 0.5) : hasWave ? 1.0 : 0.0
    );

    // Direct WebGL render (no EffectComposer/UnrealBloomPass)
    this.lighting.render();

    // 2D overlay (compact enemy HP bars + floating damage text + [F] Orar prompt + optional F1 debug)
    this._drawOverlay(snapshot, dt, fps, animLabel);
  }

  dispose() {
    this.atlas.dispose();
    if (this.kingdom) this.kingdom.dispose();
    if (this.staffTipGlowMesh) {
      this.staffTipGlowMesh.geometry?.dispose();
      this.staffTipGlowMat?.dispose();
    }
    if (this.xrayTex) {
      Object.values(this.xrayTex).forEach((t) => t.dispose());
    }
    if (this.droppedWeaponTex) {
      Object.values(this.droppedWeaponTex).forEach((t) => t.dispose());
    }
    this.water.dispose();
    this.lighting.dispose();
    this.renderer.dispose();
  }
}
