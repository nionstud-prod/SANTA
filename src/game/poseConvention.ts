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
 * Computes anatomically verified joint poses for the Post-Stage-1 Catch & Snowball Cutscene.
 */
export function computeCatchCutscenePoses(t: number): DualCharacterCutscenePoses {
  const p = clamp(t / 3.4, 0, 1);
  const tackleP = smoothstep(p, 0.08, 0.55);

  if (p < 0.55) {
    // Santa dives FORWARD with both arms outstretched forward toward Fox (`+1.75 rad`, never `-1.45`!)
    // Fox spins around in alarm throwing both paws UP & FORWARD (`+1.85 rad`, outward Z)!
    return {
      santa: {
        bodyPosY: 0,
        bodyRotX: 0,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.32 * tackleP,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.75,
        leftArmY: 0,
        leftArmZ: -0.18,
        rightArmX: 1.75,
        rightArmY: 0,
        rightArmZ: 0.18,
        leftLegX: -0.55 * tackleP,
        rightLegX: -0.32 * tackleP,
      },
      fox: {
        bodyPosY: 0,
        bodyRotX: 0.16 * tackleP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: -0.1 * tackleP,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.85,
        leftArmY: 0,
        leftArmZ: -0.42,
        rightArmX: 1.85,
        rightArmY: 0,
        rightArmZ: 0.42,
        leftLegX: 0.18 * tackleP,
        rightLegX: -0.18 * tackleP,
      },
    };
  }

  // Tumbling scuffle down the snowy chute — both characters flail forward & overhead naturally!
  const flail = Math.sin(t * 20);
  return {
    santa: {
      bodyPosY: 0,
      bodyRotX: 0,
      bodyRotY: 0,
      bodyRotZ: 0,
      headRotX: 0,
      headRotY: 0,
      headRotZ: 0,
      leftArmX: 1.85 + flail * 0.35,
      leftArmY: 0,
      leftArmZ: -0.36,
      rightArmX: 1.85 - flail * 0.35,
      rightArmY: 0,
      rightArmZ: 0.36,
      leftLegX: flail * 0.65,
      rightLegX: -flail * 0.65,
    },
    fox: {
      bodyPosY: 0,
      bodyRotX: 0,
      bodyRotY: 0,
      bodyRotZ: 0,
      headRotX: 0,
      headRotY: 0,
      headRotZ: 0,
      leftArmX: 1.9 - flail * 0.35,
      leftArmY: 0,
      leftArmZ: -0.38,
      rightArmX: 1.9 + flail * 0.35,
      rightArmY: 0,
      rightArmZ: 0.38,
      leftLegX: -flail * 0.65,
      rightLegX: flail * 0.65,
    },
  };
}

/**
 * Computes anatomically verified joint poses for the 3-Act Victory Finale Cutscene:
 * - Act 0 (0..4.0s): Snowball melts -> Santa & Fox square off in forward combat guard.
 * - Act 1 (4.0..9.8s): Matrix Bullet-Time! Fox flying forward kick vs Santa true BACKWARD limbo dodge (`+leanBack`)!
 * - Act 2 (9.8..17.5s): Retro Japanese comedy kung-fu — Crane/Tiger stances, rapid forward chop flurry, mid-air clash!
 */
export function computeFinaleCutscenePoses(
  t: number,
  totalTime: number,
): DualCharacterCutscenePoses {
  if (t < 4.0) {
    // ACT 0: Snowball melts -> both emerge into crisp forward combat guard!
    const p = clamp(t / 4.0, 0, 1);
    const emergeP = smoothstep(p, 0.48, 0.95);
    return {
      santa: {
        bodyPosY: Math.abs(Math.sin(p * Math.PI * 4)) * 0.12 * emergeP,
        bodyRotX: -0.1 * emergeP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.05 * emergeP,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.25 * emergeP,
        leftArmY: 0,
        leftArmZ: -0.26,
        rightArmX: 1.55 * emergeP,
        rightArmY: 0,
        rightArmZ: 0.18,
        leftLegX: 0.25 * emergeP,
        rightLegX: -0.25 * emergeP,
      },
      fox: {
        bodyPosY: Math.abs(Math.sin(p * Math.PI * 4 + 0.6)) * 0.1 * emergeP,
        bodyRotX: -0.14 * emergeP,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0.08 * emergeP,
        headRotY: 0,
        headRotZ: 0,
        leftArmX: 1.55 * emergeP,
        leftArmY: 0,
        leftArmZ: -0.18,
        rightArmX: 1.25 * emergeP,
        rightArmY: 0,
        rightArmZ: 0.26,
        leftLegX: 0.28 * emergeP,
        rightLegX: -0.28 * emergeP,
      },
    };
  }

  if (t < 9.8) {
    // ACT 1: MATRIX BULLET-TIME 360° ORBIT!
    const p = clamp((t - 4.0) / 5.8, 0, 1);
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

  // ACT 2: RETRO JAPANESE COMEDY MARTIAL-ARTS DUEL!
  const p = clamp((t - 9.8) / 7.7, 0, 1);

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
