import type {
  BiomeKind,
  KnockedObstacleState,
  LaneIndex,
  ObstacleBox,
  ObstacleKind,
  PlayerSimState,
  RunSimState,
  SegmentSpawnSpec,
  StageConfig,
  TrackGapZone,
  WallRunZone,
} from './types';

export const LANE_WIDTH = 4.05;
export const MAX_HEARTS = 3;
export const MAX_HEART_PICKUPS_PER_STAGE = 3;
export const HEART_PICKUP_SEGMENTS = [7, 15, 23] as const;

export const PLAYER_STAND_HEIGHT = 2.05;
export const PLAYER_SLIDE_HEIGHT = 0.85;
export const PLAYER_HALF_DEPTH = 0.52;

export const JUMP_VELOCITY = 17.8;
export const DOUBLE_JUMP_VELOCITY = 15.8;
export const DOUBLE_JUMP_FLIP_DURATION = 0.48;
export const RAMP_BASE_Y = 0.05;
export const RAMP_PEAK_Y = 1.72;
export const RAMP_LAUNCH_VELOCITY = 18.2;
export const GRAVITY = 49.0;
export const FAST_FALL_VELOCITY = -24.5;
export const COYOTE_TIME = 0.1;
export const INPUT_BUFFER_TIME = 0.14;
export const SLIDE_DURATION = 0.62;
export const INVULN_DURATION = 1.45;
export const BOOST_DURATION = 3.6;

/** First "almost caught" threshold (82% progress) triggering Fox's one-time 2x Brown Turbo! */
export const FOX_BROWN_TURBO_THRESHOLD = 0.82;
export const FOX_BROWN_TURBO_DURATION = 4.2;

/** Coins needed to fill Time Rewind meter to 100%, and minimum energy required to activate */
export const REWIND_COINS_TO_FULL = 20;
export const REWIND_MIN_ACTIVATION = 0.35;
export const REWIND_DRAIN_PER_SEC = 0.32;

export const WALL_RUN_X_OFFSET = LANE_WIDTH * 1.5 + 0.68;
export const WALL_RUN_HEIGHT = 2.55;
export const WALL_RUN_MIN_JUMP_Y = 0.55;
export const WALL_RUN_MAX_DURATION = 4.2;

export const BASE_SPEED = 20.5;
export const MAX_SPEED = 37.0;

/**
 * Deterministic mulberry32 PRNG for reproducible procedural tracks per run seed.
 */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 2-Stage Campaign Configuration:
 * - Stage 1: Twilight City Chase (classic runner chase after the Spy Fox)
 * - Stage 2: Giant Snowball Downhill Descent (continuous mountain descent as a giant snowball!)
 */
export function getStageConfig(stage: number): StageConfig {
  const safeStage: 1 | 2 = Math.floor(stage) >= 2 ? 2 : 1;
  if (safeStage === 1) {
    return {
      stage: 1,
      mode: 'runner',
      biome: 'city',
      isNight: false,
      isReversed: false,
      label: '1 ТУР · ГОРОД',
      shortLabel: 'ГОРОД',
    };
  }
  return {
    stage: 2,
    mode: 'snowball',
    biome: 'forest',
    isNight: false,
    isReversed: false,
    label: '2 ТУР · СНЕЖНЫЙ КОМ',
    shortLabel: 'СНЕЖНЫЙ КОМ',
  };
}

export function getBiomeForStage(stage: number): BiomeKind {
  return getStageConfig(stage).biome;
}

export function laneToX(lane: LaneIndex): number {
  return lane * LANE_WIDTH;
}

export function clampLane(value: number): LaneIndex {
  if (value <= -1) return -1;
  if (value >= 1) return 1;
  return 0;
}

/**
 * Smooth rolling alpine hill elevation profile for the non-flat winter track!
 * Uses exact same formula on CPU physics and GPU vertex shader (`uScrollDist`, `uHillSign`).
 * Stage 4 sets `hillSign = -1` so ascents become descents and vice-versa!
 */
export function trackHeightAtWorldDist(worldS: number, hillSign = 1): number {
  if (worldS <= 0) return 0;
  // Gentle ramp-in over the first 22 meters so spawn is calm and level
  const blend = Math.min(1, worldS / 22);
  const smoothBlend = blend * blend * (3 - 2 * blend);
  const primaryHill = Math.sin(worldS * 0.036) * 2.55;
  const secondaryWave = Math.sin(worldS * 0.078 + 0.9) * 1.2;
  return (primaryHill + secondaryWave) * smoothBlend * hillSign;
}

/**
 * First derivative dY/dS along track direction (+S is forward down -Z).
 */
export function trackSlopeAtWorldDist(worldS: number, hillSign = 1): number {
  const eps = 0.25;
  return (
    (trackHeightAtWorldDist(worldS + eps, hillSign) -
      trackHeightAtWorldDist(worldS - eps, hillSign)) /
    (2 * eps)
  );
}

/**
 * Computes chord-fitted vertical support Y and slope pitch for any rigid 3D entity of half-length `halfLength`
 * centered at track-relative `z` so neither hill crests nor valleys poke through long trains, cars, or road crossings!
 */
export function computeChordSupport(
  runDistance: number,
  z: number,
  halfLength: number,
  hillSign = 1,
): { y: number; pitch: number } {
  const span = Math.max(0.5, Math.min(halfLength, 9.0));
  const sCenter = runDistance - z;
  const yCenter = trackHeightAtWorldDist(sCenter, hillSign);
  const yFront = trackHeightAtWorldDist(sCenter + span, hillSign);
  const yRear = trackHeightAtWorldDist(sCenter - span, hillSign);
  const chordMid = (yFront + yRear) * 0.5;
  const pitch = Math.max(-0.34, Math.min(0.34, Math.atan2(yFront - yRear, span * 2)));
  // Seat cleanly on the higher of center or chord midpoint so long undersides never bury into hill crests/valleys!
  const y = Math.max(yCenter, chordMid);
  return { y, pitch };
}

/**
 * Parabolic jump height arc for the Fox so he leaps athletically OVER every chasm hole
 * instead of running straight across empty air!
 */
export function computeFoxGapArcY(foxZ: number, gaps: TrackGapZone[]): number {
  let maxArc = 0;
  for (let i = 0; i < gaps.length; i++) {
    const gap = gaps[i];
    const jumpHalf = gap.halfLength + 3.2;
    const dz = foxZ - gap.z;
    if (Math.abs(dz) <= jumpHalf) {
      const u = (dz + jumpHalf) / (2 * jumpHalf);
      const arc = Math.sin(u * Math.PI) * 4.55;
      if (arc > maxArc) maxArc = arc;
    }
  }
  return maxArc;
}

/**
 * Creates rigid-body knockback physics velocity & spin when Santa smashes into an obstacle!
 */
export function createObstacleKnockback(
  obstacle: ObstacleBox,
  playerX: number,
  runSpeed: number,
  rng: () => number = Math.random,
): KnockedObstacleState {
  const obsX = obstacle.currentX !== undefined ? obstacle.currentX : laneToX(obstacle.lane);
  const side = obsX >= playerX ? 1 : -1;
  const isHeavy = obstacle.kind === 'train' || obstacle.kind === 'moving_train';
  const speedScale = isHeavy ? 0.62 : 1.0;
  return {
    vx: side * (8.2 + rng() * 6.8) * speedScale,
    vy: (12.4 + rng() * 5.8) * speedScale,
    vz: -(runSpeed * 1.08 + 14.0 + rng() * 9.0) * speedScale,
    rx: (rng() < 0.5 ? -1 : 1) * (4.5 + rng() * 5.5) * speedScale,
    ry: side * (5.2 + rng() * 5.8) * speedScale,
    rz: -side * (4.2 + rng() * 4.8) * speedScale,
    yOffset: 0.15,
    life: 2.6,
  };
}

/**
 * Integrates one step of knockback flight physics with gravity and ground bounce.
 * Returns true while the obstacle is still tumbling through the air.
 */
export function stepKnockedObstacle(
  box: ObstacleBox,
  k: KnockedObstacleState,
  dt: number,
): boolean {
  const stepDt = Math.min(Math.max(dt, 0), 0.05);
  const currX = box.currentX !== undefined ? box.currentX : laneToX(box.lane);
  box.currentX = currX + k.vx * stepDt;
  box.z += k.vz * stepDt;
  k.yOffset += k.vy * stepDt;
  k.vy -= 34.0 * stepDt;

  if (k.yOffset <= 0) {
    k.yOffset = 0;
    if (k.vy < -2.2) {
      k.vy = Math.abs(k.vy) * 0.44;
      k.vx *= 0.78;
      k.vz *= 0.82;
      k.rx *= 0.72;
      k.ry *= 0.72;
      k.rz *= 0.72;
    } else {
      k.vy = 0;
      k.vx *= 0.9;
      k.vz *= 0.9;
    }
  }

  k.life -= stepDt;
  return k.life > 0;
}

/**
 * Frame-rate-independent exponential smoothing for continuous character pose transitions (zero snapping!).
 */
export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const alpha = 1 - Math.exp(-Math.max(0.1, lambda) * Math.max(0, dt));
  return current + (target - current) * alpha;
}

/**
 * Frame-rate-independent shortest-arc angular damping (prevents 360-degree spin snaps across ±PI).
 */
export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  diff -= Math.PI;
  const alpha = 1 - Math.exp(-Math.max(0.1, lambda) * Math.max(0, dt));
  return current + diff * alpha;
}

/**
 * Determines whether the Last-Life Time Rewind Freeze-Frame rescue should be offered.
 * Once the player has used Rewind (or emergency charge) and their rewind energy is below
 * REWIND_MIN_ACTIVATION, fatal hits immediately trigger defeat so the Fox escapes!
 */
export function shouldOfferLastLifeRewind(
  rewindEnergy: number,
  emergencyRewindUsed: boolean,
  historyLength: number,
): boolean {
  if (historyLength < 2) return false;
  if (rewindEnergy >= REWIND_MIN_ACTIVATION) return true;
  return !emergencyRewindUsed;
}

export interface FoxCatchZoomCameraSample {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Computes the dramatic reverse-angle catch mini-cutscene camera:
 * - Positioned IN FRONT OF Fox (`camZ < foxZ`), looking back (+Z) past fleeing Fox
 * - Centered (`lookAt`) directly on the furiously chasing Santa at `(santaX, santaY + 1.88, 0)`
 * - Smoothly zooms tightly onto Santa (`fov` narrows from ~46° down to ~19°)
 */
export function computeFoxCatchZoomCamera(
  progress: number,
  santaX: number,
  santaY: number,
  foxX: number,
  foxY: number,
  foxZ: number,
  portraitFovBoost = 0,
): FoxCatchZoomCameraSample {
  const p = Math.max(0, Math.min(1, progress));
  const ease = p * p * (3 - 2 * p);
  const foxSide = foxX >= santaX ? 1 : -1;

  const camX = santaX - foxSide * 0.32 * (1 - ease * 0.65);
  const camY = foxY + 1.58 + (santaY - foxY) * 0.35 + ease * 0.24;
  const camZ = foxZ - 4.3 + ease * 1.15;

  const lookX = santaX;
  const lookY = santaY + 1.88;
  const lookZ = 0;

  const startFov = 46 + portraitFovBoost;
  const endFov = 19 + portraitFovBoost * 0.35;
  const fov = startFov + (endFov - startFov) * ease;

  return { camX, camY, camZ, lookX, lookY, lookZ, fov };
}

/**
 * Exact snowy top-surface height Y of the pitched warehouse roof at warehouse-local X ∈ [-8.85, +8.85].
 * Matches `createCutsceneVillage` roof panels (`centerX = ±4.35, centerY = 7.85, angle = ∓0.36, thickness = 0.42`).
 */
export function computeWarehouseRoofTopY(localX: number): number {
  return 9.71 - 0.3764 * Math.abs(localX);
}

export interface FoxChimneyApproachSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: 'sneak' | 'tie' | 'vault' | 'drop';
  phaseProgress: number;
  ropeDropProgress: number;
}

/**
 * Collision-free Act 1 trajectory for Fox approaching the brick warehouse chimney,
 * tying his grappling rope cleanly OUTSIDE the snowy rim, and vaulting HIGH OVER the rim
 * (`rimTopY = 10.88`, `rimLocalX ∈ [-5.91, -3.69]`) straight down the hollow center (`-4.8`).
 */
export function evaluateFoxChimneyApproachArc(
  p: number,
  workshopX: number,
  workshopZ: number,
  chimneyLocalX = -4.8,
  chimneyLocalZ = -4.8,
): FoxChimneyApproachSample {
  const clamped = Math.max(0, Math.min(1, p));
  const startLocalX = 0.2;
  const startLocalZ = -3.8;
  // Stand safely outside the snowy chimney rim (-3.69) with generous clearance for snout & paws!
  const standLocalX = chimneyLocalX + 1.88; // -2.92
  const standLocalZ = chimneyLocalZ; // -4.8
  const standY = computeWarehouseRoofTopY(standLocalX) + 0.05;
  const chimCenterX = workshopX + chimneyLocalX;
  const chimCenterZ = workshopZ + chimneyLocalZ;
  const vaultApexY = 12.18; // Safely > 1.3m above chimney rim top (10.88)

  if (clamped < 0.36) {
    const u = clamped / 0.36;
    const ease = u * u * (3 - 2 * u);
    const localX = startLocalX + (standLocalX - startLocalX) * ease;
    const localZ = startLocalZ + (standLocalZ - startLocalZ) * ease;
    const y = computeWarehouseRoofTopY(localX) + 0.05;
    const yaw = Math.atan2(startLocalX - standLocalX, startLocalZ - standLocalZ);
    return {
      x: workshopX + localX,
      y,
      z: workshopZ + localZ,
      yaw,
      phase: 'sneak',
      phaseProgress: u,
      ropeDropProgress: 0,
    };
  }

  if (clamped < 0.68) {
    const u = (clamped - 0.36) / 0.32;
    return {
      x: workshopX + standLocalX,
      y: standY,
      z: workshopZ + standLocalZ,
      yaw: Math.PI * 0.5, // Facing -X toward the chimney rim
      phase: 'tie',
      phaseProgress: u,
      ropeDropProgress: Math.max(0, Math.min(1, (u - 0.15) / 0.78)),
    };
  }

  // Vault UP high above the snowy rim BEFORE moving horizontally over the opening, then drop straight down center!
  const u = (clamped - 0.68) / 0.32;
  if (u < 0.48) {
    const v = u / 0.48;
    // Fast vertical rise so Fox clears rimTopY (10.88) BEFORE entering rim X range (-3.69)!
    const riseEase = 1 - Math.pow(1 - v, 2.5);
    const horizEase = Math.pow(v, 1.9);
    const localX = standLocalX + (chimneyLocalX - standLocalX) * horizEase;
    const y = standY + (vaultApexY - standY) * riseEase;
    return {
      x: workshopX + localX,
      y,
      z: chimCenterZ,
      yaw: Math.PI * 0.5,
      phase: 'vault',
      phaseProgress: v,
      ropeDropProgress: 1,
    };
  }

  // Centered directly above hollow chimney opening (-4.8, -4.8) — drop cleanly straight down!
  const d = (u - 0.48) / 0.52;
  const dropEase = d * d * (1.6 - 0.6 * d);
  return {
    x: chimCenterX,
    y: vaultApexY + (5.2 - vaultApexY) * dropEase,
    z: chimCenterZ,
    yaw: Math.PI,
    phase: 'drop',
    phaseProgress: d,
    ropeDropProgress: 1,
  };
}

export interface FoxEscapePoseSample {
  x: number;
  y: number;
  z: number;
  phase: 'chimney_exit' | 'roof_hop' | 'roof_slide' | 'fence_leap' | 'road_sprint';
  yaw: number;
}

/**
 * Continuous, collision-free escape trajectory for Fox in Act 4:
 * 1. Climbs out of hollow chimney holding rope
 * 2. Hops cleanly onto right roof ridge (above roof surface)
 * 3. Slides down the sloped snowy roof right to the eave (flush on roof surface, zero clipping!)
 * 4. Launches off the roof eave in a high arc OVER the East security fence (x = -6.9, height = 2.2m) onto the road (x = 0)
 * 5. Cushions landing and sprints down the main highway!
 */
export function evaluateFoxRoofEscapeArc(
  p: number,
  workshopX: number,
  workshopZ: number,
  chimneyLocalX: number,
  chimneyLocalZ: number,
  roadGroundY: number,
): FoxEscapePoseSample {
  const clamped = Math.max(0, Math.min(1, p));
  const chimX = workshopX + chimneyLocalX;
  const chimZ = workshopZ + chimneyLocalZ;
  const ridgeX = workshopX + 0.45;
  const ridgeY = computeWarehouseRoofTopY(0.45) + 0.04;
  const ridgeZ = workshopZ + 0.6;
  const eaveLocalX = 8.75;
  const eaveX = workshopX + eaveLocalX;
  const eaveY = computeWarehouseRoofTopY(eaveLocalX) + 0.04;
  const eaveZ = workshopZ + 2.2;
  const landX = 0;
  const landZ = workshopZ + 3.6;
  const sprintEndZ = workshopZ - 0.5;

  if (clamped < 0.34) {
    // 1. Hand-over-hand climb straight up out of the hollow chimney
    const u = Math.max(0, Math.min(1, clamped / 0.34));
    const ease = u * u * (3 - 2 * u);
    return {
      x: chimX,
      y: 6.2 + (10.88 - 6.2) * ease,
      z: chimZ,
      phase: 'chimney_exit',
      yaw: Math.PI * 0.85,
    };
  }
  if (clamped < 0.50) {
    // 2. Athletic hop from chimney rim over onto the right roof ridge (100% above roof!)
    const u = (clamped - 0.34) / 0.16;
    const ease = u * u * (3 - 2 * u);
    const x = chimX + (ridgeX - chimX) * ease;
    const z = chimZ + (ridgeZ - chimZ) * ease;
    const baseLineY = 10.88 + (ridgeY - 10.88) * ease;
    const hopLift = Math.sin(u * Math.PI) * 1.15;
    const localX = x - workshopX;
    const safeMinY = computeWarehouseRoofTopY(localX) + 0.04;
    return {
      x,
      y: Math.max(safeMinY, baseLineY + hopLift),
      z,
      phase: 'roof_hop',
      yaw: -Math.PI * 0.42,
    };
  }
  if (clamped < 0.72) {
    // 3. Controlled snowy roof-slide straight down the right pitched roof to the eave!
    const u = (clamped - 0.50) / 0.22;
    const accel = u * u * (1.8 - 0.8 * u);
    const localX = 0.45 + (eaveLocalX - 0.45) * accel;
    const x = workshopX + localX;
    const z = ridgeZ + (eaveZ - ridgeZ) * accel;
    const y = computeWarehouseRoofTopY(localX) + 0.04;
    return {
      x,
      y,
      z,
      phase: 'roof_slide',
      yaw: -Math.PI * 0.46,
    };
  }
  if (clamped < 0.91) {
    // 4. High parabolic launch off roof eave CLEARLY OVER security fence (x = -6.9, top = 2.2m) onto road!
    const u = (clamped - 0.72) / 0.19;
    const x = eaveX + (landX - eaveX) * u;
    const z = eaveZ + (landZ - eaveZ) * u;
    const linearY = eaveY + (roadGroundY - eaveY) * u;
    const jumpArc = Math.sin(u * Math.PI) * 3.15;
    return {
      x,
      y: Math.max(roadGroundY, linearY + jumpArc),
      z,
      phase: 'fence_leap',
      yaw: -Math.PI * 0.42 * (1 - u * 0.7),
    };
  }
  // 5. Cushioned road landing & sprint straight down the highway!
  const u = (clamped - 0.91) / 0.09;
  const ease = u * u * (3 - 2 * u);
  return {
    x: 0,
    y: roadGroundY,
    z: landZ + (sprintEndZ - landZ) * ease,
    phase: 'road_sprint',
    yaw: -0.14 * (1 - ease),
  };
}

/**
 * Exact surface height of a curved wooden launch ramp at normalized progress t in [0, 1]
 * (t = 0 at front entry edge, t = 1 at high launch lip). Shared identically with 3D mesh geometry!
 */
export function rampSurfaceHeightAtT(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return RAMP_BASE_Y + Math.pow(clamped, 1.32) * (RAMP_PEAK_Y - RAMP_BASE_Y);
}

/**
 * Exact incline slope dY/dDist along the wooden launch ramp for pitch alignment.
 */
export function rampSurfaceSlopeAtT(t: number, length: number): number {
  const clamped = Math.max(0.02, Math.min(1, t));
  return (1.32 * Math.pow(clamped, 0.32) * (RAMP_PEAK_Y - RAMP_BASE_Y)) / Math.max(0.1, length);
}

export interface RampSupportHit {
  obstacle: ObstacleBox;
  t: number;
  surfaceY: number;
  slope: number;
}

/**
 * Finds whether Santa is currently over a wooden launch ramp in his lane and returns
 * the exact deck height & progress t (0 = front entry, 1 = top launch crest).
 */
export function findActiveRampSupport(
  player: PlayerSimState,
  obstacles?: ObstacleBox[],
): RampSupportHit | null {
  if (!obstacles || player.wallRunSide !== 0) return null;
  for (const obs of obstacles) {
    if (obs.kind !== 'ramp') continue;
    if (Math.abs(player.x - laneToX(obs.lane)) > LANE_WIDTH * 0.48) continue;
    const totalLen = Math.max(0.1, obs.halfLength * 2);
    // obs.z goes from -halfLength (front entry at player z=0) to +halfLength (top crest at player z=0)
    const t = (obs.z + obs.halfLength) / totalLen;
    if (t >= -0.05 && t <= 1.06) {
      const surfaceY = rampSurfaceHeightAtT(t);
      const slope = rampSurfaceSlopeAtT(t, totalLen);
      return { obstacle: obs, t, surfaceY, slope };
    }
  }
  return null;
}

export function getStageChaseGoal(stage: number): number {
  const safeStage = Math.max(1, Math.floor(stage));
  // Generous thrilling chase (~65-85 seconds per stage instead of catching the Fox too quickly!)
  return 1350 + (safeStage - 1) * 420;
}

export function computeSpeedForDistance(
  distance: number,
  stage: number,
  boostActive: boolean,
  iceGlideActive = false,
): number {
  const stageBonus = Math.min(6.5, (Math.max(1, stage) - 1) * 2.2);
  const ramp = Math.min(11.0, distance * 0.014);
  const base = Math.min(MAX_SPEED, BASE_SPEED + stageBonus + ramp);
  let mult = 1;
  if (boostActive) mult *= 1.24;
  if (iceGlideActive) mult *= 1.12;
  return base * mult;
}

export function createInitialPlayerState(): PlayerSimState {
  return {
    lane: 0,
    x: 0,
    y: 0,
    vy: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    slideTimer: 0,
    slideBufferTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    boostTimer: 0,
    wallRunSide: 0,
    wallRunKind: null,
    wallRunTimer: 0,
    iceGlideTimer: 0,
    onRamp: false,
    rampSlope: 0,
    rampLaunchLockTimer: 0,
    jumpsUsed: 0,
    flipTimer: 0,
    fallingIntoAbyss: false,
    abyssFallTimer: 0,
    abyssRecoveryLane: 0,
    hearts: MAX_HEARTS,
    maxHearts: MAX_HEARTS,
  };
}

export function createInitialRunState(
  stage = 1,
  seed: number = Math.floor(Math.random() * 0x7fffffff) + 1,
): RunSimState {
  const cfg = getStageConfig(stage);
  return {
    stage: cfg.stage,
    biome: cfg.biome,
    isNight: cfg.isNight,
    isReversed: cfg.isReversed,
    runSeed: seed >>> 0,
    distance: 0,
    chaseProgressMeters: 0,
    chaseGoalMeters: getStageChaseGoal(cfg.stage),
    speed: computeSpeedForDistance(0, cfg.stage, false),
    coins: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    damageTaken: 0,
    elapsed: 0,
    foxLane: 0,
    foxZ: -17.5,
    foxBrownTurboUsed: false,
    foxBrownTurboTimer: 0,
    rewindEnergy: 0,
    outcome: 'none',
  };
}

export function getObstacleVerticalBounds(kind: ObstacleKind): {
  minY: number;
  maxY: number;
  defaultLength: number;
} {
  switch (kind) {
    case 'train':
    case 'moving_train':
      return { minY: 0, maxY: 3.65, defaultLength: 16.5 };
    case 'red_suv':
    case 'yellow_jeep':
    case 'gift_van':
      return { minY: 0, maxY: 2.35, defaultLength: 4.8 };
    case 'blue_car':
      return { minY: 0, maxY: 1.75, defaultLength: 4.5 };
    case 'skier':
      return { minY: 0, maxY: 2.05, defaultLength: 2.6 };
    case 'snowboarder':
      return { minY: 0, maxY: 1.95, defaultLength: 2.4 };
    case 'crate_gifts':
      return { minY: 0, maxY: 1.65, defaultLength: 2.2 };
    case 'snowman':
      return { minY: 0, maxY: 2.15, defaultLength: 1.6 };
    case 'barrier':
      return { minY: 0, maxY: 1.28, defaultLength: 1.25 };
    case 'log_pile':
      return { minY: 0, maxY: 1.05, defaultLength: 1.6 };
    case 'high_gate':
      return { minY: 1.22, maxY: 3.85, defaultLength: 1.1 };
    case 'ramp':
      return { minY: 0, maxY: 1.7, defaultLength: 6.4 };
    case 'ice_patch':
      return { minY: 0, maxY: 0.25, defaultLength: 4.4 };
  }
}

/**
 * Checks whether an adjacent brick apartment wall or billboard is in reach for wall-running!
 */
export function findActiveWallForSide(
  side: -1 | 1,
  walls: WallRunZone[],
): WallRunZone | null {
  for (const w of walls) {
    if (w.side !== side) continue;
    // Generous Z capture window so pressing toward wall right before or alongside it feels effortless!
    if (w.z - w.halfLength <= 1.2 && w.z + w.halfLength >= -1.8) {
      return w;
    }
  }
  return null;
}

export function tryStartWallRun(
  player: PlayerSimState,
  side: -1 | 1,
  walls: WallRunZone[],
): boolean {
  if (player.lane !== side) return false;
  // Player must JUMP onto the wall/billboard (never latch simply by pressing arrows on the ground!)
  if (player.grounded || player.y < WALL_RUN_MIN_JUMP_Y) return false;
  const wall = findActiveWallForSide(side, walls);
  if (!wall) return false;

  player.wallRunSide = side;
  player.wallRunKind = wall.kind;
  player.wallRunTimer = WALL_RUN_MAX_DURATION;
  player.grounded = false;
  player.slideTimer = 0;
  player.vy = 0;
  player.jumpsUsed = 0;
  player.flipTimer = 0;
  return true;
}

export function exitWallRun(
  player: PlayerSimState,
  launchJump = false,
): void {
  if (player.wallRunSide === 0) return;
  const side = player.wallRunSide;
  player.wallRunSide = 0;
  player.wallRunKind = null;
  player.wallRunTimer = 0;
  if (launchJump) {
    player.lane = 0;
    player.vy = JUMP_VELOCITY * 0.85;
    player.grounded = false;
    player.jumpsUsed = 1;
  } else {
    player.lane = side;
    player.vy = Math.max(player.vy, 5.2);
    player.grounded = false;
    player.jumpsUsed = 1;
  }
}

export interface PlayerStepInput {
  dt: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  slidePressed: boolean;
  walls?: WallRunZone[];
  obstacles?: ObstacleBox[];
}

export interface PlayerStepEvents {
  jumped: boolean;
  doubleJumped: boolean;
  landed: boolean;
  startedSlide: boolean;
  exitedWallRun: boolean;
  rampLaunched: boolean;
}

export function stepPlayerPhysics(
  player: PlayerSimState,
  input: PlayerStepInput,
): PlayerStepEvents {
  const dt = Math.min(Math.max(input.dt, 0), 0.05);
  const events: PlayerStepEvents = {
    jumped: false,
    doubleJumped: false,
    landed: false,
    startedSlide: false,
    exitedWallRun: false,
    rampLaunched: false,
  };

  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.hitFlashTimer > 0) player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  if (player.boostTimer > 0) player.boostTimer = Math.max(0, player.boostTimer - dt);
  if (player.iceGlideTimer > 0) player.iceGlideTimer = Math.max(0, player.iceGlideTimer - dt);
  if (player.flipTimer > 0) player.flipTimer = Math.max(0, player.flipTimer - dt);
  if (player.rampLaunchLockTimer > 0) {
    player.rampLaunchLockTimer = Math.max(0, player.rampLaunchLockTimer - dt);
  }

  // Active plunge down into a missed wall-only abyssal chasm!
  if (player.fallingIntoAbyss) {
    player.abyssFallTimer += dt;
    player.grounded = false;
    player.onRamp = false;
    player.wallRunSide = 0;
    player.wallRunKind = null;
    player.vy = Math.min(player.vy, -4.5) - GRAVITY * 0.9 * dt;
    player.y = Math.max(-10.5, player.y + player.vy * dt);
    return events;
  }

  if (input.jumpPressed) {
    player.jumpBufferTimer = INPUT_BUFFER_TIME;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (input.slidePressed) {
    player.slideBufferTimer = INPUT_BUFFER_TIME;
  } else if (player.slideBufferTimer > 0) {
    player.slideBufferTimer = Math.max(0, player.slideBufferTimer - dt);
  }

  // Active Wall-Run Kinematics (running sideways along brick apartment wall, billboard, or giant snowdrift!)
  if (player.wallRunSide !== 0) {
    const side = player.wallRunSide;
    player.onRamp = false;
    player.rampSlope = 0;
    player.wallRunTimer = Math.max(0, player.wallRunTimer - dt);
    const activeWall = input.walls ? findActiveWallForSide(side, input.walls) : null;

    if (input.jumpPressed) {
      exitWallRun(player, true);
      player.jumpBufferTimer = 0;
      events.jumped = true;
      events.exitedWallRun = true;
    } else if (input.slidePressed || player.wallRunTimer <= 0 || (input.walls && !activeWall)) {
      exitWallRun(player, false);
      events.exitedWallRun = true;
    } else {
      const targetWallX = side * WALL_RUN_X_OFFSET;
      const targetWallY = activeWall ? activeWall.runHeight : WALL_RUN_HEIGHT;
      const alpha = 1 - Math.exp(-16 * dt);
      player.x += (targetWallX - player.x) * alpha;
      player.y += (targetWallY - player.y) * alpha;
      player.vy = 0;
      player.grounded = false;
      player.jumpsUsed = 0;
      return events;
    }
  }

  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
    player.jumpsUsed = 0;
  } else if (player.coyoteTimer > 0) {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Smooth lateral damping toward target lane X first so ramp detection uses up-to-date X
  const targetX = laneToX(player.lane);
  const lateralAlpha = 1 - Math.exp(-18 * dt);
  player.x += (targetX - player.x) * lateralAlpha;
  if (Math.abs(targetX - player.x) < 0.005) {
    player.x = targetX;
  }

  // Check solid wooden launch ramp deck support underneath Santa
  const rampSupport = findActiveRampSupport(player, input.obstacles);
  const canRideRamp = rampSupport !== null && !rampSupport.obstacle.hit;

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    // Primary Ground / Coyote Jump
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.onRamp = false;
    player.rampSlope = 0;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.slideTimer = 0;
    player.jumpsUsed = 1;
    events.jumped = true;
  } else if (
    input.jumpPressed &&
    !player.grounded &&
    player.coyoteTimer <= 0 &&
    player.jumpsUsed < 2
  ) {
    // Mid-Air Double Jump Forward Somersault ("САЛЬТО!")
    player.vy = DOUBLE_JUMP_VELOCITY;
    player.grounded = false;
    player.onRamp = false;
    player.rampSlope = 0;
    player.jumpBufferTimer = 0;
    player.slideTimer = 0;
    player.jumpsUsed = 2;
    player.flipTimer = DOUBLE_JUMP_FLIP_DURATION;
    player.rampLaunchLockTimer = 0.28;
    events.doubleJumped = true;
  }

  if (player.slideBufferTimer > 0 && !player.grounded && player.y > 0.25) {
    player.vy = Math.min(player.vy, FAST_FALL_VELOCITY);
    player.rampLaunchLockTimer = 0;
    player.flipTimer = 0;
  }

  if (player.slideBufferTimer > 0 && player.grounded) {
    player.slideTimer = SLIDE_DURATION;
    player.slideBufferTimer = 0;
    events.startedSlide = true;
  } else if (player.slideTimer > 0) {
    player.slideTimer = Math.max(0, player.slideTimer - dt);
  }

  // Variable jump height cut ONLY applies to primary jumps, NEVER to ramp launches or double-jump somersaults!
  if (!input.jumpHeld && player.rampLaunchLockTimer <= 0 && player.vy > 7.0) {
    player.vy *= 0.56;
  }

  // Solid Curved Ramp Riding -> Smooth Crest Launch at Top Lip (t >= 0.88)!
  if (canRideRamp && rampSupport && !events.jumped && !events.doubleJumped) {
    if (rampSupport.t >= 0.88 && player.y <= RAMP_PEAK_Y + 0.65) {
      rampSupport.obstacle.hit = true;
      player.y = Math.max(player.y, RAMP_PEAK_Y);
      player.vy = RAMP_LAUNCH_VELOCITY;
      player.rampLaunchLockTimer = 0.48;
      player.grounded = false;
      player.onRamp = false;
      player.rampSlope = 0;
      player.slideTimer = 0;
      player.jumpsUsed = 1;
      events.rampLaunched = true;
      return events;
    }

    if (player.y <= rampSupport.surfaceY + 0.25 && player.vy <= 1.2) {
      const wasAirborne = !player.grounded && !player.onRamp;
      player.y = rampSupport.surfaceY;
      player.vy = 0;
      player.grounded = true;
      player.onRamp = true;
      player.rampSlope = rampSupport.slope;
      player.jumpsUsed = 0;
      player.flipTimer = 0;
      if (wasAirborne) {
        events.landed = true;
      }
      return events;
    }
  }

  if (player.onRamp && !canRideRamp) {
    player.onRamp = false;
    player.rampSlope = 0;
    if (player.y > 0.08) {
      player.grounded = false;
    }
  }

  const floorY = canRideRamp && rampSupport ? rampSupport.surfaceY : 0;

  if (!player.grounded || player.vy > 0 || player.y > floorY) {
    player.y += player.vy * dt;
    player.vy -= GRAVITY * dt;
    if (player.y <= floorY) {
      player.y = floorY;
      player.vy = 0;
      player.grounded = true;
      player.onRamp = floorY > 0;
      player.rampSlope = floorY > 0 && rampSupport ? rampSupport.slope : 0;
      player.jumpsUsed = 0;
      player.flipTimer = 0;
      events.landed = true;
      if (player.slideBufferTimer > 0) {
        player.slideTimer = SLIDE_DURATION;
        player.slideBufferTimer = 0;
        events.startedSlide = true;
      }
    }
  }

  return events;
}

export function getPlayerHeight(player: PlayerSimState): number {
  return player.slideTimer > 0 ? PLAYER_SLIDE_HEIGHT : PLAYER_STAND_HEIGHT;
}

/**
 * Advances dynamic obstacle trajectories:
 * - `'straight'`: classic forward motion along assigned lane
 * - `'rail_enter'` / `'rail_exit'`: train curves smoothly onto/off outer track along curved railway spur
 * - `'cross_traffic'`: cars & trains drive perpendicularly across winter highway / railway level crossings
 */
export function updateDynamicObstacleMotion(
  obstacle: ObstacleBox,
  forwardStep: number,
  dt: number,
): void {
  const mode = obstacle.motionMode ?? 'straight';

  if (mode === 'rail_enter' || mode === 'rail_exit') {
    if (obstacle.spurAnchorZ === undefined) {
      obstacle.spurAnchorZ = obstacle.z;
    }
    obstacle.spurAnchorZ += forwardStep;
    obstacle.z += forwardStep + obstacle.extraSpeed * dt;

    const side: -1 | 1 = obstacle.lateralSide ?? (obstacle.lane < 0 ? -1 : 1);
    const laneX = side * LANE_WIDTH;
    const farX = side * (LANE_WIDTH + 13.5);
    const zSpan = 34;

    const rawU = (obstacle.z - (obstacle.spurAnchorZ - zSpan / 2)) / zSpan;
    const u = Math.max(0, Math.min(1, rawU));
    const smooth = u * u * (3 - 2 * u);

    const startX = mode === 'rail_enter' ? farX : laneX;
    const endX = mode === 'rail_enter' ? laneX : farX;
    obstacle.currentX = startX + (endX - startX) * smooth;

    const dxDu = (endX - startX) * 6 * u * (1 - u);
    obstacle.yaw = Math.atan2(dxDu, zSpan);
    return;
  }

  if (mode === 'cross_traffic') {
    obstacle.z += forwardStep;
    const speed = obstacle.crossSpeed ?? 11.5;
    const span = obstacle.crossHalfSpan ?? 64;
    let nextX = (obstacle.currentX ?? 0) + speed * dt;
    if (speed > 0 && nextX > span) {
      nextX = -span;
    } else if (speed < 0 && nextX < -span) {
      nextX = span;
    }
    obstacle.currentX = nextX;
    obstacle.yaw = speed >= 0 ? Math.PI / 2 : -Math.PI / 2;
    return;
  }

  obstacle.z += forwardStep + obstacle.extraSpeed * dt;
  obstacle.currentX = laneToX(obstacle.lane);
  obstacle.yaw = 0;
}

/**
 * Prevents fast oncoming vehicles/trains/skiers from overtaking and clipping through
 * slower or static obstacles occupying the same lane!
 */
export function enforceSameLaneClearance(obstacles: ObstacleBox[]): void {
  for (let i = 0; i < obstacles.length; i++) {
    const a = obstacles[i];
    if (a.hit || a.motionMode === 'cross_traffic' || a.kind === 'ice_patch') continue;
    const ax = a.currentX ?? laneToX(a.lane);
    for (let j = 0; j < obstacles.length; j++) {
      if (i === j) continue;
      const b = obstacles[j];
      if (b.hit || b.motionMode === 'cross_traffic' || b.kind === 'ice_patch') continue;
      const bx = b.currentX ?? laneToX(b.lane);
      if (Math.abs(ax - bx) > LANE_WIDTH * 0.55) continue;
      // If `a` is behind `b` (more negative Z) and moving faster toward +Z, hold safe clearance!
      if (a.z < b.z) {
        const minGap = a.halfLength + b.halfLength + 3.2;
        if (b.z - a.z < minGap) {
          a.z = b.z - minGap;
          if (a.extraSpeed > b.extraSpeed) {
            a.extraSpeed = b.extraSpeed;
          }
        }
      }
    }
  }
}

/**
 * Evaluates interaction with an obstacle box:
 * - `'ramp'`: launches Santa high into the air instead of hurting!
 * - `'ice_patch'`: triggers slick icy speed-glide boost with frost sparks instead of lethal damage!
 * - Wall-running keeps Santa safely elevated on the side wall above lane hazards!
 */
export function evaluateObstacleInteraction(
  player: PlayerSimState,
  obstacle: ObstacleBox,
): 'none' | 'damage' | 'ramp_launch' | 'ice_glide' {
  if (obstacle.hit) return 'none';

  // While wall-running along side brick buildings or billboards, Santa vaults cleanly past road hazards!
  if (player.wallRunSide !== 0) {
    return 'none';
  }

  const obsX = obstacle.currentX !== undefined ? obstacle.currentX : laneToX(obstacle.lane);
  const lateralReach =
    obstacle.halfWidthX !== undefined ? obstacle.halfWidthX + 0.42 : LANE_WIDTH * 0.36;
  if (Math.abs(player.x - obsX) > lateralReach) {
    return 'none';
  }

  const zOverlap = Math.abs(obstacle.z) < obstacle.halfLength + PLAYER_HALF_DEPTH * 0.72;
  if (!zOverlap) return 'none';

  if (obstacle.kind === 'ramp') {
    // Ramps are solid climbable surfaces handled continuously in stepPlayerPhysics;
    // only report 'ramp_launch' once Santa reaches the top launch crest (t >= 0.88)!
    const totalLen = Math.max(0.1, obstacle.halfLength * 2);
    const t = (obstacle.z + obstacle.halfLength) / totalLen;
    if (t >= 0.88 && t <= 1.08 && player.y < RAMP_PEAK_Y + 0.8) {
      return 'ramp_launch';
    }
    return 'none';
  }

  if (obstacle.kind === 'ice_patch') {
    if (player.y < 0.35) {
      return 'ice_glide';
    }
    return 'none';
  }

  const playerMinY = player.y;
  const playerMaxY = player.y + getPlayerHeight(player);

  const verticalOverlap =
    playerMaxY > obstacle.minY + 0.14 && playerMinY < obstacle.maxY - 0.14;

  return verticalOverlap ? 'damage' : 'none';
}

/** Backwards-compatible boolean collision helper used by unit tests */
export function checkObstacleCollision(
  player: PlayerSimState,
  obstacle: ObstacleBox,
): boolean {
  return evaluateObstacleInteraction(player, obstacle) === 'damage';
}

/**
 * Evaluates whether Santa dropped into a wall-only abyssal chasm across all 3 road lanes.
 * Safe ONLY when wall-running on `gap.requiredWallSide` OR soaring high above (`y >= 1.25`).
 */
export function evaluateTrackGapCollision(
  player: PlayerSimState,
  gap: TrackGapZone,
): boolean {
  if (gap.triggered) return false;
  if (Math.abs(gap.z) >= gap.halfLength - 0.85) return false;
  if (player.wallRunSide === gap.requiredWallSide) return false;
  if (player.y >= 1.25) return false;
  return true;
}

export function applyRampLaunch(player: PlayerSimState, run: RunSimState): void {
  player.y = Math.max(player.y, RAMP_PEAK_Y);
  player.vy = RAMP_LAUNCH_VELOCITY;
  player.rampLaunchLockTimer = 0.48;
  player.grounded = false;
  player.onRamp = false;
  player.rampSlope = 0;
  player.slideTimer = 0;
  run.score += 45;
  run.chaseProgressMeters += 6;
}

export function applyIceGlide(player: PlayerSimState, run: RunSimState): void {
  player.iceGlideTimer = 1.35;
  run.score += 20;
  run.chaseProgressMeters += 4;
}

export function applyObstacleHit(
  player: PlayerSimState,
  run: RunSimState,
): { tookDamage: boolean; defeated: boolean } {
  if (player.invulnTimer > 0 || run.outcome !== 'none') {
    return { tookDamage: false, defeated: false };
  }

  if (player.boostTimer > 0) {
    player.boostTimer = 0;
    player.invulnTimer = 0.75;
    player.hitFlashTimer = 0.25;
    return { tookDamage: false, defeated: false };
  }

  player.hearts = Math.max(0, player.hearts - 1);
  player.invulnTimer = INVULN_DURATION;
  player.hitFlashTimer = 0.35;
  run.damageTaken += 1;
  run.combo = 0;
  run.chaseProgressMeters = Math.max(0, run.chaseProgressMeters - 36);

  if (player.hearts <= 0) {
    run.outcome = 'defeat';
    return { tookDamage: true, defeated: true };
  }
  return { tookDamage: true, defeated: false };
}

export function applyCoinPickup(
  player: PlayerSimState,
  run: RunSimState,
  isFrostCrystal = false,
): { caughtFox: boolean } {
  if (run.outcome !== 'none') return { caughtFox: false };

  const gained = isFrostCrystal ? 5 : 1;
  run.coins += gained;
  run.combo += 1;
  if (run.combo > run.maxCombo) run.maxCombo = run.combo;

  // Charge Time Rewind superpower energy from collected coins!
  run.rewindEnergy = Math.min(1, run.rewindEnergy + gained / REWIND_COINS_TO_FULL);

  const comboBonus = Math.min(20, Math.floor(run.combo / 5) * 5);
  run.score += (isFrostCrystal ? 80 : 15) + comboBonus;
  run.chaseProgressMeters += isFrostCrystal ? 12 : 1.5;

  if (isFrostCrystal) {
    player.boostTimer = BOOST_DURATION;
  }

  return checkChaseVictory(run);
}

/**
 * Restores +1 heart when Santa picks up one of the 3 rare level heart pickups
 * (or awards bonus score & rewind energy if already at full health).
 */
export function applyHeartPickup(
  player: PlayerSimState,
  run: RunSimState,
): { healed: boolean } {
  if (run.outcome !== 'none') return { healed: false };
  if (player.hearts < player.maxHearts) {
    player.hearts = Math.min(player.maxHearts, player.hearts + 1);
    run.score += 60;
    return { healed: true };
  }
  run.score += 120;
  run.rewindEnergy = Math.min(1, run.rewindEnergy + 0.22);
  return { healed: false };
}

export function advanceRunDistance(
  player: PlayerSimState,
  run: RunSimState,
  dt: number,
): { caughtFox: boolean; triggeredBrownTurbo: boolean } {
  if (run.outcome !== 'none') return { caughtFox: false, triggeredBrownTurbo: false };

  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  run.elapsed += clampedDt;
  run.speed = computeSpeedForDistance(
    run.distance,
    run.stage,
    player.boostTimer > 0,
    player.iceGlideTimer > 0,
  );

  const deltaDist = run.speed * clampedDt;
  run.distance += deltaDist;
  run.score += deltaDist * (player.wallRunSide !== 0 ? 2.4 : 1.4);

  let triggeredBrownTurbo = false;
  if (run.foxBrownTurboTimer > 0) {
    run.foxBrownTurboTimer = Math.max(0, run.foxBrownTurboTimer - clampedDt);
    // Fox rockets forward at 2x speed during Brown Turbo, widening the gap dramatically!
    run.chaseProgressMeters = Math.max(
      run.chaseGoalMeters * 0.52,
      run.chaseProgressMeters - deltaDist * 0.62,
    );
  } else {
    // Balanced chase progression so chasing the Fox feels exciting & sustained!
    const chaseFactor =
      player.boostTimer > 0 ? 0.94 : player.wallRunSide !== 0 ? 0.78 : 0.56;
    run.chaseProgressMeters += deltaDist * chaseFactor;

    // One-time hilarious Fox "Brown Turbo" escape boost on first "almost caught!"
    if (
      !run.foxBrownTurboUsed &&
      computeChaseProgress(run) >= FOX_BROWN_TURBO_THRESHOLD
    ) {
      run.foxBrownTurboUsed = true;
      run.foxBrownTurboTimer = FOX_BROWN_TURBO_DURATION;
      triggeredBrownTurbo = true;
    }
  }

  const vic = checkChaseVictory(run);
  return { caughtFox: vic.caughtFox, triggeredBrownTurbo };
}

export function computeChaseProgress(run: RunSimState): number {
  if (run.chaseGoalMeters <= 0) return 1;
  return Math.max(0, Math.min(1, run.chaseProgressMeters / run.chaseGoalMeters));
}

export function checkChaseVictory(run: RunSimState): { caughtFox: boolean } {
  if (run.outcome !== 'none') return { caughtFox: false };
  if (run.chaseProgressMeters >= run.chaseGoalMeters) {
    run.chaseProgressMeters = run.chaseGoalMeters;
    run.outcome = 'victory';
    run.score += 350 + run.stage * 150;
    return { caughtFox: true };
  }
  return { caughtFox: false };
}

function mirrorSegmentSpec(spec: SegmentSpawnSpec): SegmentSpawnSpec {
  const flipLane = (l: LaneIndex): LaneIndex => (l === 0 ? 0 : (-l as LaneIndex));
  return {
    ...spec,
    obstacles: spec.obstacles.map((o) => ({
      ...o,
      lane: flipLane(o.lane),
      lateralSide: o.lateralSide !== undefined ? ((-o.lateralSide) as -1 | 1) : undefined,
      crossSpeed: o.crossSpeed !== undefined ? -o.crossSpeed : undefined,
      initialX: o.initialX !== undefined ? -o.initialX : undefined,
    })),
    walls: spec.walls.map((w) => ({
      ...w,
      side: (-w.side) as -1 | 1,
    })),
    gaps: spec.gaps.map((g) => ({
      ...g,
      requiredWallSide: (-g.requiredWallSide) as -1 | 1,
    })),
    coins: spec.coins.map((c) => ({
      ...c,
      lane: flipLane(c.lane),
      customX: c.customX !== undefined ? -c.customX : undefined,
    })),
  };
}

/**
 * Spacious, truly procedural winter scenario generator (54m segment spacing):
 * - Every run uses a fresh PRNG seed so even early segments vary every run!
 * - Stage 1 (City), Stage 2 (Forest), Stage 3 (Night City), Stage 4 (Reversed Night Forest)
 * - Dynamic interactive trains switching onto/off the track via curved railway spurs
 * - Perpendicular Winter Highway Intersections, Railway Level Crossings & Ski Trails
 * - Strict safe-lane guarantee on every segment!
 */
export function generateSegmentPattern(
  segmentIndex: number,
  stage: number,
  rng: () => number = Math.random,
): SegmentSpawnSpec {
  const stageCfg = getStageConfig(stage);
  const spec = generateBaseSegmentPattern(segmentIndex, stageCfg.stage, stageCfg.biome, rng);

  // Strictly 3 rare life-restoring Heart pickups scattered evenly across each stage!
  if ((HEART_PICKUP_SEGMENTS as readonly number[]).includes(segmentIndex)) {
    const gap = spec.gaps[0];
    if (gap) {
      spec.coins.push({
        lane: gap.requiredWallSide,
        customX: gap.requiredWallSide * WALL_RUN_X_OFFSET,
        zOffset: gap.zOffset,
        y: WALL_RUN_HEIGHT + 0.85,
        isHeartPickup: true,
      });
    } else {
      const blockedNear = new Set(
        spec.obstacles
          .filter((o) => Math.abs(o.zOffset - -18) < 5.5)
          .map((o) => o.lane),
      );
      const heartLane: LaneIndex =
        !blockedNear.has(0) ? 0 : !blockedNear.has(-1) ? -1 : 1;
      spec.coins.push({
        lane: heartLane,
        zOffset: -18,
        y: 1.32,
        isHeartPickup: true,
      });
    }
  }

  return stageCfg.isReversed ? mirrorSegmentSpec(spec) : spec;
}

function generateBaseSegmentPattern(
  segmentIndex: number,
  stage: number,
  biome: BiomeKind,
  rng: () => number,
): SegmentSpawnSpec {
  const lanes: LaneIndex[] = [-1, 0, 1];
  const isForest = biome === 'forest';
  const obstacles: SegmentSpawnSpec['obstacles'] = [];
  const walls: SegmentSpawnSpec['walls'] = [];
  const crossings: SegmentSpawnSpec['crossings'] = [];
  const gaps: SegmentSpawnSpec['gaps'] = [];
  const coins: SegmentSpawnSpec['coins'] = [];
  let hasTunnel = false;
  let tunnelZOffset = -22;

  // Segments 0 & 1: 100% clear center lane for safe opening seconds
  if (segmentIndex <= 1) {
    for (let i = 0; i < 5; i++) {
      coins.push({ lane: 0, zOffset: -i * 4.4, y: 1.05 });
    }
    return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
  }

  const pickWallKind = (cityKind: 'brick_building' | 'billboard') =>
    isForest ? ('snowdrift_wall' as const) : cityKind;

  // Segment 2: Procedurally varied Opening Showcase (Center lane stays 100% open & safe!)
  if (segmentIndex === 2) {
    const flip = rng() < 0.5 ? -1 : 1;
    const leftSide: LaneIndex = (-flip) as LaneIndex;
    const rightSide: LaneIndex = flip as LaneIndex;
    const zJitterA = (rng() - 0.5) * 4.0;
    const zJitterB = (rng() - 0.5) * 4.0;

    obstacles.push({ kind: 'ice_patch', lane: leftSide, zOffset: 15 + zJitterA, length: 4.6, extraSpeed: 0 });
    obstacles.push({
      kind: rng() < 0.55 ? 'log_pile' : 'barrier',
      lane: rightSide,
      zOffset: 13 + zJitterB,
      length: 1.6,
      extraSpeed: 0,
    });
    obstacles.push({
      kind: isForest ? 'snowman' : rng() < 0.55 ? 'crate_gifts' : 'snowman',
      lane: leftSide,
      zOffset: 2 + zJitterB * 0.5,
      length: 2.2,
      extraSpeed: 0,
    });
    obstacles.push({
      kind: rng() < 0.5 ? 'barrier' : 'log_pile',
      lane: rightSide,
      zOffset: 1 + zJitterA * 0.5,
      length: 1.3,
      extraSpeed: 0,
    });

    if (isForest) {
      obstacles.push({
        kind: rng() < 0.5 ? 'snowboarder' : 'skier',
        lane: rightSide,
        zOffset: -12,
        length: 2.6,
        extraSpeed: 3.5 + rng() * 1.5,
      });
      obstacles.push({
        kind: rng() < 0.5 ? 'skier' : 'snowboarder',
        lane: leftSide,
        zOffset: -20,
        length: 2.8,
        extraSpeed: 4.2 + rng() * 1.4,
      });
      obstacles.push({ kind: 'snowman', lane: rightSide, zOffset: -26, length: 1.6, extraSpeed: 0 });
      obstacles.push({ kind: 'ramp', lane: rightSide, zOffset: -36, length: 6.4, extraSpeed: 0 });
      walls.push({ side: -1, kind: 'snowdrift_wall', zOffset: -8, length: 24 });
      walls.push({ side: 1, kind: 'snowdrift_wall', zOffset: -10, length: 20 });
    } else {
      const carChoices: ObstacleKind[] = ['red_suv', 'yellow_jeep', 'blue_car', 'gift_van'];
      const pickedCar = carChoices[Math.floor(rng() * carChoices.length)];
      obstacles.push({ kind: pickedCar, lane: rightSide, zOffset: -12, length: 4.8, extraSpeed: 0 });
      obstacles.push({ kind: 'train', lane: leftSide, zOffset: -20, length: 17.5, extraSpeed: 0 });
      obstacles.push({ kind: 'snowman', lane: rightSide, zOffset: -27, length: 1.6, extraSpeed: 0 });
      obstacles.push({ kind: 'ramp', lane: rightSide, zOffset: -36, length: 6.4, extraSpeed: 0 });
      walls.push({ side: leftSide as -1 | 1, kind: 'brick_building', zOffset: -8, length: 24 });
      walls.push({ side: rightSide as -1 | 1, kind: 'billboard', zOffset: -10, length: 18 });
      hasTunnel = true;
      tunnelZOffset = -44;
    }

    coins.push({ lane: -1, zOffset: 22, y: 1.05 });
    coins.push({ lane: 1, zOffset: 22, y: 1.05 });
    for (let i = 0; i < 6; i++) {
      coins.push({ lane: 0, zOffset: 10 - i * 4.6, y: 1.05 });
    }
    const wallCoinSide = leftSide as -1 | 1;
    for (let i = 0; i < 4; i++) {
      coins.push({
        lane: wallCoinSide,
        customX: wallCoinSide * WALL_RUN_X_OFFSET,
        zOffset: -2 - i * 4.4,
        y: WALL_RUN_HEIGHT + 0.4,
      });
    }
    return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
  }

  // Segment 3: Procedurally Varied Ramp + Dynamic Express Train / Slalom Skiers + Flanking Wall!
  if (segmentIndex === 3) {
    const railSide: -1 | 1 = rng() < 0.5 ? -1 : 1;
    const oppSide: -1 | 1 = (-railSide) as -1 | 1;
    const rampLane: LaneIndex = rng() < 0.65 ? 0 : oppSide;

    if (isForest) {
      obstacles.push({
        kind: rng() < 0.5 ? 'skier' : 'snowboarder',
        lane: railSide,
        zOffset: 8,
        length: 2.8,
        extraSpeed: 3.8 + rng() * 1.4,
      });
      obstacles.push({
        kind: rng() < 0.5 ? 'snowboarder' : 'skier',
        lane: oppSide,
        zOffset: 2,
        length: 2.6,
        extraSpeed: 3.4 + rng() * 1.4,
      });
      obstacles.push({ kind: 'ramp', lane: rampLane, zOffset: -14, length: 6.4, extraSpeed: 0 });
      obstacles.push({
        kind: rng() < 0.5 ? 'skier' : 'snowboarder',
        lane: railSide,
        zOffset: -26,
        length: 2.8,
        extraSpeed: 5.0 + rng() * 1.4,
      });
      walls.push({ side: oppSide, kind: 'snowdrift_wall', zOffset: -12, length: 22 });
    } else {
      const carPool: ObstacleKind[] = ['yellow_jeep', 'gift_van', 'red_suv', 'blue_car'];
      const carA = carPool[Math.floor(rng() * carPool.length)];
      const carB = carPool[Math.floor(rng() * carPool.length)];
      obstacles.push({ kind: carA, lane: railSide, zOffset: 10, length: 4.8, extraSpeed: 0 });
      obstacles.push({ kind: carB, lane: oppSide, zOffset: 2, length: 4.8, extraSpeed: 0 });
      obstacles.push({ kind: 'ramp', lane: rampLane, zOffset: -14, length: 6.4, extraSpeed: 0 });
      obstacles.push({
        kind: 'moving_train',
        lane: railSide,
        zOffset: -24,
        length: 17.5,
        extraSpeed: 5.0 + rng() * 1.5,
        motionMode: rng() < 0.5 ? 'rail_exit' : 'rail_enter',
        lateralSide: railSide,
      });
      walls.push({
        side: oppSide,
        kind: rng() < 0.55 ? 'brick_building' : 'billboard',
        zOffset: -12,
        length: 22,
      });
    }

    coins.push({ lane: rampLane, zOffset: -12.2, y: 1.2 });
    coins.push({ lane: rampLane, zOffset: -14.6, y: 1.9 });
    coins.push({ lane: rampLane, zOffset: -17.0, y: 2.65 });
    coins.push({ lane: rampLane, zOffset: -20.0, y: 3.9 });
    coins.push({ lane: rampLane, zOffset: -23.2, y: 4.55 });
    coins.push({ lane: rampLane, zOffset: -26.4, y: 3.8 });

    for (let i = 0; i < 4; i++) {
      coins.push({
        lane: oppSide,
        customX: oppSide * WALL_RUN_X_OFFSET,
        zOffset: -4 - i * 4.4,
        y: WALL_RUN_HEIGHT + 0.4,
      });
    }
    return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
  }

  // Segment 4: First Perpendicular Crossing (Highway Cars in City / Alpine Ski Trail in Forest!)
  if (segmentIndex === 4) {
    const dirSign = rng() < 0.5 ? 1 : -1;
    if (isForest) {
      crossings.push({ kind: 'ski_crossing', zOffset: -12 });
      obstacles.push({
        kind: rng() < 0.5 ? 'skier' : 'snowboarder',
        lane: 0,
        zOffset: -14.5,
        length: 2.2,
        extraSpeed: 0,
        motionMode: 'cross_traffic',
        crossSpeed: dirSign * (11.5 + rng() * 2.2),
        initialX: -dirSign * (12 + rng() * 6),
      });
      obstacles.push({
        kind: rng() < 0.5 ? 'snowboarder' : 'skier',
        lane: 0,
        zOffset: -9.5,
        length: 2.2,
        extraSpeed: 0,
        motionMode: 'cross_traffic',
        crossSpeed: -dirSign * (11.0 + rng() * 2.2),
        initialX: dirSign * (13 + rng() * 6),
      });
    } else {
      const carPool: ObstacleKind[] = ['red_suv', 'yellow_jeep', 'blue_car', 'gift_van'];
      crossings.push({ kind: 'highway_crossing', zOffset: -12 });
      obstacles.push({
        kind: carPool[Math.floor(rng() * carPool.length)],
        lane: 0,
        zOffset: -14.5,
        length: 2.3,
        extraSpeed: 0,
        motionMode: 'cross_traffic',
        crossSpeed: dirSign * (11.5 + rng() * 2.4),
        initialX: -dirSign * (12 + rng() * 6),
      });
      obstacles.push({
        kind: carPool[Math.floor(rng() * carPool.length)],
        lane: 0,
        zOffset: -9.5,
        length: 2.2,
        extraSpeed: 0,
        motionMode: 'cross_traffic',
        crossSpeed: -dirSign * (10.8 + rng() * 2.4),
        initialX: dirSign * (14 + rng() * 6),
      });
    }
    const coinLane = lanes[Math.floor(rng() * 3)];
    for (let i = 0; i < 5; i++) {
      coins.push({ lane: coinLane, zOffset: 10 - i * 4.5, y: 1.05 });
    }
    coins.push({ lane: 0, zOffset: -26, y: 1.25, isFrostCrystal: true });
    return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
  }

  // Dynamic Wall-Only Track Topology!
  // Segment 5 (Right-Only Wall-Run Canyon), Segment 8 (Left-Only Wall-Run Canyon),
  // and recurring every 6 segments with procedural side variation!
  const isRightOnlyCanyon = segmentIndex === 5 || (segmentIndex > 8 && segmentIndex % 6 === 5);
  const isLeftOnlyCanyon = segmentIndex === 8 || (segmentIndex > 8 && segmentIndex % 6 === 2);
  if (isRightOnlyCanyon || isLeftOnlyCanyon) {
    const wallSide: -1 | 1 =
      segmentIndex === 5
        ? 1
        : segmentIndex === 8
          ? -1
          : rng() < 0.5
            ? 1
            : -1;
    const wallKind = pickWallKind(rng() < 0.55 ? 'brick_building' : 'billboard');

    gaps.push({
      zOffset: -16,
      length: 17.5,
      requiredWallSide: wallSide,
    });

    walls.push({
      side: wallSide,
      kind: wallKind,
      zOffset: -16,
      length: 30,
    });

    obstacles.push({
      kind: 'ramp',
      lane: wallSide,
      zOffset: 4.5,
      length: 6.4,
      extraSpeed: 0,
    });

    coins.push({ lane: wallSide, zOffset: 12.0, y: 1.05 });
    coins.push({ lane: wallSide, zOffset: 8.5, y: 1.05 });
    for (let i = 0; i < 6; i++) {
      coins.push({
        lane: wallSide,
        customX: wallSide * WALL_RUN_X_OFFSET,
        zOffset: -4 - i * 4.4,
        y: WALL_RUN_HEIGHT + 0.4,
      });
    }
    coins.push({ lane: 0, zOffset: -33, y: 1.25, isFrostCrystal: true });

    return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
  }

  // Procedural spacious winter mix (every 4th segment = Perpendicular Crossing!)
  if (segmentIndex % 4 === 1) {
    const crossZ = -14;
    if (isForest) {
      crossings.push({ kind: 'ski_crossing', zOffset: crossZ });
      obstacles.push({
        kind: rng() < 0.5 ? 'skier' : 'snowboarder',
        lane: 0,
        zOffset: crossZ - 2.6,
        length: 2.2,
        extraSpeed: 0,
        motionMode: 'cross_traffic',
        crossSpeed: 12.0 + stage * 0.8,
        initialX: -16 + rng() * 10,
      });
      obstacles.push({
        kind: rng() < 0.5 ? 'snowboarder' : 'skier',
        lane: 0,
        zOffset: crossZ + 2.6,
        length: 2.2,
        extraSpeed: 0,
        motionMode: 'cross_traffic',
        crossSpeed: -(11.2 + stage * 0.8),
        initialX: 14 - rng() * 10,
      });
    } else {
      const isRail = segmentIndex % 8 === 5;
      crossings.push({
        kind: isRail ? 'railway_crossing' : 'highway_crossing',
        zOffset: crossZ,
      });

      if (isRail) {
        const dir: -1 | 1 = rng() < 0.5 ? 1 : -1;
        obstacles.push({
          kind: 'moving_train',
          lane: 0,
          zOffset: crossZ,
          length: 2.7,
          extraSpeed: 0,
          motionMode: 'cross_traffic',
          crossSpeed: dir * (13.5 + stage * 1.1),
          initialX: -dir * 18,
        });
      } else {
        const carPool: ObstacleKind[] = ['red_suv', 'yellow_jeep', 'blue_car', 'gift_van'];
        const c1 = carPool[Math.floor(rng() * carPool.length)];
        const c2 = carPool[Math.floor(rng() * carPool.length)];
        obstacles.push({
          kind: c1,
          lane: 0,
          zOffset: crossZ - 2.6,
          length: 2.3,
          extraSpeed: 0,
          motionMode: 'cross_traffic',
          crossSpeed: 11.5 + stage * 0.9,
          initialX: -16 + rng() * 10,
        });
        obstacles.push({
          kind: c2,
          lane: 0,
          zOffset: crossZ + 2.6,
          length: 2.3,
          extraSpeed: 0,
          motionMode: 'cross_traffic',
          crossSpeed: -(10.8 + stage * 0.9),
          initialX: 14 - rng() * 10,
        });
      }
    }

    const coinLane = lanes[Math.floor(rng() * 3)];
    for (let i = 0; i < 5; i++) {
      coins.push({ lane: coinLane, zOffset: 12 - i * 5.0, y: 1.05 });
    }
    return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
  }

  // Standard Spacious Procedural Winter Segments with Dynamic Rail Switches / Slalom Skiers & Wall-Runs
  const safeLane = lanes[Math.floor(rng() * 3)];
  const difficulty = Math.min(1, (segmentIndex - 2) * 0.045 + (stage - 1) * 0.2);
  const patternRoll = rng();

  const wallSide: -1 | 1 = rng() < 0.5 ? -1 : 1;
  const wallKind = pickWallKind(rng() < 0.55 ? 'brick_building' : 'billboard');
  if (rng() < 0.78) {
    walls.push({
      side: wallSide,
      kind: wallKind,
      zOffset: -12,
      length: wallKind === 'billboard' ? 19 : 24,
    });
    for (let i = 0; i < 4; i++) {
      coins.push({
        lane: wallSide,
        customX: wallSide * WALL_RUN_X_OFFSET,
        zOffset: -3 - i * 4.5,
        y: WALL_RUN_HEIGHT + 0.4,
      });
    }
  }

  // Festive stone tunnel in City biome every 5th segment (Forest stays open woodland!)
  if (!isForest && segmentIndex % 5 === 2) {
    hasTunnel = true;
    tunnelZOffset = -28;
  }

  if (patternRoll < 0.3) {
    const railSide: -1 | 1 = safeLane === -1 ? 1 : safeLane === 1 ? -1 : rng() < 0.5 ? -1 : 1;
    const otherLanes = lanes.filter((l) => l !== safeLane && l !== railSide);
    if (isForest) {
      obstacles.push({
        kind: rng() < 0.5 ? 'skier' : 'snowboarder',
        lane: railSide,
        zOffset: -16,
        length: 2.6,
        extraSpeed: 5.5 + stage * 0.9,
      });
      const forestPool: ObstacleKind[] = ['skier', 'snowboarder', 'snowman', 'log_pile'];
      const picked = forestPool[Math.floor(rng() * forestPool.length)];
      obstacles.push({
        kind: picked,
        lane: otherLanes[0],
        zOffset: 8,
        length: getObstacleVerticalBounds(picked).defaultLength,
        extraSpeed: picked === 'skier' || picked === 'snowboarder' ? 4.2 : 0,
      });
    } else {
      const motionMode = rng() < 0.52 ? 'rail_enter' : 'rail_exit';
      obstacles.push({
        kind: 'moving_train',
        lane: railSide,
        zOffset: -16,
        length: 17.5,
        extraSpeed: 6.0 + stage * 1.1,
        motionMode,
        lateralSide: railSide,
      });
      const vehiclePool: ObstacleKind[] = ['red_suv', 'yellow_jeep', 'blue_car', 'gift_van', 'snowman'];
      const picked = vehiclePool[Math.floor(rng() * vehiclePool.length)];
      obstacles.push({
        kind: picked,
        lane: otherLanes[0],
        zOffset: 8,
        length: getObstacleVerticalBounds(picked).defaultLength,
        extraSpeed: picked === 'blue_car' && rng() < 0.35 + difficulty * 0.2 ? 5.0 : 0,
      });
    }

    if (rng() < 0.45) {
      obstacles.push({ kind: 'ice_patch', lane: safeLane, zOffset: 2, length: 4.6, extraSpeed: 0 });
    }
    for (let i = 0; i < 5; i++) {
      coins.push({ lane: safeLane, zOffset: 10 - i * 4.8, y: 1.05 });
    }
  } else if (patternRoll < 0.55) {
    obstacles.push({ kind: 'ramp', lane: safeLane, zOffset: -4, length: 6.4, extraSpeed: 0 });
    const otherLanes = lanes.filter((l) => l !== safeLane);
    obstacles.push({
      kind: isForest ? 'log_pile' : rng() < 0.5 ? 'crate_gifts' : 'barrier',
      lane: otherLanes[0],
      zOffset: 10,
      length: 2.0,
      extraSpeed: 0,
    });
    obstacles.push({
      kind: isForest
        ? rng() < 0.5
          ? 'snowboarder'
          : 'skier'
        : rng() < 0.5
          ? 'red_suv'
          : 'gift_van',
      lane: otherLanes[1],
      zOffset: -16,
      length: isForest ? 2.6 : 4.8,
      extraSpeed: isForest ? 4.0 : 0,
    });

    coins.push({ lane: safeLane, zOffset: -2.2, y: 1.2 });
    coins.push({ lane: safeLane, zOffset: -4.6, y: 1.9 });
    coins.push({ lane: safeLane, zOffset: -7.0, y: 2.65 });
    coins.push({ lane: safeLane, zOffset: -10.0, y: 3.9 });
    coins.push({ lane: safeLane, zOffset: -13.2, y: 4.55 });
    coins.push({ lane: safeLane, zOffset: -16.4, y: 3.8 });
  } else if (patternRoll < 0.78) {
    obstacles.push({ kind: 'high_gate', lane: safeLane, zOffset: -6, length: 1.2, extraSpeed: 0 });
    const otherLanes = lanes.filter((l) => l !== safeLane);
    obstacles.push({
      kind: rng() < 0.5 ? 'snowman' : 'log_pile',
      lane: otherLanes[0],
      zOffset: 9,
      length: 1.6,
      extraSpeed: 0,
    });
    obstacles.push({
      kind: isForest
        ? rng() < 0.5
          ? 'skier'
          : 'snowboarder'
        : rng() < 0.5
          ? 'yellow_jeep'
          : 'train',
      lane: otherLanes[1],
      zOffset: -18,
      length: isForest ? 2.6 : 14,
      extraSpeed: isForest ? 4.5 : 0,
    });
    for (let i = 0; i < 4; i++) {
      coins.push({ lane: safeLane, zOffset: 2 - i * 4.4, y: 0.78 });
    }
  } else {
    const otherLanes = lanes.filter((l) => l !== safeLane);
    obstacles.push({
      kind: isForest
        ? rng() < 0.5
          ? 'snowboarder'
          : 'skier'
        : rng() < 0.5
          ? 'train'
          : 'red_suv',
      lane: otherLanes[0],
      zOffset: -16,
      length: isForest ? 2.6 : 15,
      extraSpeed: isForest ? 4.5 : 0,
    });
    obstacles.push({
      kind: isForest ? 'snowman' : rng() < 0.5 ? 'crate_gifts' : 'barrier',
      lane: otherLanes[1],
      zOffset: 8,
      length: 2.0,
      extraSpeed: 0,
    });
    if (rng() < 0.5) {
      obstacles.push({ kind: 'ice_patch', lane: safeLane, zOffset: -4, length: 4.6, extraSpeed: 0 });
    }
    for (let i = 0; i < 5; i++) {
      coins.push({ lane: safeLane, zOffset: 8 - i * 4.6, y: 1.05 });
    }
  }

  if (segmentIndex >= 6 && segmentIndex % 5 === 0) {
    coins.push({
      lane: safeLane,
      zOffset: -24,
      y: 1.25,
      isFrostCrystal: true,
    });
  }

  return { obstacles, walls, crossings, gaps, hasTunnel, tunnelZOffset, coins };
}
