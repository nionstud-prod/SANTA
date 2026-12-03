import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_SCENARIO_STEPS,
  detectActiveScenarioStepId,
  getAdjacentScenarioStep,
  getScenarioStepById,
  getScenarioSummaryStats,
  resolveScenarioWithCustomSlots,
} from './gameScenario';
import { createDefaultCutsceneDocument } from './cutsceneSchema';

test('GAME_SCENARIO_STEPS defines exact 8-step chronological campaign order including fight_qte', () => {
  const ids = GAME_SCENARIO_STEPS.map((s) => s.id);
  assert.deepEqual(ids, [
    'opening',
    'stage_1',
    'pre_turbo',
    'catch_snowball',
    'stage_2',
    'finale_fight',
    'fight_qte',
    'credits',
  ]);

  // Verify sequential numbering 1..8 and nextStepId chain integrity
  GAME_SCENARIO_STEPS.forEach((step, idx) => {
    assert.equal(step.order, idx + 1);
    const expectedNext = idx < GAME_SCENARIO_STEPS.length - 1 ? GAME_SCENARIO_STEPS[idx + 1].id : null;
    assert.equal(step.nextStepId, expectedNext);
  });
});

test('getScenarioStepById and getAdjacentScenarioStep navigate cleanly', () => {
  const s2 = getScenarioStepById('stage_2');
  assert.ok(s2);
  assert.equal(s2.stage, 2);
  assert.equal(s2.kind, 'gameplay');

  const qte = getScenarioStepById('fight_qte');
  assert.ok(qte);
  assert.equal(qte.order, 7);
  assert.equal(qte.nextStepId, 'credits');

  assert.equal(getAdjacentScenarioStep('opening', -1), null);
  assert.equal(getAdjacentScenarioStep('opening', 1)?.id, 'stage_1');
  assert.equal(getAdjacentScenarioStep('stage_2', -1)?.id, 'catch_snowball');
  assert.equal(getAdjacentScenarioStep('stage_2', 1)?.id, 'finale_fight');
  assert.equal(getAdjacentScenarioStep('finale_fight', 1)?.id, 'fight_qte');
  assert.equal(getAdjacentScenarioStep('fight_qte', 1)?.id, 'credits');
  assert.equal(getAdjacentScenarioStep('credits', 1), null);
});

test('resolveScenarioWithCustomSlots binds Studio custom scenes to matching scenario steps', () => {
  const customOpening = {
    ...createDefaultCutsceneDocument(),
    sceneNumber: 12,
    title: 'Кастомное вступление',
    usageSlot: 'opening' as const,
  };
  const customFinale = {
    ...createDefaultCutsceneDocument(),
    sceneNumber: 99,
    title: 'Альтернативный финал',
    usageSlot: 'victory' as const,
  };

  const resolved = resolveScenarioWithCustomSlots([customOpening, customFinale]);
  assert.equal(resolved.find((s) => s.id === 'opening')?.customCutscene?.title, 'Кастомное вступление');
  assert.equal(resolved.find((s) => s.id === 'finale_fight')?.customCutscene?.title, 'Альтернативный финал');
  assert.equal(resolved.find((s) => s.id === 'stage_1')?.customCutscene, null);
  assert.equal(resolved.find((s) => s.id === 'stage_2')?.customCutscene, null);
});

test('detectActiveScenarioStepId maps live HudSnapshot states accurately including fight_qte', () => {
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'title',
      stage: 1,
      cutsceneKind: 'opening',
      foxPanicCutsceneActive: false,
    }),
    null,
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'cutscene',
      stage: 1,
      cutsceneKind: 'opening',
      foxPanicCutsceneActive: false,
    }),
    'opening',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'playing',
      stage: 1,
      cutsceneKind: 'opening',
      foxPanicCutsceneActive: false,
    }),
    'stage_1',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'playing',
      stage: 1,
      cutsceneKind: 'opening',
      foxPanicCutsceneActive: true,
    }),
    'pre_turbo',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'cutscene',
      stage: 2,
      cutsceneKind: 'catch_snowball',
      foxPanicCutsceneActive: false,
    }),
    'catch_snowball',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'playing',
      stage: 2,
      cutsceneKind: 'catch_snowball',
      foxPanicCutsceneActive: false,
    }),
    'stage_2',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'cutscene',
      stage: 2,
      cutsceneKind: 'finale_fight',
      foxPanicCutsceneActive: false,
    }),
    'finale_fight',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'fight_qte',
      stage: 2,
      cutsceneKind: 'finale_fight',
      foxPanicCutsceneActive: false,
    }),
    'fight_qte',
  );
  assert.equal(
    detectActiveScenarioStepId({
      phase: 'credits',
      stage: 2,
      cutsceneKind: 'finale_fight',
      foxPanicCutsceneActive: false,
    }),
    'credits',
  );
});

test('getScenarioSummaryStats counts levels and cutscenes accurately', () => {
  const stats = getScenarioSummaryStats();
  assert.equal(stats.totalSteps, 8);
  assert.equal(stats.gameplayLevels, 3);
  assert.equal(stats.cutscenes, 4);
});
