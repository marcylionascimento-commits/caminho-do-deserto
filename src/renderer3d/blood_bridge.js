// Pure ES module bridging Blood WebAssembly (4916-byte GameState ABI) <-> Three.js 2.5D.
// Zero DOM/Three.js dependencies so Node unit tests can import and validate directly.

export const EXPECTED_STATE_SIZE = 4916;
export const GROUND_Y = 440;
export const WORLD_SCALE = 1 / 48; // 48 Blood px = 1 Three.js world unit

export const MOVE_SPEED = 209.6;
export const CHARGE_WALK_SCALE = 0.58;
export const SLING_FLAT_RANGE = 280;
export const SLING_CHARGED_FLAT_RANGE = 450;

export const DEATH_ALIVE = 0;
export const DEATH_DYING_NORMAL = 1;
export const DEATH_DYING_SPECIAL = 2;
export const DEATH_NORMAL_DURATION = 1.05;
export const DEATH_SPECIAL_XRAY_TIME = 0.35;
export const DEATH_SPECIAL_DURATION = 0.78;
export const PLAYER_DEATH_DURATION = 1.05;
export const ENEMY_HP_BAR_DURATION = 5.0;

export const STAGE_BETHLEHEM = 1;
export const STAGE_CAMEL = 2;
export const STAGE_VALLEY = 3;
export const STAGE_SANDBOX = 4;

export const PHASE_READY = 0;
export const PHASE_PLAYING = 1;
export const PHASE_VICTORY = 2;

export const INPUT_LEFT = 1;
export const INPUT_RIGHT = 2;
export const INPUT_JUMP_HELD = 4;
export const INPUT_JUMP_PRESSED = 8;
export const INPUT_ATTACK_HELD = 16;
export const INPUT_ATTACK_PRESSED = 32;
export const INPUT_ATTACK_RELEASED = 64;
export const INPUT_SWITCH_WEAPON = 128;
export const INPUT_INTERACT = 256;
export const INPUT_SPECIAL = 512;
export const INPUT_PRAY = 1024;

export const EVENT_JUMP = 1;
export const EVENT_LAND = 2;
export const EVENT_STEP = 4;
export const EVENT_SLASH = 8;
export const EVENT_CHARGE_READY = 16;
export const EVENT_SPECIAL = 32;
export const EVENT_HIT_ENEMY = 64;
export const EVENT_ENEMY_KO = 128;
export const EVENT_BLOCKED = 256;
export const EVENT_PLAYER_HIT = 512;
export const EVENT_ARMOR_BREAK = 1024;
export const EVENT_WATER = 2048;
export const EVENT_ALTAR = 4096;
export const EVENT_RESPAWN = 8192;
export const EVENT_VICTORY = 16384;
export const EVENT_SLING = 32768;
export const EVENT_ANOINTED_STONE = 65536;
export const EVENT_WEAPON_SWITCH = 131072;
export const EVENT_BOSS_STUN = 262144;
export const EVENT_BOSS_SLAM = 524288;
export const EVENT_MOUNT_CAMEL = 1048576;
export const EVENT_OASIS_DRINK = 2097152;
export const EVENT_CAMEL_STEP = 4194304;
export const EVENT_ARMOR_PICKUP = 8388608;
export const EVENT_SMOOTH_STONE = 16777216;
export const EVENT_BOSS_PHASE = 33554432;
export const EVENT_SPEAR_EMBED = 67108864;
export const EVENT_BOSS_KNEEL = 134217728;
export const EVENT_SWORD_UNLOCK = 268435456;
export const EVENT_ALTAR_IGNITE_PILLAR = 536870912;
export const EVENT_SPECIAL_FAIL = 1073741824;

export const WEAPON_STAFF = 0;
export const WEAPON_SLING = 1;
export const WEAPON_SWORD = 2;

export const WEAPON_NAMES = {
  [WEAPON_STAFF]: 'STAFF',
  [WEAPON_SLING]: 'SLING',
  [WEAPON_SWORD]: 'SWORD',
};

export const ATK_NONE = 0;
export const ATK_SLASH = 1;
export const ATK_CHARGE = 2;
export const ATK_SPECIAL_RELEASE = 3;
export const ATK_PRAYING = 4;

export const ENEMY_LANCER = 0;
export const ENEMY_SHIELD = 1;
export const ENEMY_ARCHER = 2;
export const ENEMY_GOLIATH = 3;
export const ENEMY_BEAR = 4;
export const ENEMY_LION = 5;

export const AI_PATROL = 0;
export const AI_TELEGRAPH = 1;
export const AI_ATTACK = 2;
export const AI_COOLDOWN = 3;
export const AI_STAGGER = 4;
export const AI_SLAM_TELEGRAPH = 5;
export const AI_SPEAR_TELEGRAPH = 6;
export const AI_ROCK_TELEGRAPH = 7;
export const AI_BOSS_KNEEL = 8;
export const AI_CHARGE_TELEGRAPH = 9;
export const AI_LEAP = 10;
export const AI_SEEK_DROP_EDGE = 11;
export const AI_SPEAR_DASH_TELEGRAPH = 12;
export const AI_SPEAR_DASH = 13;
export const AI_SHIELD_CHARGE_TELEGRAPH = 14;
export const AI_SHIELD_CHARGE = 15;
export const AI_SHIELD_RECOVERY = 16;
export const AI_PROVOKE = 17;

export const AI_STATE_NAMES = {
  [AI_PATROL]: 'PATROL',
  [AI_TELEGRAPH]: 'TELEGRAPH',
  [AI_ATTACK]: 'ATTACK',
  [AI_COOLDOWN]: 'COOLDOWN',
  [AI_STAGGER]: 'STAGGER',
  [AI_SLAM_TELEGRAPH]: 'SLAM_TEL',
  [AI_SPEAR_TELEGRAPH]: 'SPEAR_TEL',
  [AI_ROCK_TELEGRAPH]: 'ROCK_TEL',
  [AI_BOSS_KNEEL]: 'KNEEL',
  [AI_CHARGE_TELEGRAPH]: 'CHARGE_TEL',
  [AI_LEAP]: 'LEAP',
  [AI_SEEK_DROP_EDGE]: 'SEEK_DROP_EDGE',
  [AI_SPEAR_DASH_TELEGRAPH]: 'SPEAR_DASH_TEL',
  [AI_SPEAR_DASH]: 'SPEAR_DASH',
  [AI_SHIELD_CHARGE_TELEGRAPH]: 'SHIELD_TEL',
  [AI_SHIELD_CHARGE]: 'SHIELD_CHARGE',
  [AI_SHIELD_RECOVERY]: 'SHIELD_RECOV',
  [AI_PROVOKE]: 'PROVOKE',
};

export const ENEMY_NAMES = {
  [ENEMY_LANCER]: 'Lanceiro',
  [ENEMY_SHIELD]: 'Escudeiro',
  [ENEMY_ARCHER]: 'Arqueiro',
  [ENEMY_GOLIATH]: 'Golias',
  [ENEMY_BEAR]: 'Urso',
  [ENEMY_LION]: 'Leão',
};

export const PROJ_ANOINTING_WAVE = 0;
export const PROJ_SLING_STONE = 1;
export const PROJ_ANOINTED_STONE = 2;
export const PROJ_ENEMY_JAVELIN = 3;
export const PROJ_BOSS_WAVE = 4;
export const PROJ_BOSS_SPEAR = 5;
export const PROJ_FALLING_ROCK = 6;
export const PROJ_SMOOTH_STONE = 7;

export const PICKUP_WATER = 0;
export const PICKUP_ARMOR = 1;
export const PICKUP_SMOOTH_STONE = 2;

export const PLAT_GROUND = 0;
export const PLAT_LEDGE = 1;
export const PLAT_SPEAR = 2;

export const PLAYER_HALF_W = 14;
export const PLAYER_H = 54;
export const GOLIATH_HALF_W = 34;
export const GOLIATH_H = 112;
export const GOLIATH_FOREHEAD_H = 28;

const DIMS_GOLIATH = { halfW: 34, h: 112 };
const DIMS_BEAR = { halfW: 28, h: 68 };
const DIMS_LION = { halfW: 26, h: 56 };
const DIMS_HUMANOID = { halfW: 16, h: 54 };

export function enemyDims(kind) {
  if (kind === ENEMY_GOLIATH) return DIMS_GOLIATH;
  if (kind === ENEMY_BEAR) return DIMS_BEAR;
  if (kind === ENEMY_LION) return DIMS_LION;
  return DIMS_HUMANOID;
}

export function bloodToWorld(bx, by) {
  return {
    x: bx * WORLD_SCALE,
    y: (GROUND_Y - by) * WORLD_SCALE,
  };
}

export function bloodToWorldInto(bx, by, out) {
  out.x = bx * WORLD_SCALE;
  out.y = (GROUND_Y - by) * WORLD_SCALE;
  return out;
}

function createEmptyState() {
  return {
    player: {
      equipped_weapon: 'STAFF',
      is_charging: false,
      charge_ratio: 0,
      death_state: DEATH_ALIVE,
      death_timer: 0,
    },
    platforms: [],
    hazards: [],
    altars: [],
    waters: [],
    enemies: [],
    waves: [],
    embeddedSpear: { active: 0, x: 0, y: 0, dir: -1, timer: 0 },
    lastDamage: { value: 0, x: 0, y: 0, flags: 0 },
    _platPool: Array.from({ length: 56 }, () => ({ x: 0, y: 0, w: 0, h: 0, kind: 0 })),
    _hazardPool: Array.from({ length: 12 }, () => ({ active: 0, x: 0, y: 0, w: 0, h: 0 })),
    _altarPool: Array.from({ length: 3 }, () => ({ active: 0, x: 0, y: 0, activated: 0, healUsed: 0, glowTimer: 0 })),
    _waterPool: Array.from({ length: 18 }, () => ({ active: 0, kind: 0, x: 0, y: 0, bobPhase: 0 })),
    _enemyPool: Array.from({ length: 22 }, () => ({
      slot: 0, active: 0, kind: 0, x: 0, y: 0, vx: 0, vy: 0, onGround: 0, facing: -1,
      patrolMin: 0, patrolMax: 0, hp: 0, maxHp: 0, aiState: 0, stateTimer: 0,
      hitFlash: 0, didHit: 0, jumpCd: 0, bossPhase: 0, turnCd: 0, dropDir: 0,
      death_state: DEATH_ALIVE, death_timer: 0, deathState: DEATH_ALIVE, deathTimer: 0, hpBarTimer: 0,
    })),
    _wavePool: Array.from({ length: 16 }, () => ({
      slot: 0, active: 0, kind: 0, x: 0, y: 0, vx: 0, vy: 0, radius: 0, damage: 0, life: 0, hitMask: 0,
      travelDist: 0, flatRange: 0,
    })),
  };
}

export function decodeGameState(buffer, byteOffset = 0, out = null) {
  const dv = new DataView(buffer, byteOffset, EXPECTED_STATE_SIZE);
  const s = out && out._platPool ? out : createEmptyState();

  s.phase = dv.getUint32(0, true);
  s.elapsedTime = dv.getFloat32(4, true);
  s.worldTime = dv.getFloat32(8, true);
  s.cameraX = dv.getFloat32(12, true);
  s.hitstopTimer = dv.getFloat32(16, true);
  s.defeatedCount = dv.getUint32(20, true);
  s.totalEnemies = dv.getUint32(24, true);
  s.respawnCount = dv.getUint32(28, true);
  s.altarToastTimer = dv.getFloat32(32, true);
  s.goalX = dv.getFloat32(36, true);
  s.goalY = dv.getFloat32(40, true);
  s.platformCount = dv.getUint32(44, true);
  s.hazardCount = dv.getUint32(48, true);
  s.altarCount = dv.getUint32(52, true);
  s.waterCount = dv.getUint32(56, true);
  s.enemyCount = dv.getUint32(60, true);
  s.stageId = dv.getUint32(64, true);
  s.bossIndex = dv.getInt32(68, true);
  s.bossActive = dv.getUint32(72, true);
  s.arenaLockX = dv.getFloat32(76, true);
  s.oasisX = dv.getFloat32(80, true);
  s.oasisUsed = dv.getUint32(84, true);
  s.camelX = dv.getFloat32(88, true);
  s.camelAct = dv.getUint32(92, true);
  s.spearPlatIdx = dv.getInt32(96, true);
  s.spearPlatTimer = dv.getFloat32(100, true);
  s.creekX = dv.getFloat32(104, true);
  s.bossPhase = dv.getUint32(108, true);

  const p = s.player;
  p.x = dv.getFloat32(112, true);
  p.y = dv.getFloat32(116, true);
  p.vx = dv.getFloat32(120, true);
  p.vy = dv.getFloat32(124, true);
  p.facing = dv.getInt32(128, true);
  p.onGround = dv.getUint32(132, true);
  p.coyoteTimer = dv.getFloat32(136, true);
  p.jumpBuffer = dv.getFloat32(140, true);
  p.hp = dv.getInt32(144, true);
  p.maxHp = dv.getInt32(148, true);
  p.armor = dv.getInt32(152, true);
  p.maxArmor = dv.getInt32(156, true);
  p.stamina = dv.getFloat32(160, true);
  p.maxStamina = dv.getFloat32(164, true);
  p.invulnTimer = dv.getFloat32(168, true);
  p.hitFlash = dv.getFloat32(172, true);
  p.weaponKind = dv.getUint32(176, true);
  p.equipped_weapon = WEAPON_NAMES[p.weaponKind] || 'STAFF';
  p.attackState = dv.getUint32(180, true);
  p.attackTimer = dv.getFloat32(184, true);
  p.chargeTime = dv.getFloat32(188, true);
  p.swingHitMask = dv.getUint32(192, true);
  p.squashX = dv.getFloat32(196, true);
  p.squashY = dv.getFloat32(200, true);
  p.runCycle = dv.getFloat32(204, true);
  p.stepAccum = dv.getFloat32(208, true);
  p.checkpointX = dv.getFloat32(212, true);
  p.checkpointY = dv.getFloat32(216, true);
  p.checkpointAltar = dv.getInt32(220, true);
  p.knockbackTimer = dv.getFloat32(224, true);
  p.chargeNotified = dv.getUint32(228, true);
  p.mounted = dv.getUint32(232, true);
  p.gallopCycle = dv.getFloat32(236, true);
  p.mountAnim = dv.getFloat32(240, true);
  p.smoothStones = dv.getUint32(244, true);
  p.swordUnlocked = dv.getUint32(248, true);
  p.creekCollected = dv.getUint32(252, true);
  p.death_state = dv.getUint32(256, true);
  p.death_timer = dv.getFloat32(260, true);
  p.charge_ratio = dv.getFloat32(264, true);
  p.is_charging = p.attackState === ATK_CHARGE;
  p.deathState = p.death_state;
  p.deathTimer = p.death_timer;
  p.chargeRatio = p.charge_ratio;

  s.platforms.length = 0;
  const platLim = Math.min(56, s.platformCount);
  for (let i = 0; i < platLim; i += 1) {
    const o = 268 + i * 20;
    const dst = s._platPool[i];
    dst.x = dv.getFloat32(o, true);
    dst.y = dv.getFloat32(o + 4, true);
    dst.w = dv.getFloat32(o + 8, true);
    dst.h = dv.getFloat32(o + 12, true);
    dst.kind = dv.getUint32(o + 16, true);
    s.platforms.push(dst);
  }

  s.hazards.length = 0;
  const hazLim = Math.min(12, s.hazardCount);
  for (let i = 0; i < hazLim; i += 1) {
    const o = 1388 + i * 20;
    const dst = s._hazardPool[i];
    dst.active = dv.getUint32(o, true);
    dst.x = dv.getFloat32(o + 4, true);
    dst.y = dv.getFloat32(o + 8, true);
    dst.w = dv.getFloat32(o + 12, true);
    dst.h = dv.getFloat32(o + 16, true);
    s.hazards.push(dst);
  }

  s.altars.length = 0;
  const altLim = Math.min(3, s.altarCount);
  for (let i = 0; i < altLim; i += 1) {
    const o = 1628 + i * 24;
    const dst = s._altarPool[i];
    dst.active = dv.getUint32(o, true);
    dst.x = dv.getFloat32(o + 4, true);
    dst.y = dv.getFloat32(o + 8, true);
    dst.activated = dv.getUint32(o + 12, true);
    dst.healUsed = dv.getUint32(o + 16, true);
    dst.glowTimer = dv.getFloat32(o + 20, true);
    s.altars.push(dst);
  }

  s.waters.length = 0;
  const watLim = Math.min(18, s.waterCount);
  for (let i = 0; i < watLim; i += 1) {
    const o = 1700 + i * 20;
    const dst = s._waterPool[i];
    dst.active = dv.getUint32(o, true);
    dst.kind = dv.getUint32(o + 4, true);
    dst.x = dv.getFloat32(o + 8, true);
    dst.y = dv.getFloat32(o + 12, true);
    dst.bobPhase = dv.getFloat32(o + 16, true);
    s.waters.push(dst);
  }

  s.enemies.length = 0;
  const maxE = Math.min(22, Math.max(s.enemyCount, 22));
  for (let i = 0; i < maxE; i += 1) {
    const o = 2060 + i * 92;
    const active = dv.getUint32(o, true);
    if (!active && i >= s.enemyCount) continue;
    const dst = s._enemyPool[i];
    dst.slot = i;
    dst.active = active;
    dst.kind = dv.getUint32(o + 4, true);
    dst.x = dv.getFloat32(o + 8, true);
    dst.y = dv.getFloat32(o + 12, true);
    dst.vx = dv.getFloat32(o + 16, true);
    dst.vy = dv.getFloat32(o + 20, true);
    dst.onGround = dv.getUint32(o + 24, true);
    dst.facing = dv.getInt32(o + 28, true);
    dst.patrolMin = dv.getFloat32(o + 32, true);
    dst.patrolMax = dv.getFloat32(o + 36, true);
    dst.hp = dv.getInt32(o + 40, true);
    dst.maxHp = dv.getInt32(o + 44, true);
    dst.aiState = dv.getUint32(o + 48, true);
    dst.stateTimer = dv.getFloat32(o + 52, true);
    dst.hitFlash = dv.getFloat32(o + 56, true);
    dst.didHit = dv.getUint32(o + 60, true);
    dst.jumpCd = dv.getFloat32(o + 64, true);
    dst.bossPhase = dv.getUint32(o + 68, true);
    dst.turnCd = dv.getFloat32(o + 72, true);
    dst.dropDir = dv.getInt32(o + 76, true);
    dst.death_state = dv.getUint32(o + 80, true);
    dst.death_timer = dv.getFloat32(o + 84, true);
    dst.hpBarTimer = dv.getFloat32(o + 88, true);
    dst.deathState = dst.death_state;
    dst.deathTimer = dst.death_timer;
    s.enemies.push(dst);
  }

  s.waves.length = 0;
  for (let i = 0; i < 16; i += 1) {
    const o = 4084 + i * 48;
    const active = dv.getUint32(o, true);
    if (!active) continue;
    const dst = s._wavePool[i];
    dst.slot = i;
    dst.active = active;
    dst.kind = dv.getUint32(o + 4, true);
    dst.x = dv.getFloat32(o + 8, true);
    dst.y = dv.getFloat32(o + 12, true);
    dst.vx = dv.getFloat32(o + 16, true);
    dst.vy = dv.getFloat32(o + 20, true);
    dst.radius = dv.getFloat32(o + 24, true);
    dst.damage = dv.getInt32(o + 28, true);
    dst.life = dv.getFloat32(o + 32, true);
    dst.hitMask = dv.getUint32(o + 36, true);
    dst.travelDist = dv.getFloat32(o + 40, true);
    dst.flatRange = dv.getFloat32(o + 44, true);
    s.waves.push(dst);
  }

  // Trailing 4852..4916 ABI block: Prayer, Pillar of Fire, Embedded Spear, Goliath Status, Last Damage
  s.prayTimer = dv.getFloat32(4852, true);
  s.prayAltarIdx = dv.getInt32(4856, true);
  s.nearAltarIdx = dv.getInt32(4860, true);
  s.firePillarTimer = dv.getFloat32(4864, true);
  s.firePillarX = dv.getFloat32(4868, true);

  s.embeddedSpear.active = dv.getUint32(4872, true);
  s.embeddedSpear.x = dv.getFloat32(4876, true);
  s.embeddedSpear.y = dv.getFloat32(4880, true);
  s.embeddedSpear.dir = dv.getInt32(4884, true);
  s.embeddedSpear.timer = dv.getFloat32(4888, true);

  s.goliathForeheadOpen = dv.getUint32(4892, true);
  s.goliathIsStunned = dv.getUint32(4896, true);

  s.lastDamage.value = dv.getInt32(4900, true);
  s.lastDamage.x = dv.getFloat32(4904, true);
  s.lastDamage.y = dv.getFloat32(4908, true);
  s.lastDamage.flags = dv.getUint32(4912, true);

  return s;
}

function decodeBase64ToBytes(b64) {
  if (typeof Buffer !== 'undefined') {
    return Uint8Array.from(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export class BloodWasmBridge {
  constructor() {
    this.instance = null;
    this.exports = null;
    this.memory = null;
    this.statePtr = 0;
    this.snapshot = null;
    this.fallbackMode = false;
  }

  async init(wasmUrl = 'game.wasm?v=0.8.1-4916', inlineBase64 = null) {
    const imports = {
      env: {},
    };
    let wasmBytes = null;

    if (typeof fetch === 'function' && wasmUrl && /^https?:|^\/|^[^:]/.test(wasmUrl)) {
      try {
        const res = await fetch(wasmUrl, { cache: 'no-store' });
        if (res.ok) wasmBytes = await res.arrayBuffer();
      } catch (_err) {
        wasmBytes = null;
      }
    }
    if (!wasmBytes && inlineBase64) {
      wasmBytes = decodeBase64ToBytes(inlineBase64).buffer;
    }
    if (!wasmBytes) {
      throw new Error('Could not load Blood game.wasm module');
    }

    const { instance } = await WebAssembly.instantiate(wasmBytes, imports);
    this.bindInstance(instance);
    return this;
  }

  bindInstance(instance) {
    this.instance = instance;
    this.exports = instance.exports;
    this.memory = this.exports.memory;
    const stateSize = this.exports.game_state_size();
    if (stateSize !== EXPECTED_STATE_SIZE) {
      throw new Error(`ABI mismatch: expected ${EXPECTED_STATE_SIZE}B, got ${stateSize}B`);
    }
    const heapBase = this.exports.__heap_base
      ? Number(this.exports.__heap_base.value ?? this.exports.__heap_base)
      : 65536;
    this.statePtr = (heapBase + 15) & ~15;
    const needed = this.statePtr + EXPECTED_STATE_SIZE + 1024;
    if (this.memory.buffer.byteLength < needed) {
      const pages = Math.ceil((needed - this.memory.buffer.byteLength) / 65536);
      this.memory.grow(pages);
    }
    this.exports.game_init(this.statePtr);
    this.snapshot = decodeGameState(this.memory.buffer, this.statePtr, this.snapshot);
  }

  startSandbox() {
    this.exports.game_start_stage(this.statePtr, STAGE_SANDBOX);
    return this.getSnapshot();
  }

  startStage(stageId) {
    this.exports.game_start_stage(this.statePtr, stageId);
    return this.getSnapshot();
  }

  step(dt, inputMask = 0) {
    const events = this.exports.game_step(this.statePtr, dt, inputMask);
    this.snapshot = decodeGameState(this.memory.buffer, this.statePtr, this.snapshot);
    return events >>> 0;
  }

  toggleMount() {
    const ev = this.exports.game_toggle_mount(this.statePtr);
    this.snapshot = decodeGameState(this.memory.buffer, this.statePtr, this.snapshot);
    return ev >>> 0;
  }

  spawnEnemy(kind, x, y = GROUND_Y) {
    const slot = this.exports.game_spawn_enemy(this.statePtr, kind, x, y);
    this.snapshot = decodeGameState(this.memory.buffer, this.statePtr, this.snapshot);
    return slot;
  }

  castSpecial() {
    const ev = this.exports.game_cast_special(this.statePtr);
    this.snapshot = decodeGameState(this.memory.buffer, this.statePtr, this.snapshot);
    return ev >>> 0;
  }

  getSnapshot() {
    this.snapshot = decodeGameState(this.memory.buffer, this.statePtr, this.snapshot);
    return this.snapshot;
  }
}
