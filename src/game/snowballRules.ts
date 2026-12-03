import {
  REWIND_MIN_ACTIVATION,
  createSeededRng,
  dampValue,
} from './rules';
import type {
  AttachedSkier,
  LaneIndex,
  SnowballCourseSection,
  SnowballCrashBody,
  SnowballHazard,
  SnowballSectionKind,
  SnowballSimState,
  SnowballSlot,
  SnowballSnowflake,
  SnowballSurface,
} from './types';

/**
 * Pure deterministic simulation rules for Stage 2: Giant Snowball Downhill Descent.
 * - Continuous downhill mountain slope lasting ~60–75 seconds (2550m with escalating speed 24 -> 52 m/s).
 * - 3 invisible lanes beneath deep snow + smoothly curved side walls + wall-only & upside-down ceiling arches.
 * - 1 life only (Time Rewind still rescues on last-life freeze if charged with snowflakes!).
 * - Zero jumps, zero slides, zero boosts.
 * - Darting skiers & snowboarders stick directly onto the rolling snowball with skis protruding outward!
 * - Trees, rocky cliffs, ceiling icicle pillars, and unguarded cliff chasms shatter the snowball & launch Santa and Fox far away!
 */

export const SNOWBALL_LANE_WIDTH = 3.85;
export const SNOWBALL_GOAL_DISTANCE = 2550;
export const SNOWBALL_START_SPEED = 24.0;
export const SNOWBALL_MAX_SPEED = 52.0;
export const SNOWBALL_SLOPE_PITCH = -0.215; // Continuous downhill grade (~12.3 deg)

export const SNOWBALL_BASE_RADIUS = 1.28;
export const SNOWBALL_MAX_RADIUS = 1.58; // Strictly capped so snowball NEVER blocks forward vision!
export const SNOWBALL_CEILING_HEIGHT = 8.4;
export const SNOWBALL_FLOOR_EDGE_X = 5.7;
export const SNOWBALL_WALL_BOW_X = 2.35;
export const SNOWBALL_WALL_HALF_Y = SNOWBALL_CEILING_HEIGHT * 0.5; // 4.2m -> bottom y=0, mid y=4.2, top y=8.4!
export const SNOWBALL_WALL_CENTER_X = SNOWBALL_FLOOR_EDGE_X + SNOWBALL_WALL_BOW_X; // 8.05m concave mid-wall peak
export const SNOWBALL_WALL_HEIGHT = SNOWBALL_WALL_HALF_Y;

export const SNOWBALL_MAX_VISIBLE_SKIERS = 14;
export const SNOWBALL_TRAIL_STEP_METERS = 1.15;

export interface SnowballTransform3D {
  x: number;
  y: number;
  nx: number;
  ny: number;
  surfaceRollRad: number;
}

export interface SnowballWallPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

export interface SnowballStepResult {
  stuckSkier: AttachedSkier | null;
  collectedSnowflakes: number;
  trailSampled: boolean;
  triggerLastLifeFreeze: boolean;
  crashedNow: boolean;
  fellOffCliffNow: boolean;
  reachedMountainBase: boolean;
  surfaceChanged: boolean;
  upcomingHint: '' | 'left_wall' | 'right_wall' | 'ceiling' | 'cliff';
}

export function isSnowballCollectibleTarget(
  kind: SnowballHazard['kind'],
): kind is AttachedSkier['kind'] {
  return kind === 'skier' || kind === 'snowboarder' || kind === 'bear' || kind === 'moose';
}

/**
 * Unified CONCAVE C-shaped alpine chute cross-section for left (`side = -1`) or right (`side = +1`) walls.
 * - `theta = 0`:   bottom tangent edge at `(side * 5.70, 0.00)`, inward normal `(0, +1)` (flush with floor!)
 * - `theta = π/2`: concave outer bowl peak at `(side * 8.05, 4.20)`, inward normal `(-side, 0)` (cups snowball inward!)
 * - `theta = π`:   top tangent edge at `(side * 5.70, 8.40)`, inward normal `(0, -1)` (flush with ceiling arch!)
 */
export function sampleSnowballWallPoint(side: -1 | 1, theta: number): SnowballWallPoint {
  const x = side * (SNOWBALL_FLOOR_EDGE_X + Math.sin(theta) * SNOWBALL_WALL_BOW_X);
  const y = (1 - Math.cos(theta)) * SNOWBALL_WALL_HALF_Y;
  // Derivative wrt theta: dx = side * cos(theta) * BOW_X, dy = sin(theta) * HALF_Y.
  // Inward normal points toward the track interior (x=0, y=4.2).
  const nxRaw = -side * Math.sin(theta) * SNOWBALL_WALL_HALF_Y;
  const nyRaw = Math.cos(theta) * SNOWBALL_WALL_BOW_X;
  const len = Math.hypot(nxRaw, nyRaw) || 1;
  return {
    x,
    y,
    nx: nxRaw / len,
    ny: nyRaw / len,
  };
}

/**
 * Monotonically increasing downhill speed curve across the 2550m descent.
 * Integrated descent time ≈ 67.5 seconds (squarely inside the confirmed 60–75s target!).
 */
export function computeSnowballSpeed(distance: number): number {
  const p = Math.max(0, Math.min(1, distance / SNOWBALL_GOAL_DISTANCE));
  const curve = Math.pow(p, 0.92);
  return SNOWBALL_START_SPEED + (SNOWBALL_MAX_SPEED - SNOWBALL_START_SPEED) * curve;
}

/**
 * Estimates total descent duration in seconds by numerically integrating ds / v(s).
 */
export function estimateSnowballDescentDurationSeconds(steps = 500): number {
  const ds = SNOWBALL_GOAL_DISTANCE / steps;
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const midS = (i + 0.5) * ds;
    total += ds / computeSnowballSpeed(midS);
  }
  return total;
}

/**
 * Non-flat undulating longitudinal wave height for Stage 2 `ceiling_arch` roads!
 * Smoothly ramps from 0 at section entry/exit (over 34m) so wall-to-ceiling and
 * ceiling-to-wall transitions stay 100% seamless while the ceiling road itself rolls dramatically.
 */
export function computeCeilingWaveY(
  dist: number,
  sections: SnowballCourseSection[],
): number {
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (s.kind !== 'ceiling_arch') continue;
    if (dist < s.startDist || dist > s.endDist) continue;
    const into = dist - s.startDist;
    const rem = s.endDist - dist;
    const rampLen = 34;
    const eIn = Math.max(0, Math.min(1, into / rampLen));
    const eOut = Math.max(0, Math.min(1, rem / rampLen));
    const env = eIn * eIn * (3 - 2 * eIn) * (eOut * eOut * (3 - 2 * eOut));
    const localD = dist - s.startDist;
    const wave =
      Math.sin(localD * 0.068) * 1.45 +
      Math.cos(localD * 0.128 + 0.45) * 0.65;
    return wave * env;
  }
  return 0;
}

/**
 * Maps a continuous cross-section position (`slotPos` in [-2..+2], `ceilingBlend` in [0..1])
 * to exact 3D local coordinates (x, y) and inward surface normal (nx, ny) hugging the unified concave chute:
 * - Floor lanes [-1..+1]: flat deep-snow bed at y = radius.
 * - Curved side walls |slotPos| in (1..2]: smooth floor-edge transition into `sampleSnowballWallPoint(side, theta)`!
 * - Ceiling arch (ceilingBlend = 1, slotPos in [-1..+1]): pronounced vaulted & rolling icy ceiling flush with wall top at y = 8.40!
 */
export function computeSnowballCrossSectionPose(
  slotPos: number,
  ceilingBlend: number,
  radius: number,
  ceilingWaveY = 0,
): SnowballTransform3D {
  const clampedSlot = Math.max(-2, Math.min(2, slotPos));
  const cBlend = Math.max(0, Math.min(1, ceilingBlend));

  let fx = 0;
  let fy = radius;
  let fnx = 0;
  let fny = 1;

  if (Math.abs(clampedSlot) <= 1) {
    fx = clampedSlot * SNOWBALL_LANE_WIDTH;
    fy = radius;
    fnx = 0;
    fny = 1;
  } else {
    const sign: -1 | 1 = clampedSlot > 0 ? 1 : -1;
    const wallT = Math.abs(clampedSlot) - 1; // 0 at outer floor lane (±3.85), 1 at concave mid-wall peak
    if (wallT <= 0.28) {
      const u = wallT / 0.28;
      const px = sign * (SNOWBALL_LANE_WIDTH + u * (SNOWBALL_FLOOR_EDGE_X - SNOWBALL_LANE_WIDTH));
      fx = px;
      fy = radius;
      fnx = 0;
      fny = 1;
    } else {
      const u = (wallT - 0.28) / 0.72;
      const theta = u * (Math.PI * 0.52);
      const wp = sampleSnowballWallPoint(sign, theta);
      fx = wp.x + wp.nx * radius;
      fy = wp.y + wp.ny * radius;
      fnx = wp.nx;
      fny = wp.ny;
    }
  }

  // Non-flat vaulted ceiling arch (3 lanes -1, 0, +1 rolling upside down across the deeply arched, undulating ceiling!)
  const ceilSlot = Math.max(-1.15, Math.min(1.15, clampedSlot));
  const cx = ceilSlot * SNOWBALL_LANE_WIDTH;
  const uCeil = cx / SNOWBALL_FLOOR_EDGE_X;
  const domeLift = (1 - Math.min(1, uCeil * uCeil)) * 1.15;
  const cnxRaw = -uCeil * 0.38;
  const cnyRaw = -1;
  const cLen = Math.hypot(cnxRaw, cnyRaw) || 1;
  const cnx = cnxRaw / cLen;
  const cny = cnyRaw / cLen;
  const cy = SNOWBALL_CEILING_HEIGHT + ceilingWaveY + domeLift + cny * radius;

  if (cBlend <= 0.0001) {
    return {
      x: fx,
      y: fy,
      nx: fnx,
      ny: fny,
      surfaceRollRad: Math.atan2(-fnx, fny),
    };
  }
  if (cBlend >= 0.9999) {
    return {
      x: cx + cnx * radius * 0.25,
      y: cy,
      nx: cnx,
      ny: cny,
      surfaceRollRad: Math.atan2(-cnx, cny),
    };
  }

  // Sweep along the upper concave quarter-arc (`theta ∈ [π/2, π]`) from wall onto ceiling!
  const wallSign: -1 | 1 = clampedSlot >= 0 ? 1 : -1;
  const upperTheta = Math.PI * (0.52 + cBlend * 0.48);
  const wp = sampleSnowballWallPoint(wallSign, upperTheta);
  const wallArcX = wp.x + wp.nx * radius;
  const wallArcY = wp.y + wp.ny * radius;
  const blendToCeil = Math.pow(cBlend, 2.2);
  const arcX = wallArcX * (1 - blendToCeil) + cx * blendToCeil;
  const arcY = wallArcY * (1 - blendToCeil) + cy * blendToCeil;
  const nx = wp.nx * (1 - blendToCeil) + cnx * blendToCeil;
  const ny = wp.ny * (1 - blendToCeil) + cny * blendToCeil;
  const nLen = Math.hypot(nx, ny) || 1;
  return {
    x: arcX,
    y: arcY,
    nx: nx / nLen,
    ny: ny / nLen,
    surfaceRollRad: Math.atan2(-(nx / nLen), ny / nLen),
  };
}

/**
 * Returns the active course section containing world distance `dist`.
 */
export function findSnowballSectionAt(
  sections: SnowballCourseSection[],
  dist: number,
): SnowballCourseSection {
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (dist >= s.startDist && dist < s.endDist) {
      return s;
    }
  }
  return sections[sections.length - 1] ?? {
    id: 0,
    kind: 'floor_with_walls',
    startDist: 0,
    endDist: SNOWBALL_GOAL_DISTANCE,
  };
}

/**
 * Computes which steering slot bounds are valid in the given section.
 * - `wall_only_right` allows `[1, 2]` (lower curved lip & high concave wall) so side-wall obstacles are actively dodgeable!
 * - `wall_only_left` allows `[-2, -1]` (high concave wall & lower curved lip).
 */
export function getAllowedSlotsForSection(kind: SnowballSectionKind): {
  minSlot: SnowballSlot;
  maxSlot: SnowballSlot;
  isCeiling: boolean;
} {
  if (kind === 'ceiling_arch') {
    return { minSlot: -1, maxSlot: 1, isCeiling: true };
  }
  if (kind === 'wall_only_left') {
    return { minSlot: -2, maxSlot: -1, isCeiling: false };
  }
  if (kind === 'wall_only_right') {
    return { minSlot: 1, maxSlot: 2, isCeiling: false };
  }
  return { minSlot: -2, maxSlot: 2, isCeiling: false };
}

/**
 * Generates a complete, guaranteed-passable procedural Stage 2 alpine snowball descent course (2550m).
 * - ZERO snowflakes! Objective is collecting maximum skiers, snowboarders, bears, and moose sticking out of the snowball!
 * - Obstacles (pine trees & rock cliffs) appear on BOTH floor lanes AND curved side walls (`left_wall` / `right_wall`)!
 * - Smooth bottom-to-side concave wall transitions + upside-down ceiling arches + unguarded cliff chasms.
 */
export function generateSnowballCourse(seed: number): {
  sections: SnowballCourseSection[];
  hazards: SnowballHazard[];
  pickups: SnowballSnowflake[];
} {
  const rng = createSeededRng(seed);
  const sections: SnowballCourseSection[] = [];
  const hazards: SnowballHazard[] = [];
  const pickups: SnowballSnowflake[] = []; // No snowflakes in Stage 2!

  let nextSectionId = 1;
  let nextHazardId = 1;

  const pushSection = (
    kind: SnowballSectionKind,
    startDist: number,
    endDist: number,
    gapLanes?: LaneIndex[],
  ) => {
    sections.push({
      id: nextSectionId++,
      kind,
      startDist,
      endDist,
      gapLanes,
    });
  };

  pushSection('floor_with_walls', 0, 290);
  const firstGapSide: LaneIndex = rng() < 0.5 ? -1 : 1;
  pushSection('cliff_gap', 290, 355, [firstGapSide]);
  pushSection('floor_with_walls', 355, 530);

  // === SIGNATURE SEQUENCE #1: Floor -> Smooth Right Concave Wall -> Ceiling Arch -> Left Concave Wall -> Floor ===
  pushSection('wall_only_right', 530, 625);
  pushSection('ceiling_arch', 625, 855);
  pushSection('wall_only_left', 855, 935);

  pushSection('floor_with_walls', 935, 1220);
  pushSection('cliff_gap', 1220, 1295, [0]);
  pushSection('floor_with_walls', 1295, 1560);

  // === SIGNATURE SEQUENCE #2: Floor -> Left Concave Wall -> Ceiling Arch -> Right Concave Wall -> Floor ===
  pushSection('wall_only_left', 1560, 1650);
  pushSection('ceiling_arch', 1650, 1950);
  pushSection('wall_only_right', 1950, 2035);

  pushSection('floor_with_walls', 2035, 2170);
  pushSection('cliff_gap', 2170, 2240, [firstGapSide === 1 ? -1 : 1, 0]);
  pushSection('floor_with_walls', 2240, SNOWBALL_GOAL_DISTANCE + 40);

  const allFloorLanes: LaneIndex[] = [-1, 0, 1];

  const pickCollectibleKind = (): AttachedSkier['kind'] => {
    const r = rng();
    if (r < 0.34) return 'skier';
    if (r < 0.62) return 'snowboarder';
    if (r < 0.82) return 'bear';
    return 'moose';
  };

  for (const sec of sections) {
    const start = Math.max(42, sec.startDist + 14);
    const end = Math.min(SNOWBALL_GOAL_DISTANCE - 45, sec.endDist - 14);
    if (end <= start) continue;

    if (sec.kind === 'floor_with_walls') {
      let d = start;
      let prevSafeLane: LaneIndex = 0;

      while (d < end) {
        const progress = d / SNOWBALL_GOAL_DISTANCE;
        const spacing = 27 - progress * 5.5 + rng() * 5;
        const candidateSafe = allFloorLanes.filter((l) => Math.abs(l - prevSafeLane) <= 1);
        const safeLane = candidateSafe[Math.floor(rng() * candidateSafe.length)] ?? 0;
        prevSafeLane = safeLane;

        // Place 1 or 2 deadly trees / rocky cliffs on non-safe floor lanes
        const blockedCandidates = allFloorLanes.filter((l) => l !== safeLane);
        const blockCount = progress > 0.25 && rng() < 0.5 ? 2 : 1;
        if (rng() < 0.5 && blockedCandidates.length === 2) {
          const tmp = blockedCandidates[0];
          blockedCandidates[0] = blockedCandidates[1];
          blockedCandidates[1] = tmp;
        }
        for (let i = 0; i < blockCount; i++) {
          const lane = blockedCandidates[i];
          const kind = rng() < 0.58 ? 'pine_tree' : 'rock_cliff';
          hazards.push({
            id: nextHazardId++,
            kind,
            dist: d + (i === 1 ? (rng() - 0.5) * 4.2 : 0),
            surface: 'floor',
            slot: lane,
            liveSlot: lane,
            crossVel: 0,
            originSide: lane < 0 ? -1 : 1,
            consumed: false,
          });
        }

        // ALSO place deadly obstacles directly ON the curved side walls (`left_wall` / `right_wall`)!
        if (rng() < 0.72) {
          const wallSide: -1 | 1 = rng() < 0.5 ? -1 : 1;
          const wallSlot: SnowballSlot = wallSide === -1 ? -2 : 2;
          const wallSurface: SnowballSurface = wallSide === -1 ? 'left_wall' : 'right_wall';
          // Slightly offset along Z from floor hazards for dynamic slalom rhythm
          const wallDist = d + (rng() - 0.5) * 9.0;
          if (wallDist > start && wallDist < end) {
            hazards.push({
              id: nextHazardId++,
              kind: rng() < 0.52 ? 'rock_cliff' : 'pine_tree',
              dist: wallDist,
              surface: wallSurface,
              slot: wallSlot,
              liveSlot: wallSide * (1.72 + rng() * 0.24),
              crossVel: 0,
              originSide: wallSide,
              consumed: false,
            });
          }
        }

        // Generous collectible targets: skiers, snowboarders, bears, and moose!
        if (rng() < 0.88) {
          const originSide: -1 | 1 = rng() < 0.5 ? -1 : 1;
          const targetKind = pickCollectibleKind();
          const isAnimal = targetKind === 'bear' || targetKind === 'moose';
          // Place some on the floor crossing from forest, and some meandering along the lower curved banks!
          const startSlot = isAnimal
            ? originSide * (0.95 + rng() * 0.75)
            : originSide * 1.85;
          const speedMag = isAnimal ? 0.38 + rng() * 0.28 : 0.82 + rng() * 0.52;
          hazards.push({
            id: nextHazardId++,
            kind: targetKind,
            dist: d + spacing * 0.46,
            surface: 'floor',
            slot: safeLane,
            liveSlot: startSlot,
            crossVel: -originSide * speedMag,
            originSide,
            consumed: false,
          });
        }

        // Extra side-bank target occasionally so riding the curved walls is extra rewarding!
        if (rng() < 0.32) {
          const side: -1 | 1 = rng() < 0.5 ? -1 : 1;
          const bonusKind = pickCollectibleKind();
          const bonusDist = d + spacing * 0.74;
          if (bonusDist < end) {
            hazards.push({
              id: nextHazardId++,
              kind: bonusKind,
              dist: bonusDist,
              surface: side === -1 ? 'left_wall' : 'right_wall',
              slot: side === -1 ? -2 : 2,
              liveSlot: side * 1.55,
              crossVel: 0,
              originSide: side,
              consumed: false,
            });
          }
        }

        d += spacing;
      }
    } else if (sec.kind === 'cliff_gap') {
      // Spawn a collectible animal or skier on a safe lane/curved wall across the cliff gap!
      const gaps = new Set(sec.gapLanes ?? []);
      const safeSlots: SnowballSlot[] = ([-2, -1, 0, 1, 2] as SnowballSlot[]).filter(
        (s) => s === -2 || s === 2 || !gaps.has(s as LaneIndex),
      );
      const safeSlot = safeSlots[Math.floor(rng() * safeSlots.length)] ?? -2;
      const surface: SnowballSurface =
        safeSlot === -2 ? 'left_wall' : safeSlot === 2 ? 'right_wall' : 'floor';
      hazards.push({
        id: nextHazardId++,
        kind: pickCollectibleKind(),
        dist: (sec.startDist + sec.endDist) * 0.5,
        surface,
        slot: safeSlot,
        liveSlot: safeSlot,
        crossVel: 0,
        originSide: safeSlot < 0 ? -1 : 1,
        consumed: false,
      });
    } else if (sec.kind === 'wall_only_left' || sec.kind === 'wall_only_right') {
      // Generous obstacle-free entry (36m) & exit (36m) buffers where road transitions onto/off the side wall or ceiling!
      const side: -1 | 1 = sec.kind === 'wall_only_left' ? -1 : 1;
      const wallSurface: SnowballSurface = side === -1 ? 'left_wall' : 'right_wall';
      let d = sec.startDist + 38;
      let toggleHigh = rng() < 0.5;
      while (d < sec.endDist - 36) {
        const blockedSlot: SnowballSlot = (toggleHigh ? side * 2 : side * 1) as SnowballSlot;
        const openSlot: SnowballSlot = (toggleHigh ? side * 1 : side * 2) as SnowballSlot;
        hazards.push({
          id: nextHazardId++,
          kind: rng() < 0.55 ? 'rock_cliff' : 'pine_tree',
          dist: d,
          surface: wallSurface,
          slot: blockedSlot,
          liveSlot: toggleHigh ? side * 1.92 : side * 1.05,
          crossVel: 0,
          originSide: side,
          consumed: false,
        });
        if (rng() < 0.7) {
          hazards.push({
            id: nextHazardId++,
            kind: pickCollectibleKind(),
            dist: d + 10,
            surface: wallSurface,
            slot: openSlot,
            liveSlot: toggleHigh ? side * 1.15 : side * 1.85,
            crossVel: 0,
            originSide: side,
            consumed: false,
          });
        }
        toggleHigh = !toggleHigh;
        d += 28;
      }
    } else if (sec.kind === 'ceiling_arch') {
      // Upside-down 3-lane vaulted ceiling track with hanging icicle pillars — generous 44m obstacle-free transition zones!
      let d = sec.startDist + 44;
      let prevSafe: LaneIndex = 0;
      while (d < sec.endDist - 44) {
        const candidates = allFloorLanes.filter((l) => Math.abs(l - prevSafe) <= 1);
        const safeLane = candidates[Math.floor(rng() * candidates.length)] ?? 0;
        prevSafe = safeLane;
        const blocked = allFloorLanes.filter((l) => l !== safeLane);
        const blockCount = rng() < 0.45 ? 2 : 1;
        for (let i = 0; i < blockCount; i++) {
          const lane = blocked[i];
          hazards.push({
            id: nextHazardId++,
            kind: 'icicle_pillar',
            dist: d,
            surface: 'ceiling',
            slot: lane,
            liveSlot: lane,
            crossVel: 0,
            originSide: lane < 0 ? -1 : 1,
            consumed: false,
          });
        }
        d += 38;
      }
    }
  }

  // Strictly strip ANY deadly obstacle within transition buffers around floor<->wall and wall<->ceiling joints!
  const transitionBoundaries: number[] = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    const involvesWallOrCeiling =
      a.kind === 'wall_only_left' ||
      a.kind === 'wall_only_right' ||
      a.kind === 'ceiling_arch' ||
      b.kind === 'wall_only_left' ||
      b.kind === 'wall_only_right' ||
      b.kind === 'ceiling_arch';
    if (involvesWallOrCeiling) {
      transitionBoundaries.push(a.endDist);
    }
  }
  const cleanHazards = hazards.filter((h) => {
    if (isSnowballCollectibleTarget(h.kind)) return true;
    for (let i = 0; i < transitionBoundaries.length; i++) {
      if (Math.abs(h.dist - transitionBoundaries[i]) < 36) {
        return false;
      }
    }
    return true;
  });

  return { sections, hazards: cleanHazards, pickups };
}

export function createInitialSnowballState(seed = 2026): SnowballSimState {
  const { sections, hazards, pickups } = generateSnowballCourse(seed);
  return {
    seed,
    distance: 0,
    goalDistance: SNOWBALL_GOAL_DISTANCE,
    elapsed: 0,
    speed: SNOWBALL_START_SPEED,
    surface: 'floor',
    targetSlot: 0,
    slotPos: 0,
    ceilingBlend: 0,
    rollAngle: 0,
    radius: SNOWBALL_BASE_RADIUS,
    hearts: 1,
    maxHearts: 1,
    snowflakes: 0,
    score: 0,
    rewindEnergy: 0,
    attachedSkiers: [],
    collectedHistory: [],
    stuckTotal: 0,
    lastTrailDist: 0,
    fallingOffCliff: false,
    fallVelocityY: 0,
    fallOffsetY: 0,
    crashed: false,
    crashTimer: 0,
    crashReason: null,
    santaLaunch: null,
    foxLaunch: null,
    outcome: 'none',
    sections,
    hazards,
    pickups,
  };
}

/**
 * Steers the snowball one slot left (-1) or right (+1) according to current surface rules.
 * - On floor_with_walls / cliff_gap: [-2 (left wall), -1, 0, +1, +2 (right wall)]
 * - On ceiling_arch: [-1, 0, +1] (same 3-lane rules upside-down!)
 * - On wall_only_left/right: locked cleanly onto the curved wall chute while transitioning.
 */
export function steerSnowball(sim: SnowballSimState, delta: -1 | 1): boolean {
  if (sim.crashed || sim.fallingOffCliff || sim.outcome !== 'none') return false;
  const sec = findSnowballSectionAt(sim.sections, sim.distance);
  const { minSlot, maxSlot } = getAllowedSlotsForSection(sec.kind);
  const next = Math.max(minSlot, Math.min(maxSlot, sim.targetSlot + delta)) as SnowballSlot;
  if (next === sim.targetSlot) return false;
  sim.targetSlot = next;
  return true;
}

/**
 * Initializes dramatic far-flying ballistic launch trajectories for Santa & Fox
 * when the snowball smashes into a tree/rock/icicle or plunges off a cliff!
 */
export function initSnowballCrashLaunches(
  sim: SnowballSimState,
  pose: SnowballTransform3D,
): { santa: SnowballCrashBody; fox: SnowballCrashBody } {
  const baseSpeed = Math.max(26, sim.speed);
  const santa: SnowballCrashBody = {
    x: pose.x - 0.55,
    y: pose.y + 0.45,
    z: -0.5,
    vx: -4.8 - (sim.slotPos * 0.6),
    vy: 15.5,
    vz: -(baseSpeed * 1.15 + 14),
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: -8.5,
    vry: 4.2,
    vrz: 6.4,
  };
  const fox: SnowballCrashBody = {
    x: pose.x + 0.55,
    y: pose.y + 0.6,
    z: -0.7,
    vx: 5.4 - (sim.slotPos * 0.5),
    vy: 17.2,
    vz: -(baseSpeed * 1.28 + 16),
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: -10.2,
    vry: -5.8,
    vrz: -7.5,
  };
  return { santa, fox };
}

export function stepSnowballCrashBodies(sim: SnowballSimState, dt: number): void {
  sim.crashTimer += dt;
  const gravity = 24.0;
  for (const body of [sim.santaLaunch, sim.foxLaunch]) {
    if (!body) continue;
    body.vy -= gravity * dt;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.z += body.vz * dt;
    body.rx += body.vrx * dt;
    body.ry += body.vry * dt;
    body.rz += body.vrz * dt;
  }
}

/**
 * Computes lookahead surface warning hint (35–85m ahead) so the player always anticipates
 * transitions onto curved walls, the upside-down ceiling, or unguarded cliff drop-offs.
 */
export function computeUpcomingSnowballHint(
  sim: SnowballSimState,
): '' | 'left_wall' | 'right_wall' | 'ceiling' | 'cliff' {
  const curSec = findSnowballSectionAt(sim.sections, sim.distance);
  for (let i = 0; i < sim.sections.length; i++) {
    const s = sim.sections[i];
    const ahead = s.startDist - sim.distance;
    if (ahead > 0 && ahead <= 95 && s.kind !== curSec.kind) {
      if (s.kind === 'wall_only_left') return 'left_wall';
      if (s.kind === 'wall_only_right') return 'right_wall';
      if (s.kind === 'ceiling_arch') return 'ceiling';
      if (s.kind === 'cliff_gap') return 'cliff';
    }
  }
  return '';
}

/**
 * Pure deterministic simulation step for Stage 2 Snowball Downhill.
 */
export function stepSnowballSimulation(
  sim: SnowballSimState,
  dt: number,
  canOfferRewindFreeze: boolean,
): SnowballStepResult {
  const res: SnowballStepResult = {
    stuckSkier: null,
    collectedSnowflakes: 0,
    trailSampled: false,
    triggerLastLifeFreeze: false,
    crashedNow: false,
    fellOffCliffNow: false,
    reachedMountainBase: false,
    surfaceChanged: false,
    upcomingHint: '',
  };

  if (sim.outcome !== 'none') return res;

  if (sim.crashed) {
    stepSnowballCrashBodies(sim, dt);
    return res;
  }

  // Handle plunging off an unguarded cliff drop-off
  if (sim.fallingOffCliff) {
    sim.fallVelocityY -= 38 * dt;
    sim.fallOffsetY += sim.fallVelocityY * dt;
    sim.distance += sim.speed * 0.45 * dt;
    sim.rollAngle += (sim.speed * dt) / Math.max(0.8, sim.radius);
    if (sim.fallOffsetY <= -5.2) {
      if (canOfferRewindFreeze && sim.rewindEnergy >= REWIND_MIN_ACTIVATION) {
        res.triggerLastLifeFreeze = true;
      } else {
        sim.hearts = 0;
        sim.crashed = true;
        sim.crashReason = 'cliff';
        const pose = computeSnowballCrossSectionPose(sim.slotPos, sim.ceilingBlend, sim.radius);
        pose.y += sim.fallOffsetY;
        const launches = initSnowballCrashLaunches(sim, pose);
        sim.santaLaunch = launches.santa;
        sim.foxLaunch = launches.fox;
        res.crashedNow = true;
      }
    }
    return res;
  }

  sim.elapsed += dt;
  sim.speed = computeSnowballSpeed(sim.distance);
  sim.distance += sim.speed * dt;
  sim.score += Math.round(sim.speed * dt * 1.35);

  // Subtle natural snow-packing radius growth (strictly capped so snowball NEVER blocks forward view!)
  const progress = Math.min(1, sim.distance / sim.goalDistance);
  const skierGrowth = Math.min(0.16, sim.stuckTotal * 0.015);
  sim.radius = Math.min(SNOWBALL_MAX_RADIUS, SNOWBALL_BASE_RADIUS + progress * 0.14 + skierGrowth);

  // Gentle passive downhill rewind recharge (augmented strongly by collecting skiers, snowboarders, bears & moose!)
  sim.rewindEnergy = Math.min(1, sim.rewindEnergy + 0.028 * dt);

  // Smooth rolling rotation synchronized to actual distance traveled
  sim.rollAngle += (sim.speed * dt) / Math.max(0.8, sim.radius);

  const sec = findSnowballSectionAt(sim.sections, sim.distance);
  const prevSurface = sim.surface;

  // Enforce surface transitions & check unguarded cliff / wall-only drops
  if (sec.kind === 'wall_only_left') {
    const intoSec = sim.distance - sec.startDist;
    // Smooth 22m floor-to-left-wall funnel: slots -1 and -2 are both valid on the concave wall!
    if (intoSec <= 22) {
      if (sim.targetSlot === 0) {
        sim.targetSlot = -1;
      }
    } else if (sim.slotPos > -0.35) {
      sim.fallingOffCliff = true;
      sim.fallVelocityY = -3.0;
      res.fellOffCliffNow = true;
      return res;
    } else if (sim.targetSlot > -1) {
      sim.targetSlot = -1;
    }
  } else if (sec.kind === 'wall_only_right') {
    const intoSec = sim.distance - sec.startDist;
    // Smooth 22m floor-to-right-wall funnel: slots +1 (lower curved lip) and +2 (high concave wall) are both valid!
    if (intoSec <= 22) {
      if (sim.targetSlot === 0) {
        sim.targetSlot = 1;
      }
    } else if (sim.slotPos < 0.35) {
      sim.fallingOffCliff = true;
      sim.fallVelocityY = -3.0;
      res.fellOffCliffNow = true;
      return res;
    } else if (sim.targetSlot < 1) {
      sim.targetSlot = 1;
    }
  } else if (sec.kind === 'ceiling_arch') {
    // Clamp target slot cleanly onto the 3 upside-down ceiling lanes [-1, 0, +1]
    if (sim.targetSlot < -1) sim.targetSlot = -1;
    if (sim.targetSlot > 1) sim.targetSlot = 1;
  } else if (sec.kind === 'cliff_gap') {
    // Check if snowball rolls directly over an unguarded cliff gap lane!
    const intoGap = sim.distance - sec.startDist;
    const remGap = sec.endDist - sim.distance;
    if (intoGap > 6 && remGap > 5 && sec.gapLanes && sec.gapLanes.length > 0) {
      for (const gl of sec.gapLanes) {
        if (Math.abs(sim.slotPos - gl) < 0.44) {
          sim.fallingOffCliff = true;
          sim.fallVelocityY = -3.5;
          res.fellOffCliffNow = true;
          return res;
        }
      }
    }
  }

  // Smooth lateral & ceiling damping
  sim.slotPos = dampValue(sim.slotPos, sim.targetSlot, 12.5, dt);
  const targetCeil = sec.kind === 'ceiling_arch' ? 1 : 0;
  sim.ceilingBlend = dampValue(sim.ceilingBlend, targetCeil, 7.2, dt);

  // Classify current active surface
  if (sim.ceilingBlend > 0.5) {
    sim.surface = 'ceiling';
  } else if (sim.slotPos <= -1.32) {
    sim.surface = 'left_wall';
  } else if (sim.slotPos >= 1.32) {
    sim.surface = 'right_wall';
  } else {
    sim.surface = 'floor';
  }
  res.surfaceChanged = sim.surface !== prevSurface;

  // Pressed snow trail sampling
  if (sim.distance - sim.lastTrailDist >= SNOWBALL_TRAIL_STEP_METERS) {
    sim.lastTrailDist = sim.distance;
    res.trailSampled = true;
  }

  // Advance moving skiers, snowboarders, bears & moose and check collisions!
  for (let i = 0; i < sim.hazards.length; i++) {
    const h = sim.hazards[i];
    if (h.consumed) continue;
    const dz = h.dist - sim.distance;

    const isCollectible = isSnowballCollectibleTarget(h.kind);
    if (isCollectible && h.crossVel !== 0 && dz < 80 && dz > -15) {
      h.liveSlot += h.crossVel * dt;
      if (h.liveSlot < -1.85) {
        h.liveSlot = -1.85;
        h.crossVel = Math.abs(h.crossVel);
      } else if (h.liveSlot > 1.85) {
        h.liveSlot = 1.85;
        h.crossVel = -Math.abs(h.crossVel);
      }
    }

    if (Math.abs(dz) > 1.8) continue;

    // Surface compatibility check
    const hazardOnCeiling = h.surface === 'ceiling';
    const ballOnCeiling = sim.ceilingBlend > 0.5;
    if (hazardOnCeiling !== ballOnCeiling) continue;

    const lateralDist = Math.abs(sim.slotPos - h.liveSlot);
    if (isSnowballCollectibleTarget(h.kind)) {
      // Skiers, snowboarders, bears & moose ALL stick directly onto the rolling snowball protruding outward!
      const catchRadius = h.kind === 'bear' || h.kind === 'moose' ? 0.72 : 0.65;
      if (lateralDist < catchRadius) {
        h.consumed = true;
        sim.stuckTotal += 1;
        const pts = h.kind === 'moose' ? 300 : h.kind === 'bear' ? 250 : 150;
        const rewindGain = h.kind === 'bear' || h.kind === 'moose' ? 0.32 : 0.22;
        sim.score += pts;
        sim.rewindEnergy = Math.min(1, sim.rewindEnergy + rewindGain);
        const attached: AttachedSkier = {
          id: h.id,
          kind: h.kind,
          theta: ((h.id * 2.39996) % (Math.PI * 2)),
          phi: 0.42 + ((h.id * 0.73) % 2.05),
          spinRoll: ((h.id * 1.17) % (Math.PI * 2)) - Math.PI,
          colorIdx: h.id % 5,
        };
        sim.attachedSkiers.push(attached);
        sim.collectedHistory.push(h.kind);
        if (sim.attachedSkiers.length > SNOWBALL_MAX_VISIBLE_SKIERS) {
          sim.attachedSkiers.shift();
        }
        res.stuckSkier = attached;
      }
    } else {
      // Deadly tree / rocky cliff / ceiling icicle pillar (on floor, curved side walls, or ceiling!)
      const hitThreshold = h.kind === 'rock_cliff' ? 0.54 : 0.46;
      if (lateralDist < hitThreshold) {
        if (canOfferRewindFreeze && sim.rewindEnergy >= REWIND_MIN_ACTIVATION) {
          res.triggerLastLifeFreeze = true;
          return res;
        }
        h.consumed = true;
        sim.hearts = 0;
        sim.crashed = true;
        sim.crashReason =
          h.kind === 'pine_tree'
            ? 'tree'
            : h.kind === 'rock_cliff'
              ? 'rock'
              : 'icicle';
        const pose = computeSnowballCrossSectionPose(sim.slotPos, sim.ceilingBlend, sim.radius);
        const launches = initSnowballCrashLaunches(sim, pose);
        sim.santaLaunch = launches.santa;
        sim.foxLaunch = launches.fox;
        res.crashedNow = true;
        return res;
      }
    }
  }

  res.upcomingHint = computeUpcomingSnowballHint(sim);

  // Check arrival at the foot of the mountain!
  if (sim.distance >= sim.goalDistance) {
    sim.distance = sim.goalDistance;
    sim.outcome = 'victory';
    res.reachedMountainBase = true;
  }

  return res;
}
