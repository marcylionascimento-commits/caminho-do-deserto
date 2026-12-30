import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const loadClassic = (relPath) => {
  const code = fs.readFileSync(new URL(relPath, import.meta.url), 'utf8');
  vm.runInThisContext(code, { filename: relPath });
};

loadClassic('../web/scenes/dialogue.js');
loadClassic('../web/scenes/scroll.js');

const {
  PORTRAIT_SVGS,
  STAGE_DIALOGUES,
  DialogueController,
  TOTAL_STAGES,
  STAGE_SCROLLS,
  STAGE_LABELS,
  CampaignFlow,
} = globalThis.CaminhoDeserto;

// 1. Chibi Anime portraits & faithful 1 Samuel 16-17 scripts
assert.equal(TOTAL_STAGES, 3);
for (const speaker of ['david', 'jesse', 'saul', 'commander', 'goliath']) {
  assert.ok(PORTRAIT_SVGS[speaker] && PORTRAIT_SVGS[speaker].includes('<svg'), `Missing portrait for ${speaker}`);
}
for (const st of [1, 2, 3]) {
  assert.ok(STAGE_DIALOGUES[st].intro.length >= 2);
  assert.ok(STAGE_DIALOGUES[st].outro.length >= 2);
  assert.ok(STAGE_SCROLLS[st].intro.verse.length > 20);
  assert.ok(STAGE_SCROLLS[st].outro.verse.length > 20);
  assert.ok(STAGE_LABELS[st].length > 5);
}
// Stage 3 intro must include Saul armor-refusal dialogue
assert.ok(STAGE_DIALOGUES[3].intro.some((l) => l.speakerId === 'saul'));
assert.ok(STAGE_DIALOGUES[3].intro.some((l) => l.text.includes('cinco pedras lisas')));

// 2. Dialogue controller typewriter & completion
const dlg = new DialogueController();
let completed = false;
dlg.start(STAGE_DIALOGUES[1].intro, () => { completed = true; });
assert.equal(dlg.active, true);
assert.equal(dlg.index, 0);
dlg.tick(0.2);
assert.ok(dlg.visibleText().length > 0);
assert.equal(dlg.advance(), false); // finishes typewriter for line 1
assert.equal(dlg.isLineComplete(), true);
dlg.advance(); // moves to line 2
assert.equal(dlg.index, 1);
dlg.skip();
assert.equal(completed, true);
assert.equal(dlg.active, false);

// 3. Campaign progression (Stage 1 -> Stage 2 -> Stage 3 -> Replay)
const flow = new CampaignFlow();
assert.equal(flow.mode, 'title');
assert.equal(flow.beginStage(1), 'intro_scroll');
assert.equal(flow.confirmIntroScroll(), 'intro_dialogue');
assert.equal(flow.finishIntroDialogue(), 'playing');
assert.equal(flow.reachStageGoal({ time: '03:12', defeated: '14 / 14', altars: '2 / 2' }), 'outro_dialogue');
assert.equal(flow.finishOutroDialogue(), 'outro_scroll');
assert.equal(flow.advanceAfterOutroScroll(), 'intro_scroll');
assert.equal(flow.stageId, 2);
flow.confirmIntroScroll();
flow.finishIntroDialogue();
flow.reachStageGoal({ time: '02:45', defeated: '12 / 17', altars: '2 / 2' });
flow.finishOutroDialogue();
flow.advanceAfterOutroScroll();
assert.equal(flow.stageId, 3);
assert.equal(flow.currentStageLabel(), 'Fase 3 · Vale de Elá');

// 4. Pause state machine & protections across non-gameplay states
assert.equal(flow.canPause(), false);
assert.equal(flow.pause(), false);
assert.equal(flow.togglePause(), false);
assert.equal(flow.isPaused, false);

flow.confirmIntroScroll();
assert.equal(flow.mode, 'intro_dialogue');
assert.equal(flow.pause(), false);

flow.finishIntroDialogue();
assert.equal(flow.mode, 'playing');
assert.equal(flow.canPause(), true);
assert.equal(flow.togglePause(), true);
assert.equal(flow.isPaused, true);
// Goal transition blocked while paused
assert.equal(flow.reachStageGoal({ time: '01:00' }), 'playing');
assert.equal(flow.togglePause(), false);
assert.equal(flow.isPaused, false);

// Restart & return to title clear pause cleanly
flow.pause();
assert.equal(flow.isPaused, true);
assert.equal(flow.restartPlayingImmediate(), 'playing');
assert.equal(flow.isPaused, false);

flow.pause();
assert.equal(flow.returnToTitle(), 'title');
assert.equal(flow.isPaused, false);
assert.equal(flow.lastStats, null);

console.log('NARRATIVE_TDD_OK');
console.log('PAUSE_TDD_OK');
