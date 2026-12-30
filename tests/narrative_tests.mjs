import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
vm.runInThisContext(fs.readFileSync(path.join(rootDir, 'web/scenes/dialogue.js'), 'utf8'), { filename: 'dialogue.js' });
vm.runInThisContext(fs.readFileSync(path.join(rootDir, 'web/scenes/scroll.js'), 'utf8'), { filename: 'scroll.js' });

const { DialogueController, PORTRAIT_SVGS, STAGE_DIALOGUES, CampaignFlow, STAGE_SCROLLS, TOTAL_STAGES } = globalThis.CaminhoDeserto;

// 1. Dialogue queue progression, typewriter, speaker toggle, skip
{
  const dlg = new DialogueController();
  let completedCount = 0;
  const lines = [
    { speakerId: 'jesse', speakerName: 'Jessé', side: 'left', text: 'Paz seja contigo!' },
    { speakerId: 'david', speakerName: 'Davi', side: 'right', text: 'Eis-me aqui.' },
  ];

  dlg.start(lines, () => { completedCount += 1; });
  assert.equal(dlg.current().active, true);
  assert.equal(dlg.current().side, 'left');
  assert.equal(dlg.current().visibleText, '');
  assert.equal(dlg.current().lineComplete, false);

  // Typewriter reveals partial text
  dlg.tick(0.15, false);
  assert.ok(dlg.current().visibleText.length > 0);
  assert.ok(dlg.current().visibleText.length < lines[0].text.length);

  // First advance completes current line instead of skipping it
  assert.equal(dlg.advance(), 'completed_line');
  assert.equal(dlg.current().visibleText, lines[0].text);
  assert.equal(dlg.current().lineComplete, true);
  assert.equal(completedCount, 0);

  // Second advance moves to next speaker on opposite side
  assert.equal(dlg.advance(), 'next_line');
  assert.equal(dlg.current().speakerId, 'david');
  assert.equal(dlg.current().side, 'right');
  assert.equal(dlg.current().visibleText, '');

  // Reduced motion completes line immediately
  dlg.tick(0.016, true);
  assert.equal(dlg.current().lineComplete, true);

  // Final advance completes queue and fires callback once
  assert.equal(dlg.advance(), 'complete');
  assert.equal(dlg.current().active, false);
  assert.equal(completedCount, 1);

  // Skip finishes immediately and fires callback exactly once
  let skipDone = 0;
  dlg.start(lines, () => { skipDone += 1; });
  dlg.skip();
  dlg.skip();
  assert.equal(dlg.current().active, false);
  assert.equal(skipDone, 1);
}

// 2. Full 3-stage campaign flow: scroll -> dialogue -> play -> dialogue -> scroll -> next stage
{
  const flow = new CampaignFlow();
  assert.equal(TOTAL_STAGES, 3);
  assert.equal(flow.mode, 'title');

  assert.equal(flow.beginStage(1), 'intro_scroll');
  assert.equal(flow.currentScrollData().kind, 'intro');
  assert.equal(flow.currentScrollData().reference, '1 Samuel 17:20');

  assert.equal(flow.confirmIntroScroll(), 'intro_dialogue');
  assert.equal(flow.finishIntroDialogue(), 'playing');

  assert.equal(flow.reachStageGoal({ time: 42, defeated: 6, altars: 2 }), 'outro_dialogue');
  assert.equal(flow.finishOutroDialogue(), 'outro_scroll');
  assert.equal(flow.currentScrollData().kind, 'outro');
  assert.equal(flow.currentScrollData().stats.defeated, 6);

  // Stage 1 -> Stage 2
  assert.equal(flow.advanceAfterOutroScroll(), 'intro_scroll');
  assert.equal(flow.stageId, 2);
  flow.confirmIntroScroll();
  flow.finishIntroDialogue();
  flow.reachStageGoal({ time: 30, defeated: 5, altars: 1 });
  flow.finishOutroDialogue();

  // Stage 2 -> Stage 3
  assert.equal(flow.advanceAfterOutroScroll(), 'intro_scroll');
  assert.equal(flow.stageId, 3);
  flow.confirmIntroScroll();
  flow.finishIntroDialogue();
  flow.reachStageGoal({ time: 75, defeated: 9, altars: 2 });
  flow.finishOutroDialogue();
  assert.equal(flow.currentScrollData().isFinal, true);

  // Stage 3 -> campaign_complete (cycles cleanly back to Stage 1 intro scroll)
  assert.equal(flow.advanceAfterOutroScroll(), 'campaign_complete');
  assert.equal(flow.stageId, 1);
  assert.equal(flow.mode, 'intro_scroll');
}

// 3. Content integrity across all 3 stages & portraits
{
  for (const id of [1, 2, 3]) {
    assert.ok(STAGE_DIALOGUES[id]?.intro?.length >= 2, `stage ${id} intro dialogue`);
    assert.ok(STAGE_DIALOGUES[id]?.outro?.length >= 2, `stage ${id} outro dialogue`);
    assert.ok(STAGE_SCROLLS[id]?.intro?.verse && STAGE_SCROLLS[id]?.intro?.reference, `stage ${id} intro scroll`);
    assert.ok(STAGE_SCROLLS[id]?.outro?.verse && STAGE_SCROLLS[id]?.outro?.reference, `stage ${id} outro scroll`);
    for (const line of [...STAGE_DIALOGUES[id].intro, ...STAGE_DIALOGUES[id].outro]) {
      assert.ok(PORTRAIT_SVGS[line.speakerId], `portrait exists for ${line.speakerId}`);
    }
  }
}

console.log('NARRATIVE_TDD_OK: dialogue queue, typewriter, skip, 3-stage scroll flow, portraits & verses verified.');
