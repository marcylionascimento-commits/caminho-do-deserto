// Layered 2.5D Three.js scene (Kingdom: Two Crowns inspired HD-2D side view).
// Z=-28 Sunset sky + god-rays + distant colossal Goliath silhouette
// Z=-18..-10 Judah/Bethlehem hills, distant tents, campfires & mist
// Z=0 Playable Blood-driven limestone trail, olive trees, tall grass, Altars, entities & projectiles
// Z=+2.8 Dark foreground reed silhouettes
// Y<0 Real-time planar GLSL water reflection

import * as THREE from 'three';
import {
  WORLD_SCALE,
  GROUND_Y,
  PLAYER_HALF_W,
  PLAYER_H,
  ATK_SLASH,
  ATK_CHARGE,
  ATK_SPECIAL_RELEASE,
  ENEMY_LANCER,
  ENEMY_SHIELD,
  ENEMY_ARCHER,
  ENEMY_GOLIATH,
  ENEMY_BEAR,
  ENEMY_LION,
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
  AI_STATE_NAMES,
  ENEMY_NAMES,
  PICKUP_WATER,
  PICKUP_ARMOR,
  PROJ_ANOINTING_WAVE,
  PROJ_BOSS_WAVE,
  PROJ_ANOINTED_STONE,
  PROJ_SMOOTH_STONE,
  PROJ_SLING_STONE,
  bloodToWorld,
  enemyDims,
} from './blood_bridge.js';
import { PixelSpriteAtlas } from './pixel_sprites.js';
import { setSheetFrame } from './kingdom_atlas.js';
import { WaterReflectionSystem } from './water_shader.js';
import { LightingAndBloom } from './lighting_and_bloom.js';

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
    vec3 zenith = vec3(0.11, 0.08, 0.19) * uStageTint;   // deep twilight indigo
    vec3 violet = vec3(0.30, 0.15, 0.27) * uStageTint;   // dusk plum
    vec3 amber  = vec3(0.84, 0.36, 0.22) * uStageTint;   // burnt amber
    vec3 gold   = vec3(1.00, 0.72, 0.32);                // warm horizon gold

    float h = clamp(vUv.y, 0.0, 1.0);
    vec3 col = mix(gold, amber, smoothstep(0.0, 0.22, h));
    col = mix(col, violet, smoothstep(0.18, 0.54, h));
    col = mix(col, zenith, smoothstep(0.48, 0.96, h));

    // Low setting sun disc & soft halo
    vec2 sunPos = vec2(0.62, 0.14);
    vec2 d = (vUv - sunPos) * vec2(1.78, 1.0);
    float dist = length(d);
    col += vec3(1.0, 0.85, 0.52) * exp(-dist * 11.0) * 0.75;
    col += vec3(1.0, 0.96, 0.82) * smoothstep(0.078, 0.068, dist) * 0.95;

    // Subtle volumetric god-rays fanning upward from the sun
    float angle = atan(d.y, d.x);
    float ray = pow(max(0.0, sin(angle * 11.0 + uTime * 0.08)), 6.0);
    col += vec3(1.0, 0.76, 0.40) * ray * smoothstep(0.55, 0.08, dist) * 0.14;

    // Soft distant sunset cloud bands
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
    // Curved colossal silhouette on the horizon ridge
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
    // Crested helmet plume
    ctx.fillRect(24, 5, 22, 6);
    ctx.fillRect(28, 2, 14, 4);
    // Colossal spear & shield edge
    ctx.fillRect(60, 0, 3, 120);
    ctx.fillRect(57, 0, 9, 10);
    ctx.fillRect(6, 36, 13, 46);
    // Tiny warm forehead glint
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

    // Soft rim highlight strip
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
  g.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 148, 48, 0.45)');
  g.addColorStop(0.75, 'rgba(255, 98, 28, 0.12)');
  g.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#231320');

    // Side-scrolling perspective camera for real 2.5D parallax depth
    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.5, 120);
    this.camera.position.set(10, 2.8, 13.8);
    this.camera.lookAt(10, 1.5, 0);

    this.atlas = new PixelSpriteAtlas();
    this.kingdom = kingdomAtlas && kingdomAtlas.loaded ? kingdomAtlas : null;
    this.lighting = new LightingAndBloom(this.renderer, this.scene, this.camera, this.width, this.height);
    this.water = new WaterReflectionSystem(this.renderer, this.scene, this.camera, this.width, this.height);

    this.foregroundReeds = [];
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

    this._buildSkyAndParallax();
    this._buildPlayer();
    this._buildEmbers();
    this._buildParticlePool();
    this._buildSpearPlatform();
    this._projVec = new THREE.Vector3();
  }

  _buildSkyAndParallax() {
    // Sunset Sky Shader Plane (Z = -28)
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

    // Colossal distant Goliath silhouette watching from the ridge (Z = -24)
    const goliathSil = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeDistantGoliathTex(), transparent: true, opacity: 0.48, fog: true })
    );
    goliathSil.scale.set(9.5, 15.8, 1);
    goliathSil.position.set(29, 6.2, -24);
    this.scene.add(goliathSil);
    this.distantGoliath = goliathSil;

    // Far Judah hills (Z = -18)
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

    // Mid Bethlehem ridge (Z = -11)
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

    // Foreground dark reed silhouettes emerging cleanly from bottom edge (hidden from reflection pass)
    const reedTex = this.kingdom?.props?.reeds || this.atlas.env.reed;
    const reedMat = new THREE.MeshBasicMaterial({
      map: reedTex,
      color: this.kingdom ? '#160f1a' : '#ffffff',
      transparent: true,
      alphaTest: 0.45,
      depthWrite: false,
    });
    for (let i = 0; i < 18; i += 1) {
      const h = 1.65 + (i % 3) * 0.46;
      const rm = new THREE.Mesh(new THREE.PlaneGeometry(2.05, h), reedMat);
      rm.position.set(i * 3.1 - 3, -2.55 + h * 0.35, 3.1 + (i % 2) * 0.25);
      rm.renderOrder = 30;
      this.scene.add(rm);
      this.foregroundReeds.push(rm);
    }
  }

  _buildPlayer() {
    if (this.kingdom) {
      this.davidFootSheet = this.kingdom.cloneSheet('david_foot');
      this.davidDonkeySheet = this.kingdom.cloneSheet('david_donkey');
      this.playerMat = new THREE.MeshStandardMaterial({
        map: this.davidFootSheet.tex,
        roughness: 0.86,
        metalness: 0.06,
        emissive: new THREE.Color('#3a222b'),
        emissiveIntensity: 0.36,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });
    } else {
      this.playerMat = new THREE.MeshBasicMaterial({
        map: this.atlas.david.idle[0],
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide,
      });
    }
    const geo = new THREE.PlaneGeometry(1.65, 1.65);
    // Anchor bottom-center cleanly at feet (0, 0)
    geo.translate(0, 0.825, 0);
    this.playerMesh = new THREE.Mesh(geo, this.playerMat);
    this.playerMesh.position.set(2.5, 0, 0.62);
    this.playerMesh.renderOrder = 10;
    this.scene.add(this.playerMesh);
  }

  _buildEmbers() {
    const count = 48;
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
        isAltar: i < 20,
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
    this._tmpColor = new THREE.Color();
  }

  _buildSpearPlatform() {
    const geo = new THREE.BoxGeometry(1, 0.24, 0.42);
    const mat = new THREE.MeshStandardMaterial({
      color: '#c9a056',
      emissive: new THREE.Color('#6b4714'),
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.72,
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
    const wp = bloodToWorld(bx, by);
    const pos = this.particlePoints.geometry.attributes.position;
    const col = this.particlePoints.geometry.attributes.color;
    pos.setXYZ(idx, wp.x, wp.y, 0.74);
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

  spawnDust(bx, by, dir = 0, mounted = false) {
    const n = mounted ? 7 : 4;
    for (let i = 0; i < n; i += 1) {
      const vx = (-dir * (0.9 + Math.random() * 1.4)) + (Math.random() - 0.5) * 1.2;
      const vy = 0.6 + Math.random() * (mounted ? 1.8 : 1.1);
      this._emitParticle(bx + (Math.random() - 0.5) * 14, by - 2, vx, vy, 0.36 + Math.random() * 0.22, '#c8ab80', -2.6);
    }
  }

  spawnSparks(bx, by, hex = '#ffe082') {
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.6 + Math.random() * 3.4;
      this._emitParticle(bx, by, Math.cos(a) * s, Math.sin(a) * s + 0.8, 0.28 + Math.random() * 0.2, hex, -5.2);
    }
  }

  spawnWaterBurst(bx, by) {
    for (let i = 0; i < 12; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 2.8;
      this._emitParticle(bx, by, Math.cos(a) * s, Math.sin(a) * s + 1.2, 0.42 + Math.random() * 0.2, '#62c5ff', -4.2);
    }
  }

  spawnArmorBurst(bx, by) {
    for (let i = 0; i < 12; i += 1) {
      const a = Math.random() * Math.PI * 2;
      this._emitParticle(bx, by, Math.cos(a) * 2.2, Math.sin(a) * 2.2 + 1.0, 0.45, '#f4cf7a', -3.0);
    }
  }

  spawnSmoothStoneBurst(bx, by) {
    for (let i = 0; i < 14; i += 1) {
      const a = Math.random() * Math.PI * 2;
      this._emitParticle(bx, by, Math.cos(a) * 2.6, Math.sin(a) * 2.6 + 1.2, 0.48, i % 2 === 0 ? '#a8e3ff' : '#fff0b3', -2.4);
    }
  }

  spawnAltarBurst(bx, by) {
    for (let i = 0; i < 20; i += 1) {
      const vx = (Math.random() - 0.5) * 2.4;
      const vy = 1.8 + Math.random() * 3.8;
      this._emitParticle(bx + (Math.random() - 0.5) * 28, by - 24, vx, vy, 0.65 + Math.random() * 0.35, i % 2 === 0 ? '#ffcf5c' : '#ff8c38', -1.2);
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
    if (this.spearPlatMesh) this.spearPlatMesh.visible = false;
  }

  _clearLevelMeshes() {
    for (const m of this.levelMeshes) {
      this.scene.remove(m);
      if (m.geometry) m.geometry.dispose();
    }
    this.levelMeshes.length = 0;
    this.altarSprites.length = 0;
    this.pickupSprites.length = 0;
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

    // Playable ground & suspended platforms (skip PLAT_SPEAR kind === 2, managed dynamically)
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
        // Front face carries the full grass-rim limestone strip cleanly; dark matte top avoids harsh specular glare
        const sideMat = new THREE.MeshStandardMaterial({
          color: isGround ? '#2b1e15' : '#3a2b1f',
          roughness: 1.0,
          metalness: 0.0,
        });
        const frontMat = new THREE.MeshStandardMaterial({
          map: mapTex,
          roughness: 0.92,
          metalness: 0.02,
          emissive: new THREE.Color('#21151a'),
          emissiveIntensity: 0.24,
          alphaTest: 0.45,
        });
        const geo = new THREE.BoxGeometry(w, h, isGround ? 1.2 : 0.72);
        const mats = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
        const mesh = new THREE.Mesh(geo, mats);
        mesh.position.set(top.x, top.y - h * 0.5 + (isGround ? 0.14 : 0.02), 0);
        this.scene.add(mesh);
        this.levelMeshes.push(mesh);
      } else {
        const mat = new THREE.MeshStandardMaterial({
          map: mapTex,
          roughness: 0.92,
          metalness: 0.04,
        });
        const geo = new THREE.BoxGeometry(w, h, isGround ? 1.2 : 0.72);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(top.x, top.y - h * 0.5, 0);
        this.scene.add(mesh);
        this.levelMeshes.push(mesh);
      }

      // Olive trees, ruins & tall grass dressing on main ground
      if (isGround) {
        for (let tx = p.x + 95; tx < p.x + p.w - 95; tx += 275) {
          const wp = bloodToWorld(tx, p.y);
          const idx = Math.floor(tx / 275);
          const tTex = this.kingdom
            ? (idx % 2 === 0 ? this.kingdom.props.olive_1 : this.kingdom.props.olive_2)
            : this.atlas.env.oliveTree;
          const tMat = new THREE.MeshStandardMaterial({
            map: tTex,
            roughness: 0.92,
            metalness: 0.04,
            emissive: new THREE.Color('#261c22'),
            emissiveIntensity: 0.28,
            alphaTest: 0.5,
          });
          const tw = idx % 2 === 0 ? 4.4 : 4.8;
          const th = 4.6;
          const tGeo = new THREE.PlaneGeometry(tw, th);
          tGeo.translate(0, th * 0.49, 0);
          const tree = new THREE.Mesh(tGeo, tMat);
          tree.position.set(wp.x, wp.y, -1.15 - (idx % 2) * 0.45);
          this.scene.add(tree);
          this.levelMeshes.push(tree);
        }
        // Ancient limestone ruin wall fragments for Judean depth
        if (this.kingdom?.props?.ruin_wall) {
          for (let rx = p.x + 360; rx < p.x + p.w - 180; rx += 590) {
            const wp = bloodToWorld(rx, p.y);
            const rMat = new THREE.MeshStandardMaterial({
              map: this.kingdom.props.ruin_wall,
              roughness: 0.9,
              metalness: 0.04,
              emissive: new THREE.Color('#2b1e20'),
              emissiveIntensity: 0.24,
              alphaTest: 0.5,
            });
            const rGeo = new THREE.PlaneGeometry(3.2, 3.2);
            rGeo.translate(0, 1.56, 0);
            const wall = new THREE.Mesh(rGeo, rMat);
            wall.position.set(wp.x, wp.y, -1.55);
            this.scene.add(wall);
            this.levelMeshes.push(wall);
          }
        }
        for (let gx = p.x + 35; gx < p.x + p.w - 35; gx += 76) {
          const gp = bloodToWorld(gx, p.y);
          const gTex = this.kingdom?.props?.tall_grass || this.atlas.env.tallGrass;
          const gMat = new THREE.MeshStandardMaterial({
            map: gTex,
            roughness: 0.92,
            emissive: new THREE.Color('#221d18'),
            emissiveIntensity: 0.25,
            alphaTest: 0.5,
            side: THREE.DoubleSide,
          });
          const gGeo = new THREE.PlaneGeometry(1.1, 0.92);
          gGeo.translate(0, 0.44, 0);
          const grass = new THREE.Mesh(gGeo, gMat);
          grass.position.set(gp.x, gp.y, 0.36);
          this.scene.add(grass);
          this.levelMeshes.push(grass);
        }
      }
    }

    // Camp tents near start & goal (Stage 2/3 arrival camp)
    const tentSpots = [
      { x: 185, phil: false },
    ];
    if (snapshot.stageId === 4) {
      tentSpots.push({ x: 1940, phil: true });
    } else if (snapshot.goalX > 600) {
      tentSpots.push({ x: snapshot.goalX, phil: false });
      tentSpots.push({ x: snapshot.goalX - 180, phil: snapshot.stageId === 3 });
    }
    for (const ts of tentSpots) {
      const wp = bloodToWorld(ts.x, GROUND_Y);
      const tTex = this.kingdom
        ? (ts.phil ? this.kingdom.props.tent_philistine : this.kingdom.props.tent_israel)
        : (ts.phil ? this.atlas.env.tentPhilistine : this.atlas.env.tentIsrael);
      const tMat = new THREE.MeshStandardMaterial({
        map: tTex,
        roughness: 0.9,
        metalness: 0.04,
        emissive: new THREE.Color('#2a1d21'),
        emissiveIntensity: 0.26,
        alphaTest: 0.5,
      });
      const tGeo = new THREE.PlaneGeometry(3.8, 3.25);
      tGeo.translate(0, 1.6, 0);
      const mesh = new THREE.Mesh(tGeo, tMat);
      mesh.position.set(wp.x, wp.y, -1.35);
      this.scene.add(mesh);
      this.levelMeshes.push(mesh);
    }

    // Hazards (brambles / jagged desert spikes)
    if (snapshot.hazards && hazardCount > 0) {
      for (let i = 0; i < hazardCount; i += 1) {
        const hz = snapshot.hazards[i];
        if (!hz || !hz.active || hz.w <= 0) continue;
        const hw = hz.w * WORLD_SCALE;
        const hh = Math.max(0.45, hz.h * WORLD_SCALE);
        const wp = bloodToWorld(hz.x + hz.w * 0.5, hz.y + hz.h);
        const spikeCount = Math.max(3, Math.round(hw / 0.28));
        const spMat = new THREE.MeshStandardMaterial({
          color: '#5c3c2a',
          emissive: new THREE.Color('#2b1512'),
          emissiveIntensity: 0.25,
          roughness: 0.78,
        });
        for (let s = 0; s < spikeCount; s += 1) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, hh, 4), spMat);
          const ox = -hw * 0.44 + (spikeCount > 1 ? (s / (spikeCount - 1)) * hw * 0.88 : 0);
          cone.position.set(wp.x + ox, wp.y + hh * 0.45, 0.25);
          this.scene.add(cone);
          this.levelMeshes.push(cone);
        }
      }
    }

    // Oasis / Brook of Elah subtle blue water shimmer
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
      glow.position.set(wp.x, wp.y + 0.08, 0.42);
      this.scene.add(glow);
      this.levelMeshes.push(glow);
    }

    // Resting Donkey / Camel waiting at the end of Stage 1
    if (snapshot.stageId === 1 && snapshot.camelX > 0 && this.kingdom?.sprites?.david_donkey) {
      const wp = bloodToWorld(snapshot.camelX, GROUND_Y);
      const ds = this.kingdom.cloneSheet('david_donkey');
      setSheetFrame(ds.tex, 0, 0, ds.cols, ds.rows);
      const dMat = new THREE.MeshStandardMaterial({
        map: ds.tex,
        roughness: 0.88,
        emissive: new THREE.Color('#5a4224'),
        emissiveIntensity: 0.42,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });
      const dGeo = new THREE.PlaneGeometry(2.2, 2.2);
      dGeo.translate(0, 1.1, 0);
      const dm = new THREE.Mesh(dGeo, dMat);
      dm.position.set(wp.x, wp.y, 0.45);
      dm.scale.x = -1;
      this.scene.add(dm);
      this.levelMeshes.push(dm);
    }

    // Stone Altars (emissive boost + additive flame halo when lit for selective Bloom)
    for (let i = 0; i < altarCount; i += 1) {
      const a = snapshot.altars[i];
      if (!a || !a.active) continue;
      const wp = bloodToWorld(a.x, a.y);
      const unlitTex = this.kingdom?.props?.altar_unlit || this.atlas.env.altarUnlit;
      const litTex0 = this.kingdom?.props?.altar_lit_0 || this.atlas.env.altarLit[0];
      const mat = this.kingdom
        ? new THREE.MeshStandardMaterial({
            map: a.activated ? litTex0 : unlitTex,
            emissive: new THREE.Color(a.activated ? '#ffae45' : '#261a1e'),
            emissiveMap: a.activated ? litTex0 : null,
            emissiveIntensity: a.activated ? 0.48 : 0.2,
            roughness: 0.88,
            alphaTest: 0.5,
          })
        : new THREE.MeshBasicMaterial({
            map: a.activated ? litTex0 : unlitTex,
            transparent: true,
            alphaTest: 0.15,
          });
      const geo = new THREE.PlaneGeometry(2.55, 2.98);
      geo.translate(0, 1.46, 0);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(wp.x, wp.y, -0.35);
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.levelMeshes.push(mesh);

      // Soft radial glowing fire aura (zero rectangular edges)
      if (!this.radialGlowTex) this.radialGlowTex = makeRadialGlowTex();
      const glowMat = new THREE.MeshBasicMaterial({
        map: this.radialGlowTex,
        transparent: true,
        opacity: a.activated ? 0.34 : 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), glowMat);
      glowMesh.position.set(wp.x, wp.y + 1.98, -0.25);
      glowMesh.renderOrder = 6;
      this.scene.add(glowMesh);
      this.levelMeshes.push(glowMesh);

      this.altarSprites.push({ mesh, mat, glowMesh, glowMat, wp, index: i });
    }

    // Pickups (Water amphora, Smooth brook stone, Bronze shield armor)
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

  _syncEnemies(snapshot, time) {
    const eCount = snapshot.enemyCount ?? snapshot.enemies.length;
    while (this.enemySprites.length < eCount) {
      const mat = this.kingdom
        ? new THREE.MeshStandardMaterial({
            roughness: 0.86,
            metalness: 0.14,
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
      this.enemySprites.push({ mesh, mat, sheetKey: null, sheet: null });
    }

    for (let i = 0; i < this.enemySprites.length; i += 1) {
      const slot = this.enemySprites[i];
      const e = i < eCount ? snapshot.enemies[i] : null;
      if (!e || !e.active) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      const wp = bloodToWorld(e.x, e.y);

      let sx = 1.65;
      let sy = 1.65;
      if (e.kind === ENEMY_SHIELD) { sx = 1.72; sy = 1.72; }
      else if (e.kind === ENEMY_ARCHER) { sx = 1.68; sy = 1.68; }
      else if (e.kind === ENEMY_BEAR) { sx = 2.45; sy = 1.96; }
      else if (e.kind === ENEMY_LION) { sx = 2.38; sy = 1.88; }
      else if (e.kind === ENEMY_GOLIATH) { sx = 3.05; sy = 3.05; }

      if (this.kingdom) {
        const key = this._enemySheetKey(e.kind);
        if (slot.sheetKey !== key) {
          slot.sheetKey = key;
          slot.sheet = this.kingdom.cloneSheet(key);
          slot.mat.map = slot.sheet.tex;
          slot.mat.needsUpdate = true;
        }
        const speed = Math.abs(e.vx);
        const walkCol = speed > 12 ? (1 + (Math.floor(time * 7 + i) % 2)) : 0;
        let col = walkCol;
        let row = 0;
        if (e.kind === ENEMY_GOLIATH) {
          if (e.aiState === AI_BOSS_KNEEL) { row = 1; col = 3; }
          else if (e.aiState === AI_STAGGER) { row = 1; col = 2; }
          else if (e.aiState === AI_SPEAR_TELEGRAPH || e.aiState === AI_ROCK_TELEGRAPH) { row = 1; col = 1; }
          else if (e.aiState === AI_ATTACK) { row = 1; col = 0; }
          else if (e.aiState === AI_SLAM_TELEGRAPH || e.aiState === AI_TELEGRAPH || e.aiState === AI_CHARGE_TELEGRAPH) { row = 0; col = 3; }
          else { row = 0; col = walkCol; }
        } else if (e.kind === ENEMY_BEAR || e.kind === ENEMY_LION) {
          if (e.aiState === AI_LEAP || e.onGround === 0) { col = 3; }
          else if (e.aiState === AI_TELEGRAPH || e.aiState === AI_ATTACK || e.aiState === AI_CHARGE_TELEGRAPH) { col = 2; }
          else { col = Math.floor(time * (speed > 20 ? 8 : 3.5) + i) % 2; }
        } else {
          if (e.aiState === AI_ATTACK) { col = 3; }
          else if (e.aiState === AI_TELEGRAPH) { col = 2; }
          else if (e.aiState === AI_PATROL && speed > 12) { col = 1 + (Math.floor(time * 7 + i) % 2); }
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
      }

      slot.mat.color.set(e.hitFlash > 0 ? '#ffe5be' : '#ffffff');
      if (this.kingdom) {
        slot.mat.emissiveIntensity = e.hitFlash > 0 ? 1.05 : 0.34;
      }
      slot.mesh.position.set(wp.x, wp.y, 0.52);
      slot.mesh.scale.set(e.facing < 0 ? -sx : sx, sy, 1);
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

    let firstSpecialPos = null;
    for (let i = 0; i < this.waveSprites.length; i += 1) {
      const slot = this.waveSprites[i];
      const w = snapshot.waves[i];
      if (!w || !w.active) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      const wp = bloodToWorld(w.x, w.y);
      const isWave = w.kind === PROJ_ANOINTING_WAVE;
      const isBossWave = w.kind === PROJ_BOSS_WAVE;
      const isStone = w.kind === PROJ_SLING_STONE || w.kind === PROJ_ANOINTED_STONE || w.kind === PROJ_SMOOTH_STONE;

      if (isWave) {
        slot.mat.map = this.atlas.projectiles.wave;
        slot.mat.blending = THREE.AdditiveBlending;
        const sz = Math.max(1.6, w.radius * WORLD_SCALE * 2.7);
        slot.mesh.scale.set(w.vx < 0 ? -sz * 0.85 : sz * 0.85, sz * 1.25, 1);
        if (!firstSpecialPos) firstSpecialPos = wp;
      } else if (isBossWave) {
        slot.mat.map = this.atlas.projectiles.bossWave;
        slot.mat.blending = THREE.AdditiveBlending;
        slot.mesh.scale.set(2.1, 1.4, 1);
      } else if (isStone) {
        slot.mat.map = w.kind === PROJ_SLING_STONE ? this.atlas.projectiles.stone : this.atlas.projectiles.anointed;
        slot.mat.blending = w.kind === PROJ_SLING_STONE ? THREE.NormalBlending : THREE.AdditiveBlending;
        slot.mesh.scale.set(0.65, 0.65, 1);
        if (w.kind !== PROJ_SLING_STONE && !firstSpecialPos) firstSpecialPos = wp;
      } else {
        slot.mat.map = this.atlas.projectiles.javelin;
        slot.mat.blending = THREE.NormalBlending;
        slot.mesh.scale.set(w.vx < 0 ? -1.4 : 1.4, 0.55, 1);
      }
      slot.mesh.position.set(wp.x, wp.y, 0.18);
    }
    return firstSpecialPos;
  }

  _updateEmbers(time, litAltarPos) {
    const pos = this.emberPoints.geometry.attributes.position;
    const camX = this.smoothCamX ?? 10;
    const span = 44;
    for (let i = 0; i < this.emberMeta.length; i += 1) {
      const m = this.emberMeta[i];
      const y = ((time * m.vy + m.phase) % 4.6) + 0.25;
      let x;
      if (m.isAltar && litAltarPos) {
        x = litAltarPos.x + Math.sin(time * 2.1 + m.phase) * 1.3;
      } else {
        const rel = (((m.baseX - camX) % span) + span) % span;
        x = camX + rel - span * 0.5 + Math.sin(time * 1.2 + m.phase) * 0.6;
      }
      pos.setXYZ(i, x, y, pos.getZ(i));
    }
    pos.needsUpdate = true;
  }

  _projectToScreen(wx, wy, wz = 0) {
    this._projVec.set(wx, wy, wz);
    this._projVec.project(this.camera);
    return {
      x: (this._projVec.x * 0.5 + 0.5) * this.width,
      y: (-this._projVec.y * 0.5 + 0.5) * this.height,
    };
  }

  _drawDebug(snapshot, fps, animLabel) {
    if (!this.debugCtx || !this.debugCanvas) return;
    const ctx = this.debugCtx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!this.debugEnabled) return;

    ctx.save();
    ctx.font = '11px ui-monospace, SFMono-Regular, monospace';
    ctx.lineWidth = 1.5;

    // Player hitbox & foot anchor
    const pFoot = bloodToWorld(snapshot.player.x, snapshot.player.y);
    const pTop = bloodToWorld(snapshot.player.x, snapshot.player.y - PLAYER_H);
    const pL = this._projectToScreen(pFoot.x - PLAYER_HALF_W * WORLD_SCALE, pTop.y);
    const pR = this._projectToScreen(pFoot.x + PLAYER_HALF_W * WORLD_SCALE, pFoot.y);
    ctx.strokeStyle = '#5ef2a5';
    ctx.strokeRect(pL.x, pL.y, pR.x - pL.x, pR.y - pL.y);
    const pf = this._projectToScreen(pFoot.x, pFoot.y);
    ctx.fillStyle = '#ffe58d';
    ctx.fillRect(pf.x - 4, pf.y - 1, 8, 2);
    ctx.fillRect(pf.x - 1, pf.y - 4, 2, 8);
    ctx.fillText(`DAVID [${animLabel}] (${Math.round(snapshot.player.x)},${Math.round(snapshot.player.y)})`, pL.x - 4, pL.y - 6);

    // Enemy hitboxes, AI states & look-ahead ground sensors
    for (const e of snapshot.enemies) {
      if (!e.active) continue;
      const d = enemyDims(e.kind);
      const ef = bloodToWorld(e.x, e.y);
      const et = bloodToWorld(e.x, e.y - d.h);
      const l = this._projectToScreen(ef.x - d.halfW * WORLD_SCALE, et.y);
      const r = this._projectToScreen(ef.x + d.halfW * WORLD_SCALE, ef.y);
      ctx.strokeStyle = e.kind === ENEMY_GOLIATH ? '#ff9f43' : '#ff6b6b';
      ctx.strokeRect(l.x, l.y, r.x - l.x, r.y - l.y);
      // Look-ahead ground sensor dot
      const lookX = bloodToWorld(e.x + (e.facing >= 0 ? 1 : -1) * (d.halfW * 2 * 0.7), e.y + 4);
      const ls = this._projectToScreen(lookX.x, lookX.y);
      ctx.fillStyle = '#6ec8ff';
      ctx.fillRect(ls.x - 3, ls.y - 3, 6, 6);
      ctx.fillStyle = '#ffe8a8';
      const stateName = AI_STATE_NAMES[e.aiState] || String(e.aiState);
      ctx.fillText(`${ENEMY_NAMES[e.kind] || '?'} · ${stateName} HP:${e.hp}`, l.x - 4, l.y - 5);
    }

    // Top-left compact telemetry strip placed cleanly below resource HUD
    const boxX = 16;
    const boxY = 128;
    const boxW = 368;
    ctx.fillStyle = 'rgba(18, 12, 16, 0.84)';
    ctx.fillRect(boxX, boxY, boxW, 24);
    ctx.strokeStyle = '#c8974f';
    ctx.strokeRect(boxX, boxY, boxW, 24);
    ctx.fillStyle = '#ffe49c';
    ctx.fillText(
      `FPS: ${fps} | BLOOM: ${this.lighting.useBloom ? 'ON' : 'OFF'} | MOUNT: ${snapshot.player.mounted ? 'DONKEY' : 'FOOT'} | WAVES: ${snapshot.waves.length}`,
      boxX + 10,
      boxY + 16
    );
    ctx.restore();
  }

  triggerShake(amount = 0.25) {
    // Support both Sandbox 3D shake (0.1..0.4) and main.js pixel shake (3..10)
    const scaled = amount > 1 ? Math.min(0.45, amount * 0.045) : amount;
    this.screenShake = Math.max(this.screenShake, this.reducedMotion ? 0 : scaled);
  }

  resize(width, height) {
    this.width = Math.max(320, width);
    this.height = Math.max(180, height);
    this.isMobile = this.width <= 960 || this.height <= 520;
    this.isPortrait = this.height > this.width;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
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

  render(snapshot, time, dt, fps = 60) {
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
        const wp = bloodToWorld(spPlat.x + spPlat.w * 0.5, spPlat.y);
        this.spearPlatMesh.visible = true;
        this.spearPlatMesh.position.set(wp.x, wp.y - 0.12, 0.35);
        this.spearPlatMesh.scale.set(sw, 1, 1);
      } else {
        this.spearPlatMesh.visible = false;
      }
    }

    // Camera follows Blood camera_x smoothly with subtle hit-shake (zero drift)
    const maxCamX = Math.max(8.2, (this._levelWidthForStage(snapshot.stageId) - 480) * WORLD_SCALE);
    const camCenterBloodX = snapshot.cameraX + 480;
    const targetCamX = Math.max(8.2, Math.min(maxCamX, camCenterBloodX * WORLD_SCALE));
    if (this.smoothCamX === undefined) this.smoothCamX = targetCamX;
    this.smoothCamX += (targetCamX - this.smoothCamX) * Math.min(1, Math.max(0.08, dt * 10));
    this.screenShake = Math.max(0, this.screenShake - dt * 1.4);
    const sx = (Math.random() - 0.5) * this.screenShake;
    const sy = (Math.random() - 0.5) * this.screenShake * 0.6;

    // Mobile framing raises the ground band so translucent buttons rest cleanly over the river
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

    // Keep sky, parallax hills & foreground reeds tracking across full 14,400px stages
    this.skyMesh.position.x = this.smoothCamX;
    this.distantGoliath.visible = snapshot.stageId === 3 || snapshot.stageId === 4;
    this.distantGoliath.position.x = this.smoothCamX + 10.5;
    this.farHills.forEach((h, i) => {
      const span = 38;
      const base = -Math.floor((this.smoothCamX * 0.28) / span) * span + this.smoothCamX * 0.28;
      h.position.x = this.smoothCamX + (i - 1) * span - (base % span);
    });
    this.midHills.forEach((h, i) => {
      const span = 32;
      const base = (this.smoothCamX * 0.58) % span;
      h.position.x = this.smoothCamX + (i - 1) * span - base;
    });
    const reedSpan = this.foregroundReeds.length * 3.1;
    this.foregroundReeds.forEach((rm, i) => {
      const rel = (((i * 3.1 - this.smoothCamX) % reedSpan) + reedSpan) % reedSpan;
      rm.position.x = this.smoothCamX + rel - reedSpan * 0.5;
    });

    // Update Player sprite & animation
    const p = snapshot.player;
    const pPos = bloodToWorld(p.x, p.y);
    let animLabel = 'IDLE';
    const dir = p.facing < 0 ? -1 : 1;

    if (this.kingdom) {
      const sheet = p.mounted ? this.davidDonkeySheet : this.davidFootSheet;
      if (this.playerMat.map !== sheet.tex) {
        this.playerMat.map = sheet.tex;
        this.playerMat.needsUpdate = true;
      }
      let col = 0;
      let row = 0;
      if (p.hitFlash > 0.08 && !p.mounted) {
        row = 1; col = 3; animLabel = 'HURT';
      } else if (p.attackState === ATK_SPECIAL_RELEASE) {
        row = 1; col = p.mounted ? 3 : 2; animLabel = 'SPECIAL';
      } else if (p.attackState === ATK_SLASH) {
        row = 1; col = p.mounted ? 2 : 1; animLabel = 'ATTACK';
      } else if (p.attackState === ATK_CHARGE) {
        row = 1; col = p.mounted ? 3 : 2; animLabel = 'CHARGE';
      } else if (!p.onGround) {
        row = 1; col = p.mounted ? 1 : 0; animLabel = 'JUMP';
      } else if (Math.abs(p.vx) > 22) {
        if (p.mounted) {
          const g = Math.floor(time * 10) % 4;
          if (g === 3) { row = 1; col = 0; } else { row = 0; col = 1 + g; }
          animLabel = 'GALLOP';
        } else {
          row = 0; col = 1 + (Math.floor(time * 9) % 3);
          animLabel = 'RUN';
        }
      }
      setSheetFrame(sheet.tex, col, row, sheet.cols, sheet.rows);
      this.playerMat.color.set(p.hitFlash > 0 ? '#ffd8b0' : '#ffffff');
      this.playerMat.emissive.set(p.attackState === ATK_CHARGE ? '#c89232' : '#3a222b');
      this.playerMat.emissiveIntensity = p.attackState === ATK_CHARGE ? 0.85 : p.hitFlash > 0 ? 0.95 : 0.36;
      const sc = p.mounted ? 1.44 : 1.04;
      this.playerMesh.position.set(pPos.x, pPos.y, 0.62);
      this.playerMesh.scale.set(dir * sc * p.squashX, sc * p.squashY, 1);
    } else {
      const set = p.mounted ? this.atlas.davidDonkey : this.atlas.david;
      let tex = set.idle[Math.floor(time * 2.4) % set.idle.length];
      if (p.attackState === ATK_SPECIAL_RELEASE) { tex = set.special[0]; animLabel = 'SPECIAL'; }
      else if (p.attackState === ATK_SLASH) { tex = set.attack[0]; animLabel = 'ATTACK'; }
      else if (p.attackState === ATK_CHARGE) { tex = set.special[0]; animLabel = 'CHARGE'; }
      else if (!p.onGround) { tex = set.jump[0]; animLabel = 'JUMP'; }
      else if (Math.abs(p.vx) > 22) { tex = set.run[Math.floor(time * (p.mounted ? 10 : 8)) % set.run.length]; animLabel = p.mounted ? 'GALLOP' : 'RUN'; }
      this.playerMat.map = tex;
      this.playerMat.color.set(p.hitFlash > 0 ? '#ffd2a0' : p.attackState === ATK_CHARGE ? '#ffe89c' : '#ffffff');
      const baseW = p.mounted ? 2.25 : 1.5;
      const baseH = p.mounted ? 2.25 : 1.8;
      this.playerMesh.position.set(pPos.x, pPos.y, 0.62);
      this.playerMesh.scale.set(dir * (baseW / 1.5) * p.squashX, (baseH / 1.8) * p.squashY, 1);
    }

    // Update Altars & gather lit positions for PointLights + water reflection shimmer
    const altarFrame = Math.floor(time * 6) % 2;
    const altarLightsInfo = [];
    let mainLitAltar = null;
    for (const a of this.altarSprites) {
      const stateAltar = snapshot.altars[a.index];
      const lit = Boolean(stateAltar && stateAltar.activated);
      if (this.kingdom) {
        const litTex = altarFrame === 0 ? this.kingdom.props.altar_lit_0 : this.kingdom.props.altar_lit_1;
        a.mat.map = lit ? litTex : this.kingdom.props.altar_unlit;
        a.mat.emissiveMap = lit ? litTex : null;
        a.mat.emissive.set(lit ? '#ffac42' : '#261a1e');
        a.mat.emissiveIntensity = lit ? (0.48 + Math.sin(time * 11 + a.index) * 0.1) : 0.2;
        if (a.glowMat) a.glowMat.opacity = lit ? (0.34 + Math.sin(time * 9 + a.index) * 0.08) : 0.0;
      } else {
        a.mat.map = lit ? this.atlas.env.altarLit[altarFrame] : this.atlas.env.altarUnlit;
      }
      altarLightsInfo.push({ x: a.wp.x, y: a.wp.y, lit });
      if (lit && !mainLitAltar) mainLitAltar = a.wp;
    }

    // Update Pickups
    for (const pk of this.pickupSprites) {
      const stateW = snapshot.waters[pk.index];
      pk.mesh.visible = Boolean(stateW && stateW.active);
      if (pk.mesh.visible) {
        pk.mesh.position.y = pk.baseY + Math.sin(time * 3.0 + pk.bobPhase) * 0.12;
      }
    }

    this._syncEnemies(snapshot, time);
    const activeWavePos = this._syncWaves(snapshot);
    this._updateEmbers(time, mainLitAltar);
    this.updateParticles(dt);

    // Dynamic lights
    this.lighting.update(time, altarLightsInfo, activeWavePos, pPos);

    // Pass 1: real-time reflection capture (hiding water + foreground reeds)
    this.water.renderReflection(
      time,
      this.foregroundReeds,
      mainLitAltar ? mainLitAltar.x : -999,
      mainLitAltar ? 1.0 : 0.0,
      activeWavePos ? activeWavePos.x : -999,
      activeWavePos ? 1.0 : 0.0
    );

    // Pass 2: main scene + selective UnrealBloomPass
    this.lighting.render();

    // Pass 3: crisp 2D F1 Debug Overlay
    this._drawDebug(snapshot, fps, animLabel);
  }

  dispose() {
    this.atlas.dispose();
    if (this.kingdom) this.kingdom.dispose();
    this.water.dispose();
    this.lighting.dispose();
    this.renderer.dispose();
  }
}
