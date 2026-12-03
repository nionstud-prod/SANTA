import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SNOWBALL_BASE_RADIUS,
  SNOWBALL_CEILING_HEIGHT,
  SNOWBALL_FLOOR_EDGE_X,
  SNOWBALL_GOAL_DISTANCE,
  SNOWBALL_MAX_RADIUS,
  SNOWBALL_MAX_SPEED,
  SNOWBALL_START_SPEED,
  SNOWBALL_WALL_BOW_X,
  computeCeilingWaveY,
  computeSnowballCrossSectionPose,
  computeSnowballSpeed,
  createInitialSnowballState,
  estimateSnowballDescentDurationSeconds,
  findSnowballSectionAt,
  generateSnowballCourse,
  isSnowballCollectibleTarget,
  sampleSnowballWallPoint,
  steerSnowball,
  stepSnowballSimulation,
} from './snowballRules';
import {
  isStage2Unlocked,
  loadStageBestScore,
  saveStageBestScore,
  unlockStage2,
  type StorageLike,
} from './campaignStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('Stage 2 descent speed rises monotonically and total run duration lands within 60–75 seconds', () => {
  const vStart = computeSnowballSpeed(0);
  const vMid = computeSnowballSpeed(SNOWBALL_GOAL_DISTANCE * 0.5);
  const vEnd = computeSnowballSpeed(SNOWBALL_GOAL_DISTANCE);

  assert.equal(vStart, SNOWBALL_START_SPEED);
  assert.ok(vMid > vStart && vEnd > vMid, 'Speed must accelerate continuously downhill');
  assert.equal(vEnd, SNOWBALL_MAX_SPEED);

  const durationSec = estimateSnowballDescentDurationSeconds();
  assert.ok(
    durationSec >= 60 && durationSec <= 75,
    `Expected Stage 2 descent duration in [60, 75]s, got ${durationSec.toFixed(2)}s`,
  );
});

test('Concave half-pipe wall profile curves smoothly outward from floor edge to ceiling edge', () => {
  const bottom = sampleSnowballWallPoint(1, 0);
  const mid = sampleSnowballWallPoint(1, Math.PI * 0.5);
  const top = sampleSnowballWallPoint(1, Math.PI);

  // Flush at floor edge (theta=0) with straight-up normal
  assert.ok(Math.abs(bottom.x - SNOWBALL_FLOOR_EDGE_X) < 1e-6);
  assert.ok(Math.abs(bottom.y) < 1e-6);
  assert.ok(bottom.ny > 0.99);

  // Bows OUTWARD (concave C-shape) at mid height with inward normal pointing left (-X)
  assert.ok(
    Math.abs(mid.x - (SNOWBALL_FLOOR_EDGE_X + SNOWBALL_WALL_BOW_X)) < 1e-6,
    `Mid wall must bow outward to concave belly, got x=${mid.x}`,
  );
  assert.ok(Math.abs(mid.y - SNOWBALL_CEILING_HEIGHT * 0.5) < 1e-6);
  assert.ok(mid.nx < -0.99, `Right concave wall mid inward normal must point left, got nx=${mid.nx}`);

  // Flush at ceiling edge (theta=PI) with straight-down normal
  assert.ok(Math.abs(top.x - SNOWBALL_FLOOR_EDGE_X) < 1e-6);
  assert.ok(Math.abs(top.y - SNOWBALL_CEILING_HEIGHT) < 1e-6);
  assert.ok(top.ny < -0.99);
});

test('Cross-section pose smoothly climbs concave side walls and transitions to 3-lane upside-down ceiling', () => {
  const floorCenter = computeSnowballCrossSectionPose(0, 0, SNOWBALL_BASE_RADIUS);
  assert.equal(floorCenter.x, 0);
  assert.equal(floorCenter.y, SNOWBALL_BASE_RADIUS);
  assert.equal(floorCenter.ny, 1);

  const rightWall = computeSnowballCrossSectionPose(2, 0, SNOWBALL_BASE_RADIUS);
  assert.ok(rightWall.x > 5.0, `Expected right curved wall x > 5, got ${rightWall.x}`);
  assert.ok(rightWall.y > 3.0, `Expected right curved wall elevated y > 3.0, got ${rightWall.y}`);
  assert.ok(rightWall.nx < -0.85, `Expected inward wall normal pointing left, got ${rightWall.nx}`);

  const ceilCenter = computeSnowballCrossSectionPose(0, 1, SNOWBALL_BASE_RADIUS);
  assert.ok(
    ceilCenter.y > SNOWBALL_CEILING_HEIGHT - SNOWBALL_BASE_RADIUS - 0.1,
    `Expected snowball hanging cleanly on ceiling, got y=${ceilCenter.y}`,
  );
  assert.ok(ceilCenter.ny < -0.9, `Expected downward ceiling normal, got ${ceilCenter.ny}`);
});

test('Generated Stage 2 course has ZERO snowflakes, side-slope obstacles, and skiers/snowboarders/bears/moose', () => {
  const course = generateSnowballCourse(4242);
  const kinds = new Set(course.sections.map((s) => s.kind));
  assert.equal(kinds.has('floor_with_walls'), true);
  assert.equal(kinds.has('cliff_gap'), true);
  assert.equal(kinds.has('wall_only_left'), true);
  assert.equal(kinds.has('wall_only_right'), true);
  assert.equal(kinds.has('ceiling_arch'), true);

  // Zero snowflakes in Stage 2!
  assert.equal(course.pickups.length, 0, 'Stage 2 must not spawn snowflakes');

  const skierCount = course.hazards.filter((h) => h.kind === 'skier' || h.kind === 'snowboarder').length;
  const bearCount = course.hazards.filter((h) => h.kind === 'bear').length;
  const mooseCount = course.hazards.filter((h) => h.kind === 'moose').length;
  const sideWallDeadlyCount = course.hazards.filter(
    (h) =>
      (h.surface === 'left_wall' || h.surface === 'right_wall') &&
      (h.kind === 'pine_tree' || h.kind === 'rock_cliff'),
  ).length;
  const deadlyCount = course.hazards.filter(
    (h) => h.kind === 'pine_tree' || h.kind === 'rock_cliff' || h.kind === 'icicle_pillar',
  ).length;

  assert.ok(skierCount >= 12, `Expected skiers & snowboarders, got ${skierCount}`);
  assert.ok(bearCount >= 4, `Expected multiple bears to collect, got ${bearCount}`);
  assert.ok(mooseCount >= 4, `Expected multiple moose to collect, got ${mooseCount}`);
  assert.ok(
    sideWallDeadlyCount >= 10,
    `Expected obstacles mounted on curved side slopes, got ${sideWallDeadlyCount}`,
  );
  assert.ok(deadlyCount >= 30, `Expected pine trees, rocks, and ceiling icicles, got ${deadlyCount}`);
});

test('Skiers, bears, and moose stick onto the snowball, award bonus score, and charge Time Rewind', () => {
  const sim = createInitialSnowballState(123);
  sim.hazards = [
    {
      id: 991,
      kind: 'skier',
      dist: 1.0,
      surface: 'floor',
      slot: 0,
      liveSlot: 0,
      crossVel: 0,
      originSide: -1,
      consumed: false,
    },
    {
      id: 992,
      kind: 'bear',
      dist: 5.0,
      surface: 'floor',
      slot: 0,
      liveSlot: 0,
      crossVel: 0,
      originSide: 1,
      consumed: false,
    },
    {
      id: 993,
      kind: 'moose',
      dist: 9.0,
      surface: 'floor',
      slot: 0,
      liveSlot: 0,
      crossVel: 0,
      originSide: -1,
      consumed: false,
    },
  ];
  sim.pickups = [];

  const stuckKinds: string[] = [];
  for (let i = 0; i < 16; i++) {
    const res = stepSnowballSimulation(sim, 0.04, true);
    if (res.stuckSkier) stuckKinds.push(res.stuckSkier.kind);
  }

  assert.deepEqual(stuckKinds, ['skier', 'bear', 'moose']);
  assert.deepEqual(
    sim.attachedSkiers.map((a) => a.kind),
    ['skier', 'bear', 'moose'],
  );
  assert.deepEqual(sim.collectedHistory, ['skier', 'bear', 'moose']);
  assert.equal(sim.attachedSkiers.length, 3);
  assert.equal(sim.stuckTotal, 3);
  assert.equal(sim.crashed, false);
  assert.equal(sim.hearts, 1);
  assert.ok(sim.rewindEnergy >= 0.75, `Collecting targets should charge rewind, got ${sim.rewindEnergy}`);
  assert.ok(sim.radius <= SNOWBALL_MAX_RADIUS, 'Snowball radius stays capped to preserve forward visibility');
});

test('Stage 2 transition zones (floor<->wall and wall<->ceiling) have ZERO deadly obstacles, and ceiling road is non-flat', () => {
  const course = generateSnowballCourse(2026);
  const boundaries: number[] = [];
  for (let i = 0; i < course.sections.length - 1; i++) {
    const a = course.sections[i];
    const b = course.sections[i + 1];
    if (
      a.kind === 'wall_only_left' ||
      a.kind === 'wall_only_right' ||
      a.kind === 'ceiling_arch' ||
      b.kind === 'wall_only_left' ||
      b.kind === 'wall_only_right' ||
      b.kind === 'ceiling_arch'
    ) {
      boundaries.push(a.endDist);
    }
  }
  assert.ok(boundaries.length >= 4, 'Expected multiple wall/ceiling transition boundaries');

  for (const h of course.hazards) {
    if (isSnowballCollectibleTarget(h.kind)) continue;
    for (const bDist of boundaries) {
      assert.ok(
        Math.abs(h.dist - bDist) >= 35.9,
        `Deadly obstacle ${h.kind} at dist=${h.dist.toFixed(1)} is too close to wall/ceiling transition at ${bDist}!`,
      );
    }
  }

  // Verify ceiling_arch has genuine non-flat rolling waves while blending smoothly to 0 at endpoints
  const ceilSec = course.sections.find((s) => s.kind === 'ceiling_arch')!;
  assert.equal(computeCeilingWaveY(ceilSec.startDist, course.sections), 0);
  assert.equal(computeCeilingWaveY(ceilSec.endDist, course.sections), 0);
  let minWave = Infinity;
  let maxWave = -Infinity;
  for (let d = ceilSec.startDist; d <= ceilSec.endDist; d += 2) {
    const w = computeCeilingWaveY(d, course.sections);
    if (w < minWave) minWave = w;
    if (w > maxWave) maxWave = w;
  }
  assert.ok(maxWave - minWave > 2.2, `Expected non-flat rolling ceiling wave span > 2.2m, got ${(maxWave - minWave).toFixed(2)}m`);

  // Transverse arch dome lift makes center ceiling clearly higher than outer lanes (non-flat cross-section!)
  const cMid = computeSnowballCrossSectionPose(0, 1, SNOWBALL_BASE_RADIUS, 0);
  const cEdge = computeSnowballCrossSectionPose(1, 1, SNOWBALL_BASE_RADIUS, 0);
  assert.ok(cMid.y - cEdge.y > 0.35, `Expected arched non-flat ceiling dome lift, got diff=${(cMid.y - cEdge.y).toFixed(2)}m`);
});

test('Deadly tree hit offers last-life Time Rewind freeze when charged, or launches Santa & Fox far away on crash', () => {
  const simFreeze = createInitialSnowballState(77);
  simFreeze.rewindEnergy = 0.6;
  simFreeze.hazards = [
    {
      id: 500,
      kind: 'pine_tree',
      dist: 1.0,
      surface: 'floor',
      slot: 0,
      liveSlot: 0,
      crossVel: 0,
      originSide: 1,
      consumed: false,
    },
  ];
  const freezeRes = stepSnowballSimulation(simFreeze, 0.04, true);
  assert.equal(freezeRes.triggerLastLifeFreeze, true);
  assert.equal(simFreeze.crashed, false);

  // Without rewind energy: crashes and launches Santa & Fox far away!
  const simCrash = createInitialSnowballState(77);
  simCrash.rewindEnergy = 0;
  simCrash.hazards = [
    {
      id: 501,
      kind: 'rock_cliff',
      dist: 1.0,
      surface: 'floor',
      slot: 0,
      liveSlot: 0,
      crossVel: 0,
      originSide: 1,
      consumed: false,
    },
  ];
  const crashRes = stepSnowballSimulation(simCrash, 0.04, true);
  assert.equal(crashRes.crashedNow, true);
  assert.equal(simCrash.crashed, true);
  assert.equal(simCrash.hearts, 0);
  assert.ok(simCrash.santaLaunch !== null && simCrash.foxLaunch !== null);

  // Step flight physics for 1.5s and verify Santa & Fox fly very far forward!
  for (let i = 0; i < 60; i++) {
    stepSnowballSimulation(simCrash, 0.025, false);
  }
  assert.ok(
    simCrash.santaLaunch!.z < -35 && simCrash.foxLaunch!.z < -35,
    `Expected Santa & Fox to fly far away (z < -35), got santa=${simCrash.santaLaunch!.z.toFixed(1)}, fox=${simCrash.foxLaunch!.z.toFixed(1)}`,
  );
});

test('Steering clamps to 5 slots on floor+walls, 2 wall slots on wall_only, and 3 lanes on ceiling', () => {
  const sim = createInitialSnowballState(303);
  sim.hazards = [];

  // On floor_with_walls: can steer out to curved walls (-2 and +2)
  assert.equal(steerSnowball(sim, 1), true);
  assert.equal(steerSnowball(sim, 1), true);
  assert.equal(sim.targetSlot, 2);
  assert.equal(steerSnowball(sim, 1), false);

  // On wall_only_right: 2 navigable lanes (+1 lower slope and +2 mid-high concave wall)
  const rightWallSec = sim.sections.find((s) => s.kind === 'wall_only_right')!;
  sim.distance = rightWallSec.startDist + 10;
  sim.targetSlot = 1;
  assert.equal(findSnowballSectionAt(sim.sections, sim.distance).kind, 'wall_only_right');
  assert.equal(steerSnowball(sim, 1), true);
  assert.equal(sim.targetSlot, 2);
  assert.equal(steerSnowball(sim, 1), false);
  assert.equal(steerSnowball(sim, -1), true);
  assert.equal(sim.targetSlot, 1);
  assert.equal(steerSnowball(sim, -1), false);

  // On ceiling_arch: clamped to 3 ceiling lanes (-1, 0, +1)
  const ceilSec = sim.sections.find((s) => s.kind === 'ceiling_arch')!;
  sim.distance = ceilSec.startDist + 10;
  sim.targetSlot = 0;
  assert.equal(findSnowballSectionAt(sim.sections, sim.distance).kind, 'ceiling_arch');
  assert.equal(steerSnowball(sim, -1), true);
  assert.equal(sim.targetSlot, -1);
  assert.equal(steerSnowball(sim, -1), false);
});

test('Stage 2 unlock and per-stage best scores persist cleanly in campaignStorage', () => {
  const store = createMemoryStorage();
  assert.equal(isStage2Unlocked(store), false);
  unlockStage2(store);
  assert.equal(isStage2Unlocked(store), true);

  assert.equal(loadStageBestScore(2, store), 0);
  assert.equal(saveStageBestScore(2, 4200, store), 4200);
  assert.equal(saveStageBestScore(2, 1800, store), 4200);
  assert.equal(loadStageBestScore(2, store), 4200);
});
