import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIGHT_QTE_BEATS,
  FIGHT_QTE_SANTA_MAX_HEARTS,
  computeFightQteCamera,
  createInitialFightQteState,
  getCurrentFightBeat,
  stepFightQte,
  submitFightQteKey,
  toFightQteHudSnapshot,
} from './fightQteRules';

test('Interactive QTE fight has 8 escalating beats with varied keys and multiple camera cuts', () => {
  assert.equal(FIGHT_QTE_BEATS.length, 8);
  const uniqueKeys = new Set(FIGHT_QTE_BEATS.map((b) => b.keyCode));
  const uniqueCameras = new Set(FIGHT_QTE_BEATS.map((b) => b.cameraAngle));
  assert.ok(uniqueKeys.size >= 6, `Expected varied keys across beats, got ${uniqueKeys.size}`);
  assert.ok(uniqueCameras.size >= 5, `Expected dynamic camera cuts, got ${uniqueCameras.size}`);
});

test('Correct QTE inputs across all 8 beats reduce Fox HP to 0 and complete victory via KO outro', () => {
  const state = createInitialFightQteState();
  assert.equal(state.phase, 'windup');
  assert.equal(state.santaHearts, FIGHT_QTE_SANTA_MAX_HEARTS);
  assert.equal(state.foxHp, 100);

  for (let round = 0; round < FIGHT_QTE_BEATS.length; round++) {
    const beat = getCurrentFightBeat(state);
    assert.equal(beat.id, round + 1);

    // Advance windup -> prompt
    const step1 = stepFightQte(state, beat.windupSec + 0.05);
    assert.equal(step1.promptActivated, true);
    assert.equal(state.phase, 'prompt');

    const hud = toFightQteHudSnapshot(state);
    assert.equal(hud.promptActive, true);
    assert.equal(hud.keyCode, beat.keyCode);
    assert.equal(hud.round, round + 1);

    // Press exact required key
    const input = submitFightQteKey(state, beat.keyCode);
    assert.equal(input.handled, true);
    assert.equal(input.success, true);
    assert.equal(input.wrongKey, false);
    assert.equal(state.phase, 'resolve_hit');

    // Advance resolve hold -> next beat or ko_outro
    stepFightQte(state, 0.7);
  }

  assert.equal(state.phase, 'ko_outro');
  assert.equal(state.foxHp, 0);
  assert.equal(state.santaHearts, FIGHT_QTE_SANTA_MAX_HEARTS);
  assert.equal(state.hitsLanded, 4);
  assert.equal(state.parriesLanded, 4);

  // Advance KO outro -> victoryCompleted
  let victory = false;
  for (let i = 0; i < 30; i++) {
    const res = stepFightQte(state, 0.1);
    if (res.victoryCompleted) {
      victory = true;
      break;
    }
  }
  assert.equal(victory, true, 'KO outro must signal victoryCompleted to enter credits');
});

test('Wrong key and missed timing window cost Santa hearts and trigger defeat at 0 hearts', () => {
  const state = createInitialFightQteState();

  // Round 1: wrong key press costs 1 heart
  stepFightQte(state, getCurrentFightBeat(state).windupSec + 0.05);
  const wrong = submitFightQteKey(state, 'KeyZ');
  assert.equal(wrong.handled, true);
  assert.equal(wrong.success, false);
  assert.equal(wrong.wrongKey, true);
  assert.equal(state.santaHearts, 2);
  stepFightQte(state, 0.8);

  // Round 2: timeout miss costs 1 heart
  const beat2 = getCurrentFightBeat(state);
  stepFightQte(state, beat2.windupSec + 0.05);
  const miss2 = stepFightQte(state, beat2.windowSec + 0.1);
  assert.equal(miss2.timedOutMiss, true);
  assert.equal(state.santaHearts, 1);
  stepFightQte(state, 0.8);

  // Round 3: final miss drops hearts to 0 and enters defeat state
  const beat3 = getCurrentFightBeat(state);
  stepFightQte(state, beat3.windupSec + 0.05);
  const miss3 = stepFightQte(state, beat3.windowSec + 0.1);
  assert.equal(miss3.defeatTriggered, true);
  assert.equal(state.santaHearts, 0);
  stepFightQte(state, 0.8);
  assert.equal(state.phase, 'defeat');
});

test('Camera cuts return finite distinct viewpoints across camera angles', () => {
  const state = createInitialFightQteState();
  const positions = new Set<string>();
  for (let i = 0; i < FIGHT_QTE_BEATS.length; i++) {
    state.beatIndex = i;
    state.cameraAngle = FIGHT_QTE_BEATS[i].cameraAngle;
    const cam = computeFightQteCamera(state, 1.25);
    assert.ok(Number.isFinite(cam.posX) && Number.isFinite(cam.posY) && Number.isFinite(cam.posZ));
    assert.ok(cam.fov >= 35 && cam.fov <= 55);
    positions.add(`${cam.posX.toFixed(1)},${cam.posY.toFixed(1)},${cam.posZ.toFixed(1)}`);
  }
  assert.ok(positions.size >= 5, 'Camera must physically cut between distinct viewpoints');
});
