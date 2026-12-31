import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../web/sandbox/sandbox_engine.js', import.meta.url), 'utf8');
vm.runInThisContext(code, { filename: 'sandbox_engine.js' });

const { GROUND_Y, stepEnemyAI } = globalThis.CaminhoDeserto.SandboxAI;

// Test 1 (Bug 1 Fix): Enemy on elevated platform enters SEEK_DROP_EDGE & descends without oscillating
{
  const platforms = [
    { x: 0, y: GROUND_Y, w: 900, h: 110 },
    { x: 260, y: 332, w: 240, h: 36 },
  ];
  const player = { x: 380, y: GROUND_Y };
  const e = {
    kind: 'spearman', x: 380, y: 332, vx: 0, vy: 0, facing: -1, onGround: true,
    width: 44, height: 82, speed: 125, attackRange: 66, maxJumpDist: 175, jumpVy: -545,
    aiState: 'PATROL', jumpCd: 0, turnCd: 0, attackTimer: 0, dropDir: 0,
  };
  stepEnemyAI(e, player, platforms, 1 / 60);
  assert.equal(e.aiState, 'SEEK_DROP_EDGE');
  const chosenDir = e.dropDir;
  let flips = 0;
  let prev = e.facing;
  for (let i = 0; i < 120; i++) {
    stepEnemyAI(e, player, platforms, 1 / 60);
    if (e.y < GROUND_Y - 12 && e.facing !== prev) {
      flips++;
      prev = e.facing;
    }
  }
  assert.equal(flips, 0, 'Enemy must not oscillate while seeking drop edge');
  assert.ok(e.y >= GROUND_Y - 2, `Enemy must descend to ground level, got y=${e.y}`);
  assert.ok(chosenDir === -1 || chosenDir === 1);
}

// Test 2 (Bug 2 Fix): Jumpable short ravine (115px) triggers horizontal jump impulse
{
  const platforms = [
    { x: 0, y: GROUND_Y, w: 600, h: 110 },
    { x: 715, y: GROUND_Y, w: 600, h: 110 },
  ];
  const player = { x: 850, y: GROUND_Y };
  const e = {
    kind: 'shield_guard', x: 572, y: GROUND_Y, vx: 0, vy: 0, facing: 1, onGround: true,
    width: 48, height: 82, speed: 110, attackRange: 60, maxJumpDist: 175, jumpVy: -535,
    aiState: 'PATROL', jumpCd: 0, turnCd: 0, attackTimer: 0, dropDir: 0,
  };
  stepEnemyAI(e, player, platforms, 1 / 60);
  assert.equal(e.aiState, 'JUMP');
  assert.ok(e.vy < -400);
  assert.ok(e.vx > 110);
}

// Test 3 (Bug 2 Fix): Unjumpable wide abyss (360px) forces brake & turnaround
{
  const platforms = [
    { x: 0, y: GROUND_Y, w: 400, h: 110 },
    { x: 760, y: GROUND_Y, w: 400, h: 110 },
  ];
  const player = { x: 880, y: GROUND_Y };
  const e = {
    kind: 'spearman', x: 374, y: GROUND_Y, vx: 120, vy: 0, facing: 1, onGround: true,
    width: 44, height: 82, speed: 125, attackRange: 60, maxJumpDist: 175, jumpVy: -545,
    aiState: 'CHASE', jumpCd: 0, turnCd: 0, attackTimer: 0, dropDir: 0,
  };
  stepEnemyAI(e, player, platforms, 1 / 60);
  assert.equal(e.vx, 0, 'Enemy must brake at wide abyss edge');
  assert.equal(e.facing, -1, 'Enemy must turn around at wide abyss edge');
  assert.equal(e.y, GROUND_Y);
}

console.log('SANDBOX_AI_TDD_OK');
