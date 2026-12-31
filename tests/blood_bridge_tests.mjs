import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXPECTED_STATE_SIZE,
  GROUND_Y,
  WORLD_SCALE,
  MOVE_SPEED,
  CHARGE_WALK_SCALE,
  SLING_FLAT_RANGE,
  SLING_CHARGED_FLAT_RANGE,
  DEATH_ALIVE,
  DEATH_DYING_NORMAL,
  DEATH_DYING_SPECIAL,
  STAGE_SANDBOX,
  STAGE_VALLEY,
  INPUT_RIGHT,
  INPUT_ATTACK_PRESSED,
  INPUT_ATTACK_HELD,
  INPUT_ATTACK_RELEASED,
  INPUT_SWITCH_WEAPON,
  INPUT_SPECIAL,
  INPUT_PRAY,
  EVENT_MOUNT_CAMEL,
  EVENT_SPECIAL,
  EVENT_SPECIAL_FAIL,
  EVENT_SLING,
  EVENT_ANOINTED_STONE,
  EVENT_ALTAR,
  EVENT_ALTAR_IGNITE_PILLAR,
  EVENT_WEAPON_SWITCH,
  EVENT_BLOCKED,
  EVENT_BOSS_STUN,
  EVENT_HIT_ENEMY,
  ENEMY_BEAR,
  ENEMY_LION,
  ENEMY_GOLIATH,
  AI_SEEK_DROP_EDGE,
  AI_SHIELD_RECOVERY,
  AI_STAGGER,
  ATK_PRAYING,
  PROJ_ANOINTING_WAVE,
  bloodToWorld,
  bloodToWorldInto,
  decodeGameState,
  BloodWasmBridge,
} from '../src/renderer3d/blood_bridge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../web/game.wasm');
const wasmBytes = fs.readFileSync(wasmPath);

// 1. Coordinate transform check (including zero-alloc bloodToWorldInto)
const origin = bloodToWorld(0, GROUND_Y);
assert.equal(origin.x, 0);
assert.equal(origin.y, 0);
const out = { x: -1, y: -1 };
bloodToWorldInto(480, GROUND_Y - 96, out);
assert.equal(out.x, 10);
assert.equal(out.y, 2);
assert.equal(WORLD_SCALE, 1 / 48);

// 2. Real Blood WASM load & 4916 B ABI check
const bridge = new BloodWasmBridge();
const { instance } = await WebAssembly.instantiate(wasmBytes, { env: {} });
bridge.bindInstance(instance);
assert.equal(bridge.exports.game_state_size(), EXPECTED_STATE_SIZE);
assert.equal(EXPECTED_STATE_SIZE, 4916);

// 3. Sandbox stage initialization: BOTH altars start unlit
const s0 = bridge.startSandbox();
assert.equal(s0.stageId, STAGE_SANDBOX);
assert.equal(s0.altarCount, 2);
assert.equal(s0.altars[0].activated, 0, 'Altar 0 must start unlit');
assert.equal(s0.altars[1].activated, 0, 'Altar 1 must start unlit');
assert.equal(s0.platforms.length, 4, 'Expected 2 ground + 2 suspended ledges');
assert.equal(s0.player.mounted, 0);
assert.equal(s0.player.equipped_weapon, 'STAFF');
assert.equal(s0.player.death_state, DEATH_ALIVE);

// 4. Weapon toggle updates equipped_weapon STAFF <-> SLING
const evSw1 = bridge.step(1 / 60, INPUT_SWITCH_WEAPON);
assert.ok((evSw1 & EVENT_WEAPON_SWITCH) !== 0);
assert.equal(bridge.getSnapshot().player.equipped_weapon, 'SLING');
const evSw2 = bridge.step(1 / 60, INPUT_SWITCH_WEAPON);
assert.ok((evSw2 & EVENT_WEAPON_SWITCH) !== 0);
assert.equal(bridge.getSnapshot().player.equipped_weapon, 'STAFF');

// 5. Charged attack hold/release reliability + straight-line sling flight (450px/280px)
bridge.step(1 / 60, INPUT_SWITCH_WEAPON); // Equip SLING
const dvAtk = new DataView(bridge.memory.buffer, bridge.statePtr, EXPECTED_STATE_SIZE);
for (let i = 0; i < 22; i += 1) {
  dvAtk.setUint32(2060 + i * 92, 0, true); // deactivate enemy slots for pure charge test
}
for (let c = 0; c < 3; c += 1) {
  dvAtk.setFloat32(160, 100, true); // full stamina
  bridge.step(1 / 60, INPUT_ATTACK_PRESSED | INPUT_ATTACK_HELD);
  for (let h = 0; h < 30; h += 1) bridge.step(1 / 60, INPUT_ATTACK_HELD);
  const sMid = bridge.getSnapshot();
  assert.equal(sMid.player.is_charging, true);
  assert.ok(sMid.player.charge_ratio >= 0.99);
  const evRel = bridge.step(1 / 60, INPUT_ATTACK_RELEASED);
  assert.ok((evRel & EVENT_ANOINTED_STONE) !== 0, `Cycle ${c} should unleash charged stone (ev=${evRel})`);
  const activeWaves = bridge.getSnapshot().waves;
  const wCharged = activeWaves.reduce((best, w) => (w.travelDist < best.travelDist ? w : best));
  assert.equal(wCharged.vy, 0, 'Charged stone must launch horizontally (vy == 0)');
  assert.equal(wCharged.flatRange, SLING_CHARGED_FLAT_RANGE);
  for (let r = 0; r < 20; r += 1) bridge.step(1 / 60, 0);
}
// Short hold (< 0.45s) fires quick stone with 280px flat range
bridge.step(1 / 60, INPUT_ATTACK_PRESSED | INPUT_ATTACK_HELD);
for (let h = 0; h < 8; h += 1) bridge.step(1 / 60, INPUT_ATTACK_HELD);
const evQuick = bridge.step(1 / 60, INPUT_ATTACK_RELEASED);
assert.ok((evQuick & EVENT_SLING) !== 0, 'Short hold should fire quick stone');
const wQuick = bridge.getSnapshot().waves.find((w) => w.kind === 1);
assert.ok(wQuick, 'Quick sling stone should exist');
assert.equal(wQuick.vy, 0, 'Quick stone must launch horizontally (vy == 0)');
assert.equal(wQuick.flatRange, SLING_FLAT_RANGE);
const quickSlot = wQuick.slot;
for (let i = 0; i < 20; i += 1) bridge.step(1 / 60, 0);
const wMid = bridge.getSnapshot().waves.find((w) => w.slot === quickSlot);
assert.ok(wMid && wMid.travelDist < SLING_FLAT_RANGE && wMid.vy === 0, 'Quick stone must stay flat before 280px');
for (let i = 0; i < 30; i += 1) bridge.step(1 / 60, 0);
const wDrop = bridge.getSnapshot().waves.find((w) => w.slot === quickSlot);
assert.ok(wDrop && wDrop.travelDist >= SLING_FLAT_RANGE && wDrop.vy > 0, 'Quick stone must drop after 280px');

// 5b. 20% speed reduction + charged walk (~58% of MOVE_SPEED)
bridge.startSandbox();
const dvSpd = new DataView(bridge.memory.buffer, bridge.statePtr, EXPECTED_STATE_SIZE);
for (let i = 0; i < 22; i += 1) dvSpd.setUint32(2060 + i * 92, 0, true);
for (let i = 0; i < 30; i += 1) bridge.step(1 / 60, INPUT_RIGHT);
const runVx = bridge.getSnapshot().player.vx;
assert.ok(runVx > 205 && runVx <= MOVE_SPEED + 0.5, `Expected ~209.6 run speed, got ${runVx}`);
bridge.step(1 / 60, INPUT_RIGHT | INPUT_ATTACK_PRESSED | INPUT_ATTACK_HELD);
for (let i = 0; i < 30; i += 1) bridge.step(1 / 60, INPUT_RIGHT | INPUT_ATTACK_HELD);
const cwSnap = bridge.getSnapshot().player;
assert.equal(cwSnap.is_charging, true);
const cwRatio = cwSnap.vx / MOVE_SPEED;
assert.ok(cwRatio >= 0.55 && cwRatio <= 0.60, `Expected charged walk ratio ~${CHARGE_WALK_SCALE}, got ${cwRatio}`);

// 6. INPUT_SPECIAL (KeyC) fires Corte da Uncao reliably and fails gracefully on low stamina
const prevStam = bridge.getSnapshot().player.stamina;
const evSp = bridge.step(1 / 60, INPUT_SPECIAL);
assert.ok((evSp & EVENT_SPECIAL) !== 0, 'INPUT_SPECIAL must fire Corte da Uncao');
assert.ok(bridge.getSnapshot().player.stamina < prevStam);
assert.ok(bridge.getSnapshot().waves.some((w) => w.active === 1 && w.kind === PROJ_ANOINTING_WAVE));

// Drain stamina -> verify EVENT_SPECIAL_FAIL after hitstop clears
for (let i = 0; i < 6; i += 1) bridge.step(1 / 60, 0);
dvSpd.setFloat32(160, 10.0, true);
const evTry = bridge.step(1 / 60, INPUT_SPECIAL);
assert.ok((evTry & EVENT_SPECIAL_FAIL) !== 0, `Insufficient stamina must emit EVENT_SPECIAL_FAIL (got ${evTry})`);

// 7. Toggle mount (M) + manual riding movement on STAGE_SANDBOX
bridge.startSandbox();
const evMount = bridge.toggleMount();
assert.equal(evMount, EVENT_MOUNT_CAMEL);
let s = bridge.getSnapshot();
assert.equal(s.player.mounted, 1);
const startX = s.player.x;
bridge.step(1 / 60, INPUT_RIGHT);
bridge.step(1 / 60, INPUT_RIGHT);
bridge.step(1 / 60, INPUT_RIGHT);
s = bridge.getSnapshot();
assert.ok(s.player.x > startX, 'Mounted David should ride right when INPUT_RIGHT held');

// 8. Altar prayer flow: proximity alone does NOT ignite; INPUT_PRAY auto-dismounts & triggers Pillar of Fire
const dv = new DataView(bridge.memory.buffer, bridge.statePtr, EXPECTED_STATE_SIZE);
dv.setFloat32(112, s.altars[0].x, true); // player.x = altar 0
dv.setFloat32(116, s.altars[0].y, true); // player.y = altar 0
dv.setInt32(144, 50, true); // player.hp = 50
bridge.step(1 / 60, 0);
s = bridge.getSnapshot();
assert.equal(s.altars[0].activated, 0, 'Proximity alone must not ignite altar');
assert.equal(s.nearAltarIdx, 0, 'nearAltarIdx should detect altar 0');
bridge.step(1 / 60, INPUT_PRAY);
s = bridge.getSnapshot();
assert.equal(s.player.mounted, 0, 'Prayer should auto-dismount donkey');
assert.equal(s.player.attackState, ATK_PRAYING, 'David should enter ATK_PRAYING');
let evIgnite = 0;
for (let i = 0; i < 90; i += 1) {
  evIgnite |= bridge.step(1 / 60, 0);
}
assert.ok((evIgnite & EVENT_ALTAR) !== 0);
assert.ok((evIgnite & EVENT_ALTAR_IGNITE_PILLAR) !== 0, 'Prayer completion must emit EVENT_ALTAR_IGNITE_PILLAR');
s = bridge.getSnapshot();
assert.equal(s.altars[0].activated, 1);
assert.ok(s.firePillarTimer > 0);
assert.ok(s.player.hp > 50, 'First altar activation must heal David');
// Second prayer does NOT heal again
dv.setInt32(144, 40, true);
const evSecond = bridge.step(1 / 60, INPUT_PRAY);
assert.equal(evSecond & EVENT_ALTAR, 0);
assert.equal(bridge.getSnapshot().player.hp, 40);

// 9. Spawn Urso, Leao, and Golias + check Goliath immunity & embeddedSpear ABI
bridge.startSandbox();
const bearSlot = bridge.spawnEnemy(ENEMY_BEAR, 560, GROUND_Y);
const lionSlot = bridge.spawnEnemy(ENEMY_LION, 700, GROUND_Y);
const golSlot = bridge.spawnEnemy(ENEMY_GOLIATH, 920, GROUND_Y);
assert.ok(bearSlot >= 0 && lionSlot >= 0 && golSlot >= 0);
s = bridge.getSnapshot();
assert.equal(s.enemies.find((e) => e.slot === bearSlot)?.kind, ENEMY_BEAR);
assert.equal(s.enemies.find((e) => e.slot === lionSlot)?.kind, ENEMY_LION);
const gol = s.enemies.find((e) => e.slot === golSlot);
assert.equal(gol?.kind, ENEMY_GOLIATH);
assert.equal(s.bossIndex, golSlot);
assert.equal(s.bossActive, 1);
assert.equal(s.bossPhase, 1);
assert.equal(s.goliathIsStunned, 0);

// Verify lastDamage & embeddedSpear fields round-trip cleanly via decodeGameState
const dv2 = new DataView(bridge.memory.buffer, bridge.statePtr, EXPECTED_STATE_SIZE);
dv2.setUint32(4872, 1, true);
dv2.setFloat32(4876, 640, true);
dv2.setFloat32(4880, GROUND_Y, true);
dv2.setInt32(4884, -1, true);
dv2.setFloat32(4888, 5.5, true);
const decoded = decodeGameState(bridge.memory.buffer, bridge.statePtr);
assert.equal(decoded.embeddedSpear.active, 1);
assert.equal(decoded.embeddedSpear.x, 640);
assert.equal(decoded.embeddedSpear.y, GROUND_Y);
assert.equal(decoded.embeddedSpear.dir, -1);

// 9b. Enemy hpBarTimer, DYING_NORMAL, and DYING_SPECIAL round-trip via WASM
bridge.startSandbox();
const nSlot = bridge.spawnEnemy(0, 175, GROUND_Y);
const sSlot = bridge.spawnEnemy(0, 260, GROUND_Y);
const dvD = new DataView(bridge.memory.buffer, bridge.statePtr, EXPECTED_STATE_SIZE);
// Lower both HP to 10 so single hits finish them
dvD.setInt32(2060 + nSlot * 92 + 40, 10, true);
dvD.setInt32(2060 + sSlot * 92 + 40, 10, true);
// Normal slash kills nSlot -> DYING_NORMAL
bridge.step(1 / 60, INPUT_ATTACK_PRESSED | INPUT_ATTACK_HELD);
bridge.step(1 / 60, INPUT_ATTACK_RELEASED);
for (let i = 0; i < 6; i += 1) bridge.step(1 / 60, 0);
const nDead = bridge.getSnapshot().enemies.find((e) => e.slot === nSlot);
assert.equal(nDead.death_state, DEATH_DYING_NORMAL, 'Normal kill must enter DYING_NORMAL');
assert.ok(nDead.death_timer > 0);
// Special wave kills sSlot -> DYING_SPECIAL
bridge.step(1 / 60, INPUT_SPECIAL);
for (let i = 0; i < 26; i += 1) bridge.step(1 / 60, 0);
const sDead = bridge.getSnapshot().enemies.find((e) => e.slot === sSlot);
assert.equal(sDead.death_state, DEATH_DYING_SPECIAL, 'Special wave kill must enter DYING_SPECIAL');
assert.ok(sDead.death_timer > 0);

// 10. Verify Valley stage loads cleanly with 4916 B ABI
const sv = bridge.startStage(STAGE_VALLEY);
assert.equal(sv.stageId, STAGE_VALLEY);
assert.ok(sv.bossIndex >= 0);
assert.equal(sv.goliathIsStunned, 0);
assert.equal(sv.altars[0].activated, 0);

// 11. Bug 1 regression sanity: Lancer on elevated ledge seeks drop edge or descends
bridge.startSandbox();
for (let i = 0; i < 45; i += 1) {
  bridge.step(1 / 60, INPUT_RIGHT);
}
const sAfter = decodeGameState(bridge.memory.buffer, bridge.statePtr);
const lancer = sAfter.enemies.find((e) => e.kind === 0);
assert.ok(lancer, 'Sandbox lancer should exist');
assert.ok(
  lancer.aiState === AI_SEEK_DROP_EDGE || lancer.y > 332,
  `Expected lancer to seek drop edge or descend (got state=${lancer.aiState}, y=${lancer.y})`
);

console.log('BLOOD_BRIDGE_TDD_OK');
