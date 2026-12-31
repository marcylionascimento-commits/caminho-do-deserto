import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXPECTED_STATE_SIZE,
  GROUND_Y,
  WORLD_SCALE,
  STAGE_SANDBOX,
  INPUT_RIGHT,
  EVENT_MOUNT_CAMEL,
  EVENT_SPECIAL,
  ENEMY_BEAR,
  ENEMY_LION,
  ENEMY_GOLIATH,
  AI_SEEK_DROP_EDGE,
  PROJ_ANOINTING_WAVE,
  bloodToWorld,
  decodeGameState,
  BloodWasmBridge,
} from '../src/renderer3d/blood_bridge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../web/game.wasm');
const wasmBytes = fs.readFileSync(wasmPath);

// 1. Coordinate transform check
const origin = bloodToWorld(0, GROUND_Y);
assert.equal(origin.x, 0);
assert.equal(origin.y, 0);
const elevated = bloodToWorld(480, GROUND_Y - 96);
assert.equal(elevated.x, 10);
assert.equal(elevated.y, 2);
assert.equal(WORLD_SCALE, 1 / 48);

// 2. Real Blood WASM load & ABI check
const bridge = new BloodWasmBridge();
const { instance } = await WebAssembly.instantiate(wasmBytes, { env: {} });
bridge.bindInstance(instance);
assert.equal(bridge.exports.game_state_size(), EXPECTED_STATE_SIZE);

// 3. Sandbox stage initialization
const s0 = bridge.startSandbox();
assert.equal(s0.stageId, STAGE_SANDBOX);
assert.equal(s0.altarCount, 2);
assert.equal(s0.altars[0].activated, 1, 'Altar 0 should start pre-lit');
assert.equal(s0.altars[1].activated, 0, 'Altar 1 should start unlit');
assert.equal(s0.platforms.length, 4, 'Expected 2 ground + 2 suspended ledges');
assert.equal(s0.player.mounted, 0);

// 4. Toggle mount (M) + manual riding movement on STAGE_SANDBOX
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

// Dismount preserves position & resources
const evDismount = bridge.toggleMount();
assert.equal(evDismount, 0);
assert.equal(bridge.getSnapshot().player.mounted, 0);

// 5. Spawn Urso, Leao, and Golias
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

// 6. Cast Corte da Uncao directly ([C] key)
const prevStamina = s.player.stamina;
const evSpecial = bridge.castSpecial();
assert.equal(evSpecial, EVENT_SPECIAL);
s = bridge.getSnapshot();
assert.ok(s.player.stamina < prevStamina, 'Corte da Uncao must consume stamina');
assert.ok(s.waves.some((w) => w.active === 1 && w.kind === PROJ_ANOINTING_WAVE));

// 7. Bug 1 & Bug 2 regression sanity via decodeGameState on live sandbox enemies
// Advance a bit while David is below the Lancer on the elevated ledge (x=410, y=332)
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
