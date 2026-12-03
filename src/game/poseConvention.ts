/**
 * Anatomical Rig Coordinate Convention & Pure Cutscene Pose Evaluators
 * for `-Z`-facing Minifigure Rigs (Santa "ОХРАНА" & Fox):
 *
 *  - Forward facing axis (face, sunglasses, snout, toes): `-Z` (0, 0, -1).
 *  - Rest arm & leg direction (hanging from shoulder/hip): `-Y` (0, -1, 0).
 *  - Rest torso & head direction: `+Y` (0, +1, 0).
 *  - Three.js default `'XYZ'` Euler order (`M = Rx * Ry * Rz`):
 *      * Limb `rotation.x > 0` (`0 .. +π`) swings FORWARD (`-Z`) & OVERHEAD (`+Y`).
 *        `rotation.x < 0` swings BACKWARD (`+Z`) behind the spine!
 *        `rotation.x > +π` wraps PAST vertical overhead behind the head!
 *      * Left limb (`x < 0`): `rotation.z < 0` abducts OUTWARD left; `rotation.z > 0` adducts inward.
 *      * Right limb (`x > 0`): `rotation.z > 0` abducts OUTWARD right; `rotation.z < 0` adducts inward.
 *      * Torso `body.rotation.x < 0` leans FORWARD (`-Z`); `body.rotation.x > 0` leans BACKWARD (`+Z`, e.g., Matrix limbo).
 *      * Head `head.rotation.x < 0` nods chin DOWN/FORWARD; `head.rotation.x > 0` tilts chin UP.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RigPoseSample {
  bodyPosY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  leftArmX: number;
  leftArmY: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmY: number;
  rightArmZ: number;
  leftLegX: number;
  rightLegX: number;
}

export interface DualCharacterCutscenePoses {
  santa: RigPoseSample;
  fox: RigPoseSample;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(x: number, e0: number, e1: number): number {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Exact Three.js `'XYZ'` Euler transform (`M = Rx * Ry * Rz`) of a vector `v`.
 */
export function rotateVecXYZ(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // 1. Rz
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x1 = v.x * cz - v.y * sz;
  const y1 = v.x * sz + v.y * cz;
  const z1 = v.z;

  // 2. Ry
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;

  // 3. Rx
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  return {
    x: x2,
    y: y2 * cx - z2 * sx,
    z: y2 * sx + z2 * cx,
  };
}

/**
 * Unit direction vector of a hanging limb (rest = `(0, -1, 0)`) in torso/body local space.
 * `-Z` (`z < 0`) means reaching FORWARD in front of the character's face!
 * `+Z` (`z > 0`) means reaching BACKWARD behind the character's spine!
 */
export function computeLimbTipVector(rx: number, ry = 0, rz = 0): Vec3 {
  return rotateVecXYZ({ x: 0, y: -1, z: 0 }, rx, ry, rz);
}

/**
 * Unit direction vector of a limb in `root`-local space after composing the parent `body` pitch/roll.
 */
export function computeWorldLimbTipInRoot(
  bodyRx: number,
  bodyRz: number,
  limbRx: number,
  limbRy = 0,
  limbRz = 0,
): Vec3 {
  const local = computeLimbTipVector(limbRx, limbRy, limbRz);
  return rotateVecXYZ(local, bodyRx, 0, bodyRz);
}

/**
 * Unit direction vector of the character's torso spine (rest = `(0, +1, 0)`).
 * `z < 0` = leaning forward; `z > 0` = leaning backward (e.g., Matrix limbo dodge).
 */
export function computeTorsoUpVector(bodyRx: number, bodyRz = 0): Vec3 {
  return rotateVecXYZ({ x: 0, y: 1, z: 0 }, bodyRx, 0, bodyRz);
}

/**
 * Computes anatomically verified joint poses for the Post-Stage-1 Catch & Snowball Cutscene:
 * - Phase 0 (`0..1.65s`): Both Fox (ahead) and Santa (behind) sprint hard down the snow path!
 * - Phase 1 (`1.65..2.60s`): Mid-stride, Santa leaps forward in a diving tackle onto the running Fox!
 * - Phase 2 (`>= 2.60s`): Comic BOOM impact -> instant full-size giant snowball (characters vanish inside).
 */
export function computeCatchCutscenePoses(t: number): DualCharacterCutscenePoses {
  if (t < 1.65) {
    // Active high-speed sprint chase one after the other!
    const sRun = Math.sin(t * 15.5);
    const fRun = Math.sin(t * 17.5 + 0.9);
    return {
      santa: {
        bodyPosY: Math.abs(sRun) * 0.12,
        bodyRotX: -0.22,
        bodyRotY: 0,
        bodyRotZ: sRun * 0.05,
        headRotX: 0.14,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 0.65 + sRun * 0.78,
        leftArmY: 0,
        leftArmZ: -0.14,
        rightArmX: 0.65 - sRun * 0.78,
        rightArmY: 0,
        rightArmZ: 0.14,
        leftLegX: -sRun * 0.85,
        rightLegX: sRun * 0.85,
      },
      fox: {
        bodyPosY: Math.abs(fRun) * 0.14,
        bodyRotX: -0.24,
        bodyRotY: 0,
        bodyRotZ: -fRun * 0.06,
        headRotX: 0.12,
        headRotY: Math.sin(t * 5.2) * 0.35, // Glancing back in panic while running!
        headRotZ: 0,
        leftArmX: 0.75 + fRun * 0.72,
        leftArmY: 0,
        leftArmZ: -0.18,
        rightArmX: 0.75 - fRun * 0.72,
        rightArmY: 0,
        rightArmZ: 0.18,
        leftLegX: -fRun * 0.92,
        rightLegX: fRun * 0.92,
      },
    };
  }

  if (t < 2.65) {
    // Santa launches mid-stride into a diving forward leap onto the running Fox!
    const jumpP = smoothstep(t, 1.65, 2.55);
    const fRun = Math.sin(t * 19.0);
    return {
      santa: {
        bodyPosY: 0,
        bodyRotX: -0.35 * jumpP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.32 * jumpP,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.82,
        leftArmY: 0,
        leftArmZ: -0.18,
        rightArmX: 1.82,
        rightArmY: 0,
        rightArmZ: 0.18,
        leftLegX: -0.62 * jumpP,
        rightLegX: -0.38 * jumpP,
      },
      fox: {
        bodyPosY: Math.abs(fRun) * 0.12 * (1 - jumpP * 0.5),
        bodyRotX: -0.14 + 0.24 * jumpP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.06,
        headRotY: 0.45 * jumpP,
        headRotZ: 0,
        leftArmX: 1.25 + 0.65 * jumpP,
        leftArmY: 0,
        leftArmZ: -0.38,
        rightArmX: 1.25 + 0.65 * jumpP,
        rightArmY: 0,
        rightArmZ: 0.38,
        leftLegX: -fRun * 0.65 * (1 - jumpP * 0.5),
        rightLegX: fRun * 0.65 * (1 - jumpP * 0.5),
      },
    };
  }

  // Inside the giant snowball (models are hidden right at BOOM impact — clean neutral tucked pose!)
  return {
    santa: {
      bodyPosY: 0,
      bodyRotX: -0.15,
      bodyRotY: 0,
      bodyRotZ: 0,
      headRotX: 0,
      headRotY: 0,
      headRotZ: 0,
      leftArmX: 1.45,
      leftArmY: 0,
      leftArmZ: -0.25,
      rightArmX: 1.45,
      rightArmY: 0,
      rightArmZ: 0.25,
      leftLegX: 0.25,
      rightLegX: -0.25,
    },
    fox: {
      bodyPosY: 0,
      bodyRotX: -0.15,
      bodyRotY: 0,
      bodyRotZ: 0,
      headRotX: 0,
      headRotY: 0,
      headRotZ: 0,
      leftArmX: 1.45,
      leftArmY: 0,
      leftArmZ: -0.25,
      rightArmX: 1.45,
      rightArmY: 0,
      rightArmZ: 0.25,
      leftLegX: -0.25,
      rightLegX: 0.25,
    },
  };
}

/**
 * Computes anatomically verified joint poses for the 4-Act Tennis-Court Victory Finale Cutscene:
 * - Act 0 (`0..2.2s`): Giant snowball slams into the Tennis Court Net and rebounds to a stop.
 * - Act 1 (`2.2..7.2s`): Snowball breaks apart -> collected skiers/animals scatter -> Moose bolts into forest with gift sack -> Santa & Fox square off!
 * - Act 2 (`7.2..12.8s`): Matrix Bullet-Time! Fox flying forward kick vs Santa true BACKWARD limbo dodge (`+leanBack`)!
 * - Act 3 (`12.8..19.8s`): Retro Japanese comedy kung-fu — Crane/Tiger stances, rapid forward chop flurry, mid-air clash!
 */
export function computeFinaleCutscenePoses(
  t: number,
  totalTime: number,
): DualCharacterCutscenePoses {
  if (t < 7.2) {
    // ACT 0-1: Snowball slams tennis net, crumbles, crowd scatters, moose bolts with sack -> Santa & Fox square off!
    const emergeP = smoothstep(t, 3.0, 5.2);
    const guardP = smoothstep(t, 5.2, 6.15);
    const reactYaw = smoothstep(t, 4.2, 5.0) * (1 - smoothstep(t, 5.4, 6.1)) * 0.45;
    return {
      santa: {
        bodyPosY: Math.abs(Math.sin(t * 7.5)) * 0.1 * emergeP * (1 - guardP * 0.4),
        bodyRotX: -0.12 * guardP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.06 * emergeP,
        headRotY: reactYaw,
        headRotZ: 0,
        leftArmX: 0.55 * emergeP + 0.75 * guardP,
        leftArmY: 0,
        leftArmZ: -0.26,
        rightArmX: 0.65 * emergeP + 0.9 * guardP,
        rightArmY: 0,
        rightArmZ: 0.18,
        leftLegX: 0.25 * guardP,
        rightLegX: -0.25 * guardP,
      },
      fox: {
        bodyPosY: Math.abs(Math.sin(t * 8.2 + 0.6)) * 0.1 * emergeP * (1 - guardP * 0.4),
        bodyRotX: -0.14 * guardP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.08 * emergeP,
        headRotY: -reactYaw,
        headRotZ: 0,
        leftArmX: 0.65 * emergeP + 0.9 * guardP,
        leftArmY: 0,
        leftArmZ: -0.18,
        rightArmX: 0.55 * emergeP + 0.75 * guardP,
        rightArmY: 0,
        rightArmZ: 0.26,
        leftLegX: 0.28 * guardP,
        rightLegX: -0.28 * guardP,
      },
    };
  }

  if (t < 12.8) {
    // ACT 2: MATRIX BULLET-TIME 360° ORBIT!
    const p = clamp((t - 7.2) / 5.6, 0, 1);
    const leanBack = smoothstep(p, 0.05, 0.35) * 1.15;
    const armSwirl = Math.sin(p * 10) * 0.38;

    return {
      // Santa: TRUE backward Matrix limbo (`+leanBack > 0`), knees braced down (`-leanBack * 0.85`),
      // arms swirling forward/outward in front of his leaning chest (NEVER twisted behind his back!)
      santa: {
        bodyPosY: -leanBack * 0.04,
        bodyRotX: leanBack,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: -leanBack * 0.42,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 0.62 + armSwirl,
        leftArmY: 0,
        leftArmZ: -0.88,
        rightArmX: 0.62 - armSwirl,
        rightArmY: 0,
        rightArmZ: 0.88,
        leftLegX: -leanBack * 0.85,
        rightLegX: -leanBack * 0.68,
      },
      // Fox: Reclined flying horizontal kung-fu kick aimed directly FORWARD at Santa!
      // bodyRotX (+0.85) + leftLegX (+0.72) = +1.57 (+π/2) -> kicking foot points horizontally straight FORWARD (-Z local)!
      fox: {
        bodyPosY: 0,
        bodyRotX: 0.85,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: -0.52,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.15,
        leftArmY: 0,
        leftArmZ: -0.45,
        rightArmX: 0.55,
        rightArmY: 0,
        rightArmZ: 0.55,
        leftLegX: 0.72,
        rightLegX: -0.32,
      },
    };
  }

  // ACT 3: RETRO JAPANESE COMEDY MARTIAL-ARTS DUEL!
  const p = clamp((t - 12.8) / 7.0, 0, 1);

  if (p < 0.28) {
    // Comedic Crane Master (Santa) vs Crouching Tiger Claw (Fox) stance!
    const stance = Math.sin(p * 34);
    return {
      santa: {
        bodyPosY: 0,
        bodyRotX: -0.06,
        bodyRotY: 0,
        bodyRotZ: 0.1,
        headRotX: 0.04,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 2.05,
        leftArmY: 0,
        leftArmZ: -0.78,
        rightArmX: 1.55,
        rightArmY: 0,
        rightArmZ: 0.72,
        leftLegX: 1.18, // Front crane knee raised FORWARD!
        rightLegX: 0.04,
      },
      fox: {
        bodyPosY: -0.08,
        bodyRotX: -0.22,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.16,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.65 + stance * 0.22,
        leftArmY: 0,
        leftArmZ: -0.35,
        rightArmX: 1.25 - stance * 0.22,
        rightArmY: 0,
        rightArmZ: 0.35,
        leftLegX: 0.35,
        rightLegX: -0.35,
      },
    };
  }

  if (p < 0.8) {
    // Rapid hilarious karate chop / slap flurry — arms ALWAYS stay forward in [+0.9, +2.2]!
    const flurry = Math.sin(totalTime * 36);
    return {
      santa: {
        bodyPosY: 0,
        bodyRotX: -0.16,
        bodyRotY: 0,
        bodyRotZ: flurry * 0.14,
        headRotX: 0.08,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.55 + flurry * 0.65,
        leftArmY: 0,
        leftArmZ: -0.25,
        rightArmX: 1.55 - flurry * 0.65,
        rightArmY: 0,
        rightArmZ: 0.25,
        leftLegX: flurry * 0.65,
        rightLegX: -flurry * 0.65,
      },
      fox: {
        bodyPosY: 0,
        bodyRotX: -0.16,
        bodyRotY: 0,
        bodyRotZ: -flurry * 0.14,
        headRotX: 0.08,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.55 - flurry * 0.65,
        leftArmY: 0,
        leftArmZ: -0.25,
        rightArmX: 1.55 + flurry * 0.65,
        rightArmY: 0,
        rightArmZ: 0.25,
        leftLegX: -flurry * 0.68,
        rightLegX: flurry * 0.68,
      },
    };
  }

  // Final synchronized mid-air clash freeze-frame! Both punch straight FORWARD toward each other!
  const leapP = Math.min(1, (p - 0.8) / 0.1);
  const easeLeap = 1 - Math.pow(1 - leapP, 3);
  return {
    santa: {
      bodyPosY: 0,
      bodyRotX: -0.26 * easeLeap,
      bodyRotY: 0,
      bodyRotZ: 0,
      headRotX: 0.14 * easeLeap,
      headRotY: 0,
      headRotZ: 0,
      leftArmX: 0.72,
      leftArmY: 0,
      leftArmZ: -0.45,
      rightArmX: 1.82,
      rightArmY: 0,
      rightArmZ: 0.12,
      leftLegX: 0.92,
      rightLegX: -0.75,
    },
    fox: {
      bodyPosY: 0,
      bodyRotX: -0.26 * easeLeap,
      bodyRotY: 0,
      bodyRotZ: 0,
      headRotX: 0.14 * easeLeap,
      headRotY: 0,
      headRotZ: 0,
      leftArmX: 1.82,
      leftArmY: 0,
      leftArmZ: -0.12,
      rightArmX: 0.72,
      rightArmY: 0,
      rightArmZ: 0.45,
      leftLegX: -0.75,
      rightLegX: 0.92,
    },
  };
}
