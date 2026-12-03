import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCatchCutscenePoses,
  computeFinaleCutscenePoses,
  computeLimbTipVector,
  computeTorsoUpVector,
  computeWorldLimbTipInRoot,
  rotateVecXYZ,
} from './poseConvention';
import { computeCharacterPoseJoints } from '../studio/characterPose';
import {
  ACTION_OPTIONS,
  ANIM_OPTIONS,
  POSE_OPTIONS,
} from '../studio/cutsceneSchema';
import {
  FIGHT_QTE_BEATS,
  computeFightQtePoses,
  createInitialFightQteState,
} from './fightQteRules';
import type { FightQtePhase } from './types';

test('rig convention ground truth: +rx swings -Y limb forward (-Z), +bodyRx leans torso backward (+Z)', () => {
  const armForward = computeLimbTipVector(Math.PI / 2, 0, 0);
  assert.ok(armForward.z < -0.99, `Expected arm at +PI/2 to point forward (-Z), got z=${armForward.z}`);

  const armBackward = computeLimbTipVector(-Math.PI / 2, 0, 0);
  assert.ok(armBackward.z > 0.99, `Expected arm at -PI/2 to point backward (+Z), got z=${armBackward.z}`);

  const leftOut = computeLimbTipVector(0.5, 0, -0.6);
  assert.ok(leftOut.x < -0.5, `Left arm with negative rz must abduct outward (-X), got x=${leftOut.x}`);

  const rightOut = computeLimbTipVector(0.5, 0, 0.6);
  assert.ok(rightOut.x > 0.5, `Right arm with positive rz must abduct outward (+X), got x=${rightOut.x}`);

  const leanForward = computeTorsoUpVector(-0.3);
  assert.ok(leanForward.z < -0.25, `Negative bodyRotX must lean forward (-Z), got z=${leanForward.z}`);

  const leanBack = computeTorsoUpVector(1.15);
  assert.ok(leanBack.z > 0.85, `Positive bodyRotX must lean backward (+Z), got z=${leanBack.z}`);
});

test('Catch cutscene: Santa dives with forward-reaching arms and Fox throws paws up/forward & outward', () => {
  for (const t of [0.2, 0.8, 1.4, 1.8]) {
    const { santa, fox } = computeCatchCutscenePoses(t);
    const sL = computeLimbTipVector(santa.leftArmX, santa.leftArmY, santa.leftArmZ);
    const sR = computeLimbTipVector(santa.rightArmX, santa.rightArmY, santa.rightArmZ);
    assert.ok(sL.z < -0.7 && sR.z < -0.7, `Catch t=${t}: Santa dive arms must reach forward (-Z), got z=${sL.z}, ${sR.z}`);
    assert.ok(sL.x < 0 && sR.x > 0, `Catch t=${t}: Santa arms must flare outward, got x=${sL.x}, ${sR.x}`);

    const fL = computeLimbTipVector(fox.leftArmX, fox.leftArmY, fox.leftArmZ);
    const fR = computeLimbTipVector(fox.rightArmX, fox.rightArmY, fox.rightArmZ);
    assert.ok(fL.z < -0.7 && fR.z < -0.7, `Catch t=${t}: Fox arms must reach forward (-Z), got z=${fL.z}, ${fR.z}`);
    assert.ok(fL.x < -0.2 && fR.x > 0.2, `Catch t=${t}: Fox paws must abduct outward, got x=${fL.x}, ${fR.x}`);
  }

  // Tumble phase (t > 1.9): arms stay forward/overhead, never twisted behind the spine
  for (const t of [2.1, 2.6, 3.1]) {
    const { santa, fox } = computeCatchCutscenePoses(t);
    for (const [label, p] of [['santa', santa], ['fox', fox]] as const) {
      const l = computeLimbTipVector(p.leftArmX, p.leftArmY, p.leftArmZ);
      const r = computeLimbTipVector(p.rightArmX, p.rightArmY, p.rightArmZ);
      assert.ok(l.z < -0.4 && r.z < -0.4, `Tumble ${label} t=${t}: arms must not twist backward, got z=${l.z}, ${r.z}`);
    }
  }
});

test('Finale Act 0 (Melt & Emerge): both Santa and Fox raise forward combat guard arms', () => {
  for (const [t, minForward] of [[2.6, -0.25], [3.2, -0.75], [3.8, -0.88]] as const) {
    const { santa, fox } = computeFinaleCutscenePoses(t, t);
    for (const [label, p] of [['santa', santa], ['fox', fox]] as const) {
      const l = computeLimbTipVector(p.leftArmX, p.leftArmY, p.leftArmZ);
      const r = computeLimbTipVector(p.rightArmX, p.rightArmY, p.rightArmZ);
      assert.ok(l.z < minForward && r.z < minForward, `Melt ${label} t=${t}: guard arms must point forward (-Z < ${minForward}), got z=${l.z}, ${r.z}`);
      assert.ok(l.x < 0 && r.x > 0, `Melt ${label} t=${t}: guard arms must abduct outward, got x=${l.x}, ${r.x}`);
    }
  }
});

test('Finale Act 1 (Matrix Bullet-Time): Santa leans strictly BACKWARD and Fox kicks strictly FORWARD', () => {
  for (const t of [5.8, 6.5, 8.0, 9.2]) {
    const { santa, fox } = computeFinaleCutscenePoses(t, t);

    // Santa leans BACKWARD (+Z) like Neo!
    const santaSpine = computeTorsoUpVector(santa.bodyRotX, santa.bodyRotZ);
    assert.ok(santaSpine.z > 0.75, `Matrix t=${t}: Santa must lean BACKWARD (+Z), got spine.z=${santaSpine.z}`);

    // Santa's arms stay forward/upward in BOTH torso-local and root-local space (never behind spine!)
    const sLWorld = computeWorldLimbTipInRoot(santa.bodyRotX, santa.bodyRotZ, santa.leftArmX, 0, santa.leftArmZ);
    const sRWorld = computeWorldLimbTipInRoot(santa.bodyRotX, santa.bodyRotZ, santa.rightArmX, 0, santa.rightArmZ);
    assert.ok(santa.leftArmX > 0 && santa.rightArmX > 0, `Matrix t=${t}: Santa shoulder rx must be positive`);
    assert.ok(sLWorld.z < -0.4 && sRWorld.z < -0.4, `Matrix t=${t}: Santa arms in root space must stay in front (-Z), got z=${sLWorld.z}, ${sRWorld.z}`);
    assert.ok(sLWorld.x < -0.5 && sRWorld.x > 0.5, `Matrix t=${t}: Santa Matrix arms must flare outward`);

    // Fox's flying kick leg aims strictly HORIZONTALLY FORWARD (-Z) toward Santa!
    const foxKickWorld = computeWorldLimbTipInRoot(fox.bodyRotX, fox.bodyRotZ, fox.leftLegX, 0, 0);
    assert.ok(foxKickWorld.z < -0.95, `Matrix t=${t}: Fox flying kick must aim straight forward (-Z), got z=${foxKickWorld.z}`);
    const fL = computeLimbTipVector(fox.leftArmX, fox.leftArmY, fox.leftArmZ);
    const fR = computeLimbTipVector(fox.rightArmX, fox.rightArmY, fox.rightArmZ);
    assert.ok(fL.z < -0.3 && fR.z < -0.2, `Matrix t=${t}: Fox guard arms must stay forward (-Z), got z=${fL.z}, ${fR.z}`);
  }
});

test('Finale Act 2 (Retro-JP Kung-Fu): Crane knee, tiger claws, chop flurry & final clash ALL reach FORWARD', () => {
  // Crane & Tiger stances (t = 10.2 .. 11.6)
  for (const t of [10.4, 11.0, 11.5]) {
    const { santa, fox } = computeFinaleCutscenePoses(t, t);
    const santaKnee = computeLimbTipVector(santa.leftLegX, 0, 0);
    assert.ok(santaKnee.z < -0.85, `Crane t=${t}: Santa raised crane leg must point forward (-Z), got z=${santaKnee.z}`);

    for (const [label, p] of [['santa', santa], ['fox', fox]] as const) {
      const l = computeLimbTipVector(p.leftArmX, p.leftArmY, p.leftArmZ);
      const r = computeLimbTipVector(p.rightArmX, p.rightArmY, p.rightArmZ);
      assert.ok(l.z < -0.4 && r.z < -0.4, `Stance ${label} t=${t}: arms must reach forward (-Z), got z=${l.z}, ${r.z}`);
      assert.ok(l.x < 0 && r.x > 0, `Stance ${label} t=${t}: arms must abduct outward, got x=${l.x}, ${r.x}`);
    }
  }

  // Karate chop flurry (t = 12.2 .. 15.6) across many high-frequency phase samples
  for (let i = 0; i < 20; i++) {
    const t = 12.2 + i * 0.17;
    const { santa, fox } = computeFinaleCutscenePoses(t, t);
    for (const [label, p] of [['santa', santa], ['fox', fox]] as const) {
      const l = computeLimbTipVector(p.leftArmX, p.leftArmY, p.leftArmZ);
      const r = computeLimbTipVector(p.rightArmX, p.rightArmY, p.rightArmZ);
      assert.ok(l.z < -0.6 && r.z < -0.6, `Flurry ${label} t=${t.toFixed(2)}: chops must stay forward (-Z), got z=${l.z}, ${r.z}`);
    }
  }

  // Final mid-air clash freeze-frame (t = 16.2 .. 17.2)
  for (const t of [16.2, 16.8, 17.2]) {
    const { santa, fox } = computeFinaleCutscenePoses(t, t);
    const santaPunch = computeLimbTipVector(santa.rightArmX, santa.rightArmY, santa.rightArmZ);
    const foxPunch = computeLimbTipVector(fox.leftArmX, fox.leftArmY, fox.leftArmZ);
    assert.ok(santaPunch.z < -0.9, `Clash t=${t}: Santa lead fist must punch forward (-Z), got z=${santaPunch.z}`);
    assert.ok(foxPunch.z < -0.9, `Clash t=${t}: Fox lead claw must punch forward (-Z), got z=${foxPunch.z}`);
    assert.ok(computeLimbTipVector(santa.leftLegX, 0, 0).z < -0.7, 'Santa lead knee must be forward');
    assert.ok(computeLimbTipVector(fox.rightLegX, 0, 0).z < -0.7, 'Fox lead knee must be forward');
  }
});

test('Cutscene Studio exhaustive audit: NO pose × anim × action combination ever flips arms backward past overhead or twists behind spine', () => {
  const sampleTimes = [0, 0.15, 0.4, 0.85, 1.35, 2.1];
  const nonBackswingAnims = new Set(['none', 'idle', 'jump', 'somersault', 'climb', 'celebrate']);

  for (const poseOpt of POSE_OPTIONS) {
    for (const animOpt of ANIM_OPTIONS) {
      for (const actionOpt of ACTION_OPTIONS) {
        for (const t of sampleTimes) {
          const j = computeCharacterPoseJoints(poseOpt.id, animOpt.id, actionOpt.id, t);
          const tag = `${poseOpt.id}/${animOpt.id}/${actionOpt.id}@${t}`;

          // 1. NEVER wrap past vertical overhead (> 2.85 rad flips behind the head into +Z!)
          assert.ok(
            j.lArmX <= 2.85 && j.rArmX <= 2.85,
            `${tag}: arm wrapped past overhead behind head! lArmX=${j.lArmX}, rArmX=${j.rArmX}`,
          );
          // 2. NEVER twist backward beyond natural stride backswing (-0.88 rad)
          assert.ok(
            j.lArmX >= -0.88 && j.rArmX >= -0.88,
            `${tag}: arm twisted unnaturally backward! lArmX=${j.lArmX}, rArmX=${j.rArmX}`,
          );
          // 3. For non-locomotion animations (idle/none/jump/climb/celebrate), arms NEVER go negative!
          if (nonBackswingAnims.has(animOpt.id)) {
            assert.ok(
              j.lArmX >= -0.02 && j.rArmX >= -0.02,
              `${tag}: static/jump/climb/celebrate arm went negative (${j.lArmX}, ${j.rArmX})`,
            );
          }
        }
      }
    }
  }
});

test('Alpine Skier (+Z facing) arm orientation places hand forward (+Z) of shoulder', () => {
  // Skier faces +Z; arm hangs along (0, -1, 0) with rx = -0.78 -> bottom/hand reaches toward +Z!
  const handDir = rotateVecXYZ({ x: 0, y: -1, z: 0 }, -0.78, 0, 0.16);
  assert.ok(handDir.z > 0.65, `Expected +Z-facing skier hand to reach forward (+Z), got z=${handDir.z}`);
});

test('Interactive QTE Boss Fight exhaustive pose audit: NO Santa or Fox arm ever twists backward behind spine', () => {
  const phases: FightQtePhase[] = ['windup', 'prompt', 'resolve_hit', 'resolve_miss', 'ko_outro', 'defeat'];
  const state = createInitialFightQteState();

  for (let beatIdx = 0; beatIdx < FIGHT_QTE_BEATS.length; beatIdx++) {
    state.beatIndex = beatIdx;
    state.cameraAngle = FIGHT_QTE_BEATS[beatIdx].cameraAngle;

    for (const phase of phases) {
      state.phase = phase;
      state.beatTimer = 0.35;
      state.koTimer = 0.7;

      const scene = computeFightQtePoses(state, 1.4);
      for (const [label, pose] of [
        ['santa', scene.santaPose],
        ['fox', scene.foxPose],
      ] as const) {
        const tag = `QTE beat#${beatIdx + 1}/${phase}/${label}`;
        // Positive shoulder rx keeps arms strictly in front (-Z), never wrapped past overhead (> 2.85) or backward (< 0)
        assert.ok(
          pose.leftArmX >= 0.4 && pose.leftArmX <= 2.75 && pose.rightArmX >= 0.4 && pose.rightArmX <= 2.75,
          `${tag}: shoulder rx out of forward combat bounds (L=${pose.leftArmX}, R=${pose.rightArmX})`,
        );
        const lTip = computeLimbTipVector(pose.leftArmX, pose.leftArmY, pose.leftArmZ);
        const rTip = computeLimbTipVector(pose.rightArmX, pose.rightArmY, pose.rightArmZ);
        assert.ok(
          lTip.z < -0.35 && rTip.z < -0.35,
          `${tag}: arms must point forward (-Z), got lTip.z=${lTip.z}, rTip.z=${rTip.z}`,
        );
        assert.ok(
          lTip.x <= 0.05 && rTip.x >= -0.05,
          `${tag}: arms must abduct outward, got lTip.x=${lTip.x}, rTip.x=${rTip.x}`,
        );
      }
    }
  }
});

