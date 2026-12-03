import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOUBLE_JUMP_FLIP_DURATION,
  DOUBLE_JUMP_VELOCITY,
  FOX_BROWN_TURBO_THRESHOLD,
  JUMP_VELOCITY,
  LANE_WIDTH,
  MAX_HEARTS,
  MAX_HEART_PICKUPS_PER_STAGE,
  RAMP_LAUNCH_VELOCITY,
  RAMP_PEAK_Y,
  REWIND_COINS_TO_FULL,
  REWIND_MIN_ACTIVATION,
  WALL_RUN_HEIGHT,
  WALL_RUN_MIN_JUMP_Y,
  WALL_RUN_X_OFFSET,
  advanceRunDistance,
  applyCoinPickup,
  applyHeartPickup,
  applyIceGlide,
  applyObstacleHit,
  checkObstacleCollision,
  clampLane,
  computeChaseProgress,
  computeChordSupport,
  computeFoxCatchZoomCamera,
  computeFoxGapArcY,
  computeWarehouseRoofTopY,
  createInitialPlayerState,
  createInitialRunState,
  createObstacleKnockback,
  createSeededRng,
  dampAngle,
  dampValue,
  enforceSameLaneClearance,
  evaluateFoxChimneyApproachArc,
  evaluateFoxRoofEscapeArc,
  evaluateObstacleInteraction,
  evaluateTrackGapCollision,
  generateSegmentPattern,
  getBiomeForStage,
  getObstacleVerticalBounds,
  getStageChaseGoal,
  getStageConfig,
  laneToX,
  rampSurfaceHeightAtT,
  shouldOfferLastLifeRewind,
  stepKnockedObstacle,
  stepPlayerPhysics,
  trackHeightAtWorldDist,
  trackSlopeAtWorldDist,
  tryStartWallRun,
  updateDynamicObstacleMotion,
} from './rules';
import type { ObstacleBox, TrackGapZone, WallRunZone } from './types';

function makeObstacle(kind: ObstacleBox['kind'], lane: -1 | 0 | 1, z: number): ObstacleBox {
  const bounds = getObstacleVerticalBounds(kind);
  return {
    id: 1,
    kind,
    lane,
    z,
    halfLength: bounds.defaultLength / 2,
    minY: bounds.minY,
    maxY: bounds.maxY,
    extraSpeed: 0,
    hit: false,
  };
}

test('lane clamping keeps Santa within the 3 widened snowy tracks', () => {
  assert.equal(clampLane(-5), -1);
  assert.equal(clampLane(-1), -1);
  assert.equal(clampLane(0), 0);
  assert.equal(clampLane(1), 1);
  assert.equal(clampLane(99), 1);
  assert.ok(LANE_WIDTH >= 3.8, `Expected widened lanes >= 3.8m, got ${LANE_WIDTH}`);
  assert.equal(laneToX(-1), -LANE_WIDTH);
  assert.equal(laneToX(0), 0);
  assert.equal(laneToX(1), LANE_WIDTH);
});

test('non-flat track elevation produces genuine uphills and downhills with smooth slope', () => {
  let minH = Infinity;
  let maxH = -Infinity;
  let maxAbsSlope = 0;

  for (let s = 0; s <= 300; s += 2) {
    const h = trackHeightAtWorldDist(s);
    const slope = trackSlopeAtWorldDist(s);
    if (h < minH) minH = h;
    if (h > maxH) maxH = h;
    if (Math.abs(slope) > maxAbsSlope) maxAbsSlope = Math.abs(slope);
  }

  assert.equal(trackHeightAtWorldDist(0), 0);
  assert.ok(maxH > 2.2, `Expected significant hill peak > 2.2, got ${maxH}`);
  assert.ok(minH < -2.2, `Expected significant downhill valley < -2.2, got ${minH}`);
  assert.ok(maxAbsSlope > 0.08 && maxAbsSlope < 0.6, `Expected smooth drivable slope, got ${maxAbsSlope}`);
});

test('wall-running along brick building or billboard requires jumping onto the wall first', () => {
  const player = createInitialPlayerState();
  player.lane = -1;
  player.x = laneToX(-1);

  const walls: WallRunZone[] = [
    { id: 1, side: -1, kind: 'brick_building', z: -2, halfLength: 11, runHeight: WALL_RUN_HEIGHT },
  ];

  // Grounded arrow press MUST NOT trigger wall-run
  assert.equal(tryStartWallRun(player, -1, walls), false);
  assert.equal(player.wallRunSide, 0);

  // Jumping into the air beside the wall cleanly engages wall-run
  player.grounded = false;
  player.y = WALL_RUN_MIN_JUMP_Y + 0.35;
  const started = tryStartWallRun(player, -1, walls);
  assert.equal(started, true);
  assert.equal(player.wallRunSide, -1);
  assert.equal(player.wallRunKind, 'brick_building');

  for (let i = 0; i < 18; i++) {
    stepPlayerPhysics(player, {
      dt: 0.016,
      jumpPressed: false,
      jumpHeld: false,
      slidePressed: false,
      walls,
    });
  }

  assert.ok(player.y > 2.1, `Expected wall-run elevation > 2.1, got ${player.y}`);
  assert.ok(player.x < -WALL_RUN_X_OFFSET * 0.85, `Expected Santa shifted onto left brick wall, got ${player.x}`);

  const trainBelow = makeObstacle('train', -1, 0);
  const suvBelow = makeObstacle('red_suv', -1, 0);
  assert.equal(evaluateObstacleInteraction(player, trainBelow), 'none');
  assert.equal(evaluateObstacleInteraction(player, suvBelow), 'none');

  const jumpEv = stepPlayerPhysics(player, {
    dt: 0.016,
    jumpPressed: true,
    jumpHeld: true,
    slidePressed: false,
    walls,
  });
  assert.equal(jumpEv.exitedWallRun, true);
  assert.equal(jumpEv.jumped, true);
  assert.equal(player.wallRunSide, 0);
  assert.equal(player.lane, 0);
});

test('wooden launch ramp supports Santa cleanly through the entire deck to crest launch without fall-through', () => {
  const player = createInitialPlayerState();
  const run = createInitialRunState(1);

  const ramp = makeObstacle('ramp', 0, -3.4);
  const obstacles = [ramp];
  const speed = 22.0;
  const dt = 0.016;

  let sawMiddleSupport = false;
  let launchedAtT = -1;
  let maxAirHeight = 0;

  for (let step = 0; step < 55; step++) {
    ramp.z += speed * dt;
    const t = (ramp.z + ramp.halfLength) / (ramp.halfLength * 2);

    const ev = stepPlayerPhysics(player, {
      dt,
      jumpPressed: false,
      jumpHeld: false,
      slidePressed: false,
      obstacles,
    });

    if (t >= 0.4 && t <= 0.65) {
      sawMiddleSupport = true;
      const expectedY = rampSurfaceHeightAtT(t);
      assert.equal(player.onRamp, true, `Expected Santa on ramp in middle at t=${t.toFixed(2)}`);
      assert.equal(player.grounded, true, `Expected Santa grounded on ramp deck at t=${t.toFixed(2)}`);
      assert.ok(
        player.y >= expectedY - 0.01,
        `Santa fell through ramp middle! y=${player.y.toFixed(3)} < deck=${expectedY.toFixed(3)} at t=${t.toFixed(2)}`,
      );
      assert.equal(evaluateObstacleInteraction(player, ramp), 'none');
    }

    if (ev.rampLaunched) {
      launchedAtT = t;
      assert.equal(player.vy, RAMP_LAUNCH_VELOCITY);
      assert.ok(player.vy > JUMP_VELOCITY);
      assert.ok(player.y >= RAMP_PEAK_Y - 0.01);
    }

    if (player.y > maxAirHeight) maxAirHeight = player.y;
  }

  assert.equal(sawMiddleSupport, true, 'Simulation never crossed the middle of the wooden ramp');
  assert.ok(
    launchedAtT >= 0.88 && launchedAtT <= 1.06,
    `Expected crest launch near t >= 0.88, got t=${launchedAtT.toFixed(2)}`,
  );
  assert.ok(
    maxAirHeight > 4.2,
    `Expected full soaring parabola off ramp crest even without holding Jump, got maxY=${maxAirHeight.toFixed(2)}`,
  );

  const groundedPlayer = createInitialPlayerState();
  const ice = makeObstacle('ice_patch', 0, 0);
  assert.equal(evaluateObstacleInteraction(groundedPlayer, ice), 'ice_glide');
  applyIceGlide(groundedPlayer, run);
  assert.ok(groundedPlayer.iceGlideTimer > 1.0);
});

test('jump clears roadblock barrier and slide passes cleanly under high gate', () => {
  const player = createInitialPlayerState();
  const barrier = makeObstacle('barrier', 0, 0);
  assert.equal(checkObstacleCollision(player, barrier), true);

  player.y = 2.0;
  assert.equal(checkObstacleCollision(player, barrier), false);

  const gate = makeObstacle('high_gate', 0, 0);
  const slidingPlayer = createInitialPlayerState();
  assert.equal(checkObstacleCollision(slidingPlayer, gate), true);
  stepPlayerPhysics(slidingPlayer, {
    dt: 0.016,
    jumpPressed: false,
    jumpHeld: false,
    slidePressed: true,
  });
  assert.equal(checkObstacleCollision(slidingPlayer, gate), false);
});

test('taking 3 hits depletes hearts with invulnerability frames and triggers defeat', () => {
  const player = createInitialPlayerState();
  const run = createInitialRunState(1);

  assert.equal(player.hearts, MAX_HEARTS);
  assert.equal(applyObstacleHit(player, run).tookDamage, true);
  assert.equal(player.hearts, 2);

  assert.equal(applyObstacleHit(player, run).tookDamage, false);
  assert.equal(player.hearts, 2);

  player.invulnTimer = 0;
  applyObstacleHit(player, run);
  player.invulnTimer = 0;
  const finalHit = applyObstacleHit(player, run);
  assert.equal(finalHit.defeated, true);
  assert.equal(run.outcome, 'defeat');
});

test('coins charge Time Rewind energy and sustained Fox chase takes longer before victory', () => {
  const player = createInitialPlayerState();
  const run = createInitialRunState(1);

  assert.ok(getStageChaseGoal(1) >= 1200, `Expected sustained chase goal >= 1200, got ${getStageChaseGoal(1)}`);
  assert.equal(run.rewindEnergy, 0);

  for (let i = 0; i < REWIND_COINS_TO_FULL; i++) {
    applyCoinPickup(player, run, false);
  }
  assert.equal(run.rewindEnergy, 1);

  // Frost crystal shield absorbs one hit
  applyCoinPickup(player, run, true);
  assert.ok(player.boostTimer > 0);
  assert.equal(applyObstacleHit(player, run).tookDamage, false);
  assert.equal(player.hearts, MAX_HEARTS);

  // Fox should NOT be caught prematurely within first 400 ticks (20s)
  for (let i = 0; i < 400; i++) {
    advanceRunDistance(player, run, 0.05);
  }
  assert.equal(run.outcome, 'none');

  // Sustained chase still reaches victory cleanly
  let caught = false;
  for (let i = 0; i < 2400; i++) {
    if (advanceRunDistance(player, run, 0.05).caughtFox) {
      caught = true;
      break;
    }
  }
  assert.equal(caught, true);
  assert.equal(run.outcome, 'victory');
  assert.equal(computeChaseProgress(run), 1);
});

test('interactive railway spur trains and perpendicular cross-traffic move and collide dynamically', () => {
  const spurTrain: ObstacleBox = {
    ...makeObstacle('moving_train', -1, -50),
    extraSpeed: 8,
    motionMode: 'rail_enter',
    lateralSide: -1,
    spurAnchorZ: -33,
  };
  updateDynamicObstacleMotion(spurTrain, 0.3, 0.016);
  const startX = spurTrain.currentX ?? 0;
  assert.ok(startX < -LANE_WIDTH - 10, `Expected rail_enter train starting off-track, got ${startX}`);

  // Advance train onto the spur junction
  for (let i = 0; i < 180; i++) {
    updateDynamicObstacleMotion(spurTrain, 0.3, 0.03);
  }
  assert.ok(
    Math.abs((spurTrain.currentX ?? 0) - laneToX(-1)) < 0.5,
    `Expected rail_enter train merged onto left lane, got ${spurTrain.currentX}`,
  );

  // Perpendicular crossing car moves across X and hits Santa only when crossing Santa's X
  const crossCar: ObstacleBox = {
    ...makeObstacle('red_suv', 0, 0),
    halfLength: 1.15,
    motionMode: 'cross_traffic',
    currentX: -12,
    halfWidthX: 2.35,
    crossSpeed: 12,
    crossHalfSpan: 34,
  };
  const player = createInitialPlayerState();
  assert.equal(evaluateObstacleInteraction(player, crossCar), 'none');
  for (let i = 0; i < 20; i++) {
    updateDynamicObstacleMotion(crossCar, 0, 0.05);
  }
  assert.ok(Math.abs(crossCar.currentX ?? 99) < 0.5);
  assert.equal(crossCar.yaw, Math.PI / 2);
  assert.equal(evaluateObstacleInteraction(player, crossCar), 'damage');
});

test('segment generator includes crossings, dynamic rail switches, and never blocks all 3 lanes with trains', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  assert.equal(generateSegmentPattern(0, 1, rng).obstacles.length, 0);
  const seg2 = generateSegmentPattern(2, 1, rng);
  assert.equal(seg2.hasTunnel, true);
  assert.ok(seg2.walls.length >= 2, 'Expected both brick building & billboard walls in opening showcase');

  const seg4 = generateSegmentPattern(4, 1, rng);
  assert.equal(seg4.crossings.length, 1);
  assert.equal(seg4.crossings[0].kind, 'highway_crossing');

  let sawRailCrossing = false;
  let sawRailSwitch = false;
  for (let seg = 2; seg < 150; seg++) {
    const spec = generateSegmentPattern(seg, 1 + (seg % 3), rng);
    if (spec.crossings.some((c) => c.kind === 'railway_crossing')) sawRailCrossing = true;
    if (spec.obstacles.some((o) => o.motionMode === 'rail_enter' || o.motionMode === 'rail_exit')) {
      sawRailSwitch = true;
    }
    const straightTrainLanes = new Set(
      spec.obstacles
        .filter(
          (o) =>
            (o.kind === 'train' || o.kind === 'moving_train') &&
            o.motionMode !== 'cross_traffic',
        )
        .map((o) => o.lane),
    );
    assert.ok(straightTrainLanes.size < 3, `Segment ${seg} blocked all 3 lanes with trains`);
  }
  assert.equal(sawRailCrossing, true, 'Expected perpendicular railway crossings in generated track');
  assert.equal(sawRailSwitch, true, 'Expected dynamic railway spur switches in generated track');
});

test('wall-only track gaps damage grounded players and reward running along the required left or right wall', () => {
  const rightGap: TrackGapZone = {
    id: 101,
    z: 0,
    halfLength: 10,
    requiredWallSide: 1,
  };

  // Grounded Santa in middle lane falls into the frozen abyss
  const grounded = createInitialPlayerState();
  assert.equal(evaluateTrackGapCollision(grounded, rightGap), true);

  // Santa wall-running on the WRONG side (left wall) still fails the right-only gap
  const wrongWall = createInitialPlayerState();
  wrongWall.wallRunSide = -1;
  wrongWall.y = 0.8;
  assert.equal(evaluateTrackGapCollision(wrongWall, rightGap), true);

  // Santa wall-running on the REQUIRED right wall clears cleanly
  const rightWallRunner = createInitialPlayerState();
  rightWallRunner.wallRunSide = 1;
  rightWallRunner.y = WALL_RUN_HEIGHT;
  assert.equal(evaluateTrackGapCollision(rightWallRunner, rightGap), false);

  // High airborne jump over the edge clears safely
  const soaring = createInitialPlayerState();
  soaring.grounded = false;
  soaring.y = 1.6;
  assert.equal(evaluateTrackGapCollision(soaring, rightGap), false);

  // Verify segment generator creates both Right-Only (seg 5) and Left-Only (seg 8) wall canyons
  const rng = () => 0.5;
  const rightCanyon = generateSegmentPattern(5, 1, rng);
  assert.equal(rightCanyon.gaps.length, 1);
  assert.equal(rightCanyon.gaps[0].requiredWallSide, 1);
  assert.ok(rightCanyon.walls.some((w) => w.side === 1));
  assert.ok(rightCanyon.obstacles.some((o) => o.kind === 'ramp' && o.lane === 1));

  const leftCanyon = generateSegmentPattern(8, 1, rng);
  assert.equal(leftCanyon.gaps.length, 1);
  assert.equal(leftCanyon.gaps[0].requiredWallSide, -1);
  assert.ok(leftCanyon.walls.some((w) => w.side === -1));
  assert.ok(leftCanyon.obstacles.some((o) => o.kind === 'ramp' && o.lane === -1));
});

test('double jump performs a mid-air somersault flip once per jump and resets on landing', () => {
  const player = createInitialPlayerState();

  // First jump from ground
  const ev1 = stepPlayerPhysics(player, {
    dt: 0.016,
    jumpPressed: true,
    jumpHeld: true,
    slidePressed: false,
  });
  assert.equal(ev1.jumped, true);
  assert.equal(ev1.doubleJumped, false);
  assert.equal(player.jumpsUsed, 1);
  assert.equal(player.flipTimer, 0);

  // Advance a few frames airborne, then trigger double-jump somersault
  for (let i = 0; i < 6; i++) {
    stepPlayerPhysics(player, { dt: 0.016, jumpPressed: false, jumpHeld: false, slidePressed: false });
  }
  const ev2 = stepPlayerPhysics(player, {
    dt: 0.016,
    jumpPressed: true,
    jumpHeld: true,
    slidePressed: false,
  });
  assert.equal(ev2.doubleJumped, true);
  assert.equal(player.jumpsUsed, 2);
  assert.ok(player.vy >= DOUBLE_JUMP_VELOCITY - 1.0);
  assert.ok(player.flipTimer > 0 && player.flipTimer <= DOUBLE_JUMP_FLIP_DURATION);

  // Third jump in mid-air must NOT trigger
  const ev3 = stepPlayerPhysics(player, {
    dt: 0.016,
    jumpPressed: true,
    jumpHeld: true,
    slidePressed: false,
  });
  assert.equal(ev3.doubleJumped, false);
  assert.equal(ev3.jumped, false);

  // Simulate until landing -> jumpsUsed resets to 0
  for (let i = 0; i < 160; i++) {
    stepPlayerPhysics(player, { dt: 0.016, jumpPressed: false, jumpHeld: false, slidePressed: false });
    if (player.grounded) break;
  }
  assert.equal(player.grounded, true);
  assert.equal(player.jumpsUsed, 0);
  assert.equal(player.flipTimer, 0);
});

test('fallingIntoAbyss plunges Santa below track level instead of clamping to y=0', () => {
  const player = createInitialPlayerState();
  player.fallingIntoAbyss = true;
  player.grounded = false;
  player.vy = -5.5;

  for (let i = 0; i < 20; i++) {
    stepPlayerPhysics(player, { dt: 0.02, jumpPressed: false, jumpHeld: false, slidePressed: false });
  }
  assert.ok(player.y < -3.0, `Expected deep plunge into abyss y < -3, got ${player.y}`);
  assert.ok(player.abyssFallTimer >= 0.39);
});

test('computeChordSupport and enforceSameLaneClearance prevent hill poke-through and vehicle overlap', () => {
  const chord = computeChordSupport(45, -20, 6);
  const frontY = trackHeightAtWorldDist(45 - (-20 - 6));
  const backY = trackHeightAtWorldDist(45 - (-20 + 6));
  const midY = trackHeightAtWorldDist(45 - -20);
  assert.ok(chord.y >= Math.max((frontY + backY) * 0.5, midY) - 0.001);
  assert.ok(Math.abs(chord.pitch) <= 0.36);

  // Faster moving train behind a static barrier in the same lane must stay cleanly separated!
  const frontObs = makeObstacle('barrier', 0, -10);
  const fastTrain = makeObstacle('moving_train', 0, -12);
  fastTrain.extraSpeed = 12;
  enforceSameLaneClearance([frontObs, fastTrain]);
  const separation = frontObs.z - fastTrain.z;
  const minRequired = frontObs.halfLength + fastTrain.halfLength + 2.8;
  assert.ok(
    separation >= minRequired - 0.01,
    `Expected same-lane clearance >= ${minRequired}, got ${separation}`,
  );
});

test('Fox one-time Brown Turbo activates once on first almost-caught and accelerates Fox away', () => {
  const player = createInitialPlayerState();
  const run = createInitialRunState(1);
  run.chaseProgressMeters = run.chaseGoalMeters * (FOX_BROWN_TURBO_THRESHOLD - 0.005);

  let triggeredCount = 0;
  for (let i = 0; i < 40; i++) {
    const res = advanceRunDistance(player, run, 0.05);
    if (res.triggeredBrownTurbo) triggeredCount += 1;
  }
  assert.equal(triggeredCount, 1, 'Expected Brown Turbo to trigger exactly once');
  assert.equal(run.foxBrownTurboUsed, true);
  assert.ok(run.foxBrownTurboTimer > 0);

  // During Brown Turbo, Fox pulls further ahead (chaseProgressMeters decreases)
  const beforeMeters = run.chaseProgressMeters;
  advanceRunDistance(player, run, 0.25);
  assert.ok(run.chaseProgressMeters < beforeMeters, 'Expected Fox to pull away at 2x speed during Brown Turbo');

  // Exhaust Brown Turbo timer, push back past 82%, confirm it NEVER triggers a second time!
  run.foxBrownTurboTimer = 0;
  run.chaseProgressMeters = run.chaseGoalMeters * (FOX_BROWN_TURBO_THRESHOLD + 0.02);
  const resAgain = advanceRunDistance(player, run, 0.05);
  assert.equal(resAgain.triggeredBrownTurbo, false);
});

test('Stage 2 Alpine Forest biome replaces city vehicles and buildings with skiers, snowboarders, snowdrifts and ski crossings', () => {
  assert.equal(getBiomeForStage(1), 'city');
  assert.equal(getBiomeForStage(2), 'forest');
  const run2 = createInitialRunState(2);
  assert.equal(run2.biome, 'forest');

  let seed = 4242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  let sawSkier = false;
  let sawSnowboarder = false;
  let sawSnowdriftWall = false;
  let sawSkiCrossing = false;
  for (let seg = 2; seg < 60; seg++) {
    const spec = generateSegmentPattern(seg, 2, rng);
    assert.equal(spec.hasTunnel, false, 'Forest biome must not spawn urban stone tunnels');
    for (const o of spec.obstacles) {
      assert.ok(
        o.kind !== 'train' && o.kind !== 'moving_train' && o.kind !== 'red_suv' && o.kind !== 'blue_car' && o.kind !== 'gift_van',
        `Unexpected urban vehicle ${o.kind} in Stage 2 Forest`,
      );
      if (o.kind === 'skier') sawSkier = true;
      if (o.kind === 'snowboarder') sawSnowboarder = true;
    }
    for (const w of spec.walls) {
      assert.equal(w.kind, 'snowdrift_wall');
      sawSnowdriftWall = true;
    }
    for (const c of spec.crossings) {
      assert.equal(c.kind, 'ski_crossing');
      sawSkiCrossing = true;
    }
  }
  assert.equal(sawSkier, true);
  assert.equal(sawSnowboarder, true);
  assert.equal(sawSnowdriftWall, true);
  assert.equal(sawSkiCrossing, true);
});

test('2-stage campaign maps Stage 1 to City Runner and Stage 2+ to Giant Snowball Downhill', () => {
  const s1 = getStageConfig(1);
  const s2 = getStageConfig(2);
  const clamped = getStageConfig(4);

  assert.equal(s1.stage, 1);
  assert.equal(s1.mode, 'runner');
  assert.equal(s1.biome, 'city');
  assert.equal(s1.isNight, false);
  assert.equal(s1.isReversed, false);

  assert.equal(s2.stage, 2);
  assert.equal(s2.mode, 'snowball');
  assert.equal(s2.biome, 'forest');
  assert.equal(s2.isNight, false);
  assert.equal(s2.isReversed, false);

  assert.equal(clamped.stage, 2);
  assert.equal(clamped.mode, 'snowball');

  // Different run seeds generate genuinely different procedural obstacle tracks
  const runA = Array.from({ length: 12 }, (_, i) => generateSegmentPattern(i + 2, 1, createSeededRng(101)));
  const runB = Array.from({ length: 12 }, (_, i) => generateSegmentPattern(i + 2, 1, createSeededRng(90909)));
  const sigA = JSON.stringify(runA.map((s) => s.obstacles.map((o) => [o.kind, o.lane, Math.round(o.zOffset)])));
  const sigB = JSON.stringify(runB.map((s) => s.obstacles.map((o) => [o.kind, o.lane, Math.round(o.zOffset)])));
  assert.notEqual(sigA, sigB, 'Expected different seeds to yield distinct procedural tracks');
});

test('computeFoxGapArcY makes Fox leap high over chasm centers and stay grounded far away', () => {
  const gaps: TrackGapZone[] = [{ id: 1, z: -20, halfLength: 9.5, requiredWallSide: 1 }];
  assert.equal(computeFoxGapArcY(-50, gaps), 0);
  assert.equal(computeFoxGapArcY(5, gaps), 0);
  const peak = computeFoxGapArcY(-20, gaps);
  assert.ok(peak > 4.2, `Expected Fox jump arc > 4.2m over gap center, got ${peak}`);
  const midSlope = computeFoxGapArcY(-14, gaps);
  assert.ok(midSlope > 1.5 && midSlope < peak);
});

test('obstacle knockback physics launches struck hazards forward/sideways and bounces cleanly off ground', () => {
  const crate = makeObstacle('crate_gifts', 0, -0.5);
  crate.currentX = 0.2;
  const kb = createObstacleKnockback(crate, 0, 24, createSeededRng(55));
  assert.ok(kb.vy > 10, 'Expected strong upward knockback velocity');
  assert.ok(kb.vz < -20, 'Expected forward knockback down the track');
  assert.ok(kb.vx > 0, 'Expected obstacle right of Santa to fly right');

  let maxY = 0;
  let sawBounce = false;
  let prevVy = kb.vy;
  for (let i = 0; i < 90; i++) {
    stepKnockedObstacle(crate, kb, 0.02);
    if (kb.yOffset > maxY) maxY = kb.yOffset;
    if (prevVy < -2.2 && kb.vy > 0.5) sawBounce = true;
    prevVy = kb.vy;
  }
  assert.ok(maxY > 2.0, `Expected knockback arc > 2m, got ${maxY}`);
  assert.equal(sawBounce, true, 'Expected obstacle to bounce off track floor');
  assert.ok(kb.yOffset >= 0);
  assert.ok(crate.z < -20, 'Expected knocked obstacle to travel far down the track');
});

test('dampValue and dampAngle smoothly blend character poses without wrap-around snaps', () => {
  // Exponential scalar damping moves monotonically toward target and never overshoots
  let val = 0;
  for (let i = 0; i < 20; i++) {
    const next = dampValue(val, 1.5, 14, 0.016);
    assert.ok(next > val && next <= 1.5, `Expected smooth monotonic approach, got ${next}`);
    val = next;
  }
  assert.ok(val > 1.45, `Expected convergence close to 1.5, got ${val}`);

  // Shortest-arc angle damping across the -PI / +PI seam turns across PI (~0.2 rad), NOT the long ~6.08 rad way!
  const startAngle = Math.PI - 0.1;
  const targetAngle = -Math.PI + 0.1;
  const stepped = dampAngle(startAngle, targetAngle, 15, 0.016);
  assert.ok(
    stepped > startAngle && stepped < Math.PI + 0.15,
    `Expected shortest-arc rotation across +PI boundary, got ${stepped}`,
  );
});

test('evaluateFoxRoofEscapeArc slides flush down snowy roof and clears East security fence without clipping', () => {
  const workshopX = -18.5;
  const workshopZ = -16.5;
  const chimneyLocalX = -4.8;
  const chimneyLocalZ = -4.8;
  const fenceWorldX = -6.9;
  const fenceHeight = 2.2;
  const roadGroundY = 0;

  assert.ok(Math.abs(computeWarehouseRoofTopY(0) - 9.71) < 0.001);
  assert.ok(computeWarehouseRoofTopY(8.75) > 6.35);

  let sawSlide = false;
  let sawFenceLeap = false;
  let minFenceClearance = Infinity;

  for (let i = 0; i <= 200; i++) {
    const p = i / 200;
    const sample = evaluateFoxRoofEscapeArc(
      p,
      workshopX,
      workshopZ,
      chimneyLocalX,
      chimneyLocalZ,
      roadGroundY,
    );

    const localX = sample.x - workshopX;
    if (sample.phase === 'roof_hop' || sample.phase === 'roof_slide') {
      const roofTopY = computeWarehouseRoofTopY(localX);
      assert.ok(
        sample.y >= roofTopY,
        `Fox clipped into roof at p=${p.toFixed(3)}: y=${sample.y.toFixed(3)} < roofTop=${roofTopY.toFixed(3)}`,
      );
      if (sample.phase === 'roof_slide') sawSlide = true;
    }

    if (sample.phase === 'fence_leap') {
      sawFenceLeap = true;
      if (Math.abs(sample.x - fenceWorldX) < 0.9) {
        minFenceClearance = Math.min(minFenceClearance, sample.y - fenceHeight);
      }
    }
  }

  assert.equal(sawSlide, true, 'Expected a dedicated snowy roof_slide phase');
  assert.equal(sawFenceLeap, true, 'Expected a high fence_leap phase');
  assert.ok(
    minFenceClearance > 3.5,
    `Expected Fox to clear 2.2m security fence by >3.5m, got clearance=${minFenceClearance.toFixed(2)}m`,
  );

  const endSample = evaluateFoxRoofEscapeArc(
    1,
    workshopX,
    workshopZ,
    chimneyLocalX,
    chimneyLocalZ,
    roadGroundY,
  );
  assert.equal(endSample.phase, 'road_sprint');
  assert.equal(endSample.x, 0);
  assert.equal(endSample.y, roadGroundY);
});

test('evaluateFoxChimneyApproachArc keeps Fox cleanly outside chimney brick/rim and vaults above rimTopY before dropping', () => {
  const workshopX = -18.5;
  const workshopZ = -16.5;
  const chimneyLocalX = -4.8;
  const chimneyLocalZ = -4.8;
  const rimMinX = -5.91;
  const rimMaxX = -3.69;
  const rimTopY = 10.88;
  const foxSnoutAllowance = 0.35;

  let sawApproach = false;
  let sawTie = false;
  let sawVault = false;
  let sawDrop = false;
  let minVaultClearanceOverRim = Infinity;

  for (let i = 0; i <= 200; i++) {
    const p = i / 200;
    const s = evaluateFoxChimneyApproachArc(p, workshopX, workshopZ, chimneyLocalX, chimneyLocalZ);
    const localX = s.x - workshopX;

    if (s.phase === 'sneak') {
      sawApproach = true;
      assert.ok(
        localX > rimMaxX + foxSnoutAllowance,
        `Approach p=${p.toFixed(3)}: Fox clipped chimney rim! localX=${localX.toFixed(2)} <= ${(rimMaxX + foxSnoutAllowance).toFixed(2)}`,
      );
    } else if (s.phase === 'tie') {
      sawTie = true;
      assert.ok(
        localX > rimMaxX + foxSnoutAllowance,
        `TieRope p=${p.toFixed(3)}: Fox stood inside chimney rim! localX=${localX.toFixed(2)}`,
      );
      const roofY = computeWarehouseRoofTopY(localX);
      assert.ok(s.y >= roofY, `Fox clipped roof while tying rope at p=${p.toFixed(3)}`);
    } else if (s.phase === 'vault') {
      sawVault = true;
      // While Fox crosses the brick/rim wall (between inner hole -4.12 and rim outer edge -3.69),
      // Fox's feet MUST remain strictly ABOVE rimTopY (10.88)!
      if (localX > -4.12 && localX < rimMaxX + foxSnoutAllowance) {
        minVaultClearanceOverRim = Math.min(minVaultClearanceOverRim, s.y - rimTopY);
        assert.ok(
          s.y > rimTopY + 0.15,
          `Vault p=${p.toFixed(3)}: Fox clipped into chimney wall at localX=${localX.toFixed(2)}, y=${s.y.toFixed(2)} <= ${rimTopY}`,
        );
      }
    } else if (s.phase === 'drop') {
      sawDrop = true;
      // During rappel descent inside the hollow chimney, Fox MUST be dead-center (-4.8)!
      assert.ok(
        localX > rimMinX + 0.65 && localX < rimMaxX - 0.65,
        `Drop p=${p.toFixed(3)}: Fox dropped off-center at localX=${localX.toFixed(2)}`,
      );
    }
  }

  assert.equal(sawApproach, true);
  assert.equal(sawTie, true);
  assert.equal(sawVault, true);
  assert.equal(sawDrop, true);
  assert.ok(minVaultClearanceOverRim > 0.2, `Expected clean rim clearance, got ${minVaultClearanceOverRim.toFixed(2)}`);
});

test('shouldOfferLastLifeRewind denies second free rescue once rewind is used and depleted', () => {
  // Too little history -> cannot rewind
  assert.equal(shouldOfferLastLifeRewind(1.0, false, 1), false);

  // First fatal hit with zero energy and emergency unused -> offers one-time rescue
  assert.equal(shouldOfferLastLifeRewind(0, false, 10), true);

  // Already used rewind and energy is depleted (< REWIND_MIN_ACTIVATION) -> true defeat, Fox escapes!
  assert.equal(shouldOfferLastLifeRewind(0, true, 10), false);
  assert.equal(shouldOfferLastLifeRewind(REWIND_MIN_ACTIVATION - 0.01, true, 10), false);

  // Already used rewind earlier, but player earned enough coins again -> allowed to rescue
  assert.equal(shouldOfferLastLifeRewind(REWIND_MIN_ACTIVATION, true, 10), true);
  assert.equal(shouldOfferLastLifeRewind(0.8, true, 10), true);
});

test('computeFoxCatchZoomCamera places lens in front of Fox, centers on chasing Santa, and zooms in tightly', () => {
  const santaX = 1.2;
  const santaY = 0.5;
  const foxX = santaX - 1.18;
  const foxY = 0.2;
  const foxZ = -5.2;

  const start = computeFoxCatchZoomCamera(0, santaX, santaY, foxX, foxY, foxZ, 0);
  const mid = computeFoxCatchZoomCamera(0.5, santaX, santaY, foxX, foxY, foxZ, 0);
  const end = computeFoxCatchZoomCamera(1, santaX, santaY, foxX, foxY, foxZ, 0);

  // Camera stays strictly IN FRONT OF Fox (more negative Z than Fox) throughout the entire shot
  assert.ok(start.camZ < foxZ - 2.0, `Expected camZ < foxZ - 2, got ${start.camZ}`);
  assert.ok(mid.camZ < foxZ - 2.0, `Expected camZ < foxZ - 2, got ${mid.camZ}`);
  assert.ok(end.camZ < foxZ - 2.0, `Expected camZ < foxZ - 2, got ${end.camZ}`);

  // Optical center (lookAt) locks directly onto the chasing Santa (santaX, santaY + 1.88, 0)
  for (const s of [start, mid, end]) {
    assert.equal(s.lookX, santaX);
    assert.equal(s.lookZ, 0);
    assert.ok(Math.abs(s.lookY - (santaY + 1.88)) < 1e-6);
  }

  // Smooth telephoto zoom tightly onto Santa (FOV narrows monotonically by > 22 degrees!)
  assert.ok(mid.fov < start.fov, `Expected zoom-in from start (${start.fov}) to mid (${mid.fov})`);
  assert.ok(end.fov < mid.fov, `Expected zoom-in from mid (${mid.fov}) to end (${end.fov})`);
  assert.ok(
    start.fov - end.fov > 22,
    `Expected strong telephoto zoom delta > 22 deg, got ${(start.fov - end.fov).toFixed(1)}`,
  );
});

test('rare heart pickups spawn strictly 3 times per stage and restore lost hearts or award bonus at full health', () => {
  assert.equal(MAX_HEART_PICKUPS_PER_STAGE, 3);

  let heartCount = 0;
  for (let seg = 0; seg < 45; seg++) {
    const spec = generateSegmentPattern(seg, 1, createSeededRng(100 + seg));
    heartCount += spec.coins.filter((c) => c.isHeartPickup).length;
  }
  assert.equal(heartCount, 3, `Expected strictly 3 rare heart pickups per stage, got ${heartCount}`);

  const player = createInitialPlayerState();
  const run = createInitialRunState(1);
  player.hearts = 1;
  const restored = applyHeartPickup(player, run);
  assert.equal(restored.healed, true);
  assert.equal(player.hearts, 2);

  player.hearts = MAX_HEARTS;
  const beforeScore = run.score;
  const beforeRewind = run.rewindEnergy;
  const atFull = applyHeartPickup(player, run);
  assert.equal(atFull.healed, false);
  assert.equal(player.hearts, MAX_HEARTS);
  assert.ok(run.score > beforeScore);
  assert.ok(run.rewindEnergy > beforeRewind);
});




