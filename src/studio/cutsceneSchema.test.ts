import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_ASSET_CATALOG,
  buildDriveFileName,
  createDefaultCutsceneDocument,
  evaluateCutsceneAtTime,
  getAdjacentCameraKeyframe,
  moveCameraKeyframeTime,
  parseCutsceneJson,
  serializeCutscene,
  updateCutsceneDuration,
  type CutsceneDocument,
} from './cutsceneSchema';
import { computeCharacterPoseJoints } from './characterPose';

test('default cutscene document serializes and parses cleanly with full fidelity', () => {
  const doc = createDefaultCutsceneDocument();
  doc.sceneNumber = 7;
  doc.title = 'Побег из терема';
  doc.usageSlot = 'stage_2_intro';

  const json = serializeCutscene(doc);
  const restored = parseCutsceneJson(json);

  assert.equal(restored.sceneNumber, 7);
  assert.equal(restored.title, 'Побег из терема');
  assert.equal(restored.usageSlot, 'stage_2_intro');
  assert.equal(restored.entities.length, doc.entities.length);
  assert.equal(restored.cameraKeyframes.length, doc.cameraKeyframes.length);

  const fileName = buildDriveFileName(restored);
  assert.ok(fileName.startsWith('Cutscene_07_'));
  assert.ok(fileName.endsWith('_stage_2_intro.santa-scene.json'));

  assert.throws(() => parseCutsceneJson('{not json'), /JSON/);
  assert.throws(() => parseCutsceneJson('{"hello": 1}'), /отсутствуют/);
});

test('evaluateCutsceneAtTime interpolates entity transforms with shortest-arc yaw and handles cut easing', () => {
  const doc: CutsceneDocument = {
    ...createDefaultCutsceneDocument(),
    duration: 10,
    entities: [
      {
        id: 'hero',
        name: 'Дед Мороз',
        assetType: 'santa',
        position: { x: 0, y: 0, z: 0 },
        rotationY: 0,
        scale: 1,
        pose: 'neutral',
        animation: 'idle',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [
          {
            id: 'k1',
            time: 0,
            position: { x: 0, y: 0, z: 0 },
            rotationY: Math.PI - 0.1,
            scale: 1,
            pose: 'neutral',
            animation: 'walk',
            action: 'none',
            visible: true,
            easing: 'linear',
          },
          {
            id: 'k2',
            time: 4,
            position: { x: 8, y: 2, z: -4 },
            rotationY: -Math.PI + 0.1,
            scale: 2,
            pose: 'angry_fist',
            animation: 'sprint',
            action: 'point_forward',
            visible: true,
            easing: 'linear',
          },
        ],
      },
    ],
    cameraKeyframes: [
      {
        id: 'c1',
        time: 0,
        position: { x: 0, y: 3, z: 10 },
        target: { x: 0, y: 1, z: 0 },
        fov: 50,
        rollDeg: 0,
        shake: 0,
        attachToEntityId: null,
        attachOffset: { x: 0, y: 2, z: 5 },
        lookAtEntityId: null,
        lookAtOffsetY: 1.5,
        easing: 'linear',
        caption: 'Shot A',
        fxOverride: 'none',
      },
      {
        id: 'c2',
        time: 4,
        position: { x: 10, y: 6, z: 2 },
        target: { x: 2, y: 1, z: -2 },
        fov: 30,
        rollDeg: 10,
        shake: 0.5,
        attachToEntityId: null,
        attachOffset: { x: 0, y: 2, z: 5 },
        lookAtEntityId: null,
        lookAtOffsetY: 1.5,
        easing: 'cut',
        caption: 'Shot B',
        fxOverride: 'nvg',
      },
    ],
  };

  const mid = evaluateCutsceneAtTime(doc, 2);
  const hero = mid.entities.get('hero')!;
  assert.ok(Math.abs(hero.position.x - 4) < 1e-6);
  assert.ok(Math.abs(hero.position.y - 1) < 1e-6);
  assert.ok(Math.abs(hero.scale - 1.5) < 1e-6);
  // Shortest arc across +PI / -PI lands right at PI (not 0!)
  assert.ok(Math.abs(Math.abs(hero.rotationY) - Math.PI) < 1e-4);

  // Camera cut easing stays strictly on Shot A until t=4, then snaps to Shot B
  assert.equal(mid.camera.caption, 'Shot A');
  assert.equal(mid.camera.fov, 50);
  const atCut = evaluateCutsceneAtTime(doc, 4);
  assert.equal(atCut.camera.caption, 'Shot B');
  assert.equal(atCut.camera.fov, 30);
  assert.equal(atCut.camera.fxOverride, 'nvg');
});

test('attached camera tracks moving entity position and lookAt target cleanly', () => {
  const doc = createDefaultCutsceneDocument();
  const sampleAt12 = evaluateCutsceneAtTime(doc, 12);
  const santa = sampleAt12.entities.get('ent_santa')!;
  const fox = sampleAt12.entities.get('ent_fox')!;

  // Last keyframe attaches camera to Santa with offset (-0.8, 3.1, 5.8) and aims at Fox (+1.4 Y)
  assert.ok(Math.abs(sampleAt12.camera.position.x - (santa.position.x - 0.8)) < 1e-5);
  assert.ok(Math.abs(sampleAt12.camera.position.y - (santa.position.y + 3.1)) < 1e-5);
  assert.ok(Math.abs(sampleAt12.camera.position.z - (santa.position.z + 5.8)) < 1e-5);
  assert.ok(Math.abs(sampleAt12.camera.target.x - fox.position.x) < 1e-5);
  assert.ok(Math.abs(sampleAt12.camera.target.y - (fox.position.y + 1.4)) < 1e-5);
  assert.ok(Math.abs(sampleAt12.camera.target.z - fox.position.z) < 1e-5);
});

test('studio catalog exposes all characters, vehicles, buildings, champagne and heart pickups', () => {
  const types = new Set(STUDIO_ASSET_CATALOG.map((a) => a.type));
  for (const required of [
    'santa',
    'fox',
    'skier',
    'snowboarder',
    'snowman',
    'train',
    'red_suv',
    'village_warehouse',
    'winter_cabin',
    'champagne',
    'heart_pickup',
  ] as const) {
    assert.ok(types.has(required), `Missing required studio asset: ${required}`);
  }
});

test('updateCutsceneDuration scales or clamps keyframes and camera keyframe helpers move & navigate cleanly', () => {
  const doc = createDefaultCutsceneDocument(); // duration 12s, cam times: 0, 4.2, 6.2, 12

  // Stretch 12s -> 24s proportionally doubles every keyframe timestamp
  const stretched = updateCutsceneDuration(doc, 24, true);
  assert.equal(stretched.duration, 24);
  assert.equal(stretched.cameraKeyframes[1].time, 8.4);
  assert.equal(stretched.cameraKeyframes[3].time, 24);
  const fox = stretched.entities.find((e) => e.id === 'ent_fox')!;
  assert.equal(fox.keyframes[fox.keyframes.length - 1].time, 24);

  // Trim 12s -> 6s without scaling clamps out-of-range keyframes into [0, 6]
  const trimmed = updateCutsceneDuration(doc, 6, false);
  assert.equal(trimmed.duration, 6);
  assert.ok(trimmed.cameraKeyframes.every((ck) => ck.time <= 6));
  assert.equal(trimmed.cameraKeyframes[1].time, 4.2);

  // Moving cam_1 from 4.2s to 9.5s re-sorts keyframes past cam_2 (6.2s)
  const moved = moveCameraKeyframeTime(doc, 'cam_1', 9.5);
  assert.deepEqual(
    moved.cameraKeyframes.map((ck) => ck.id),
    ['cam_0', 'cam_2', 'cam_1', 'cam_3'],
  );
  assert.equal(moved.cameraKeyframes[2].time, 9.5);

  // Adjacent keyframe stepping wraps cleanly
  assert.equal(getAdjacentCameraKeyframe(doc, 0, 1)?.id, 'cam_1');
  assert.equal(getAdjacentCameraKeyframe(doc, 4.2, 1)?.id, 'cam_2');
  assert.equal(getAdjacentCameraKeyframe(doc, 12, 1)?.id, 'cam_0');
  assert.equal(getAdjacentCameraKeyframe(doc, 6.2, -1)?.id, 'cam_1');
  assert.equal(getAdjacentCameraKeyframe(doc, 0, -1)?.id, 'cam_3');
});

test('computeCharacterPoseJoints keeps guard head tilted forward and Fox arms forward (never twisted backwards)', () => {
  // Guard idle/dozing pose: head & torso nod gently forward (<= 0 on X for -Z-facing rigs), arms forward (> 0)
  const guard = computeCharacterPoseJoints('idle_guard', 'idle', 'none', 0);
  assert.ok(guard.headPitch <= 0, `Guard head should nod forward (<= 0), got ${guard.headPitch}`);
  assert.ok(guard.bodyPitch <= 0, `Guard body should not lean backward (<= 0), got ${guard.bodyPitch}`);
  assert.ok(guard.lArmX > 0 && guard.rArmX > 0, 'Guard arms should rest slightly forward (> 0)');

  // Defeat slump leans forward, never backwards
  const slump = computeCharacterPoseJoints('defeat_slump', 'none', 'none', 0);
  assert.ok(slump.bodyPitch < 0 && slump.headPitch < 0, 'Defeat slump must lean & nod forward');

  // Every active Fox/character pose & animation keeps arms forward/overhead (> 0), never twisted behind the back!
  const sneak = computeCharacterPoseJoints('sneak', 'sneak_walk', 'none', 0.2);
  assert.ok(sneak.bodyPitch < 0, 'Sneak leans forward');
  assert.ok(sneak.lArmX > 0 && sneak.rArmX > 0, 'Sneak arms stay forward');

  const sackSprint = computeCharacterPoseJoints('carry_sack', 'sprint', 'none', 0.5);
  assert.ok(sackSprint.bodyPitch < 0, 'Sprint with sack leans forward');
  assert.ok(sackSprint.lArmX > 1.2 && sackSprint.rArmX > 1.2, 'Sack-carrying arms hold forward straps');

  const climb = computeCharacterPoseJoints('neutral', 'climb', 'none', 0.3);
  assert.ok(climb.lArmX > 1.0 && climb.rArmX > 1.0, 'Climb reaches forward & upward');

  const point = computeCharacterPoseJoints('angry_fist', 'sprint', 'point_forward', 0.1);
  assert.ok(point.rArmX > 1.0, 'Point forward aims +X (forward -Z)');

  const grab = computeCharacterPoseJoints('sneak', 'none', 'grab_sack', 0.1);
  assert.ok(grab.lArmX > 1.0 && grab.rArmX > 1.0, 'Grab sack reaches forward');

  const flip = computeCharacterPoseJoints('neutral', 'somersault', 'none', 0.25);
  assert.ok(flip.bodyPitch < 0, 'Forward somersault rotates forward (< 0)');
});


