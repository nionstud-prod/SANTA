import type {
  CharacterActionId,
  CharacterAnimId,
  CharacterPoseId,
} from './cutsceneSchema';

export interface CharacterPoseJoints {
  bodyY: number;
  bodyPitch: number;
  bodyRoll: number;
  headPitch: number;
  headYaw: number;
  lArmX: number;
  rArmX: number;
  lArmZ: number;
  rArmZ: number;
  lLegX: number;
  rLegX: number;
}

/**
 * Computes anatomically accurate Three.js Euler joint angles for `-Z`-facing rigs
 * (Santa "ОХРАНА" and Fox):
 *  - Negative `bodyPitch` / `headPitch` tilts FORWARD (toward `-Z`); positive tilts BACKWARD.
 *  - Positive `lArmX` / `rArmX` raises/swings arms FORWARD (`-Z`) and overhead; negative swings BACKWARD (`+Z`).
 *  - Positive `lArmZ` / negative `rArmZ` brings hands INWARD toward the chest; opposite flares them outward.
 */
export function computeCharacterPoseJoints(
  pose: CharacterPoseId,
  anim: CharacterAnimId,
  action: CharacterActionId,
  t: number,
): CharacterPoseJoints {
  let bodyY = 0;
  let bodyPitch = 0;
  let bodyRoll = 0;
  let headPitch = 0;
  let headYaw = 0;
  let lArmX = 0.08;
  let rArmX = 0.08;
  let lArmZ = -0.06;
  let rArmZ = 0.06;
  let lLegX = 0;
  let rLegX = 0;

  // 1. Pose baseline
  switch (pose) {
    case 'idle_guard':
      // Gentle forward guard-slouch & drowsy forward chin nod (never tilted backwards!)
      bodyPitch = -0.05;
      headPitch = -0.2;
      lArmX = 0.22;
      rArmX = 0.22;
      lArmZ = -0.06;
      rArmZ = 0.06;
      break;
    case 'sneak':
      bodyY = -0.2;
      bodyPitch = -0.26;
      headPitch = 0.16;
      lArmX = 0.62;
      rArmX = 0.48;
      lArmZ = 0.14;
      rArmZ = -0.14;
      lLegX = 0.28;
      rLegX = -0.24;
      break;
    case 'carry_sack':
      // Arms naturally forward & up gripping the braided over-the-shoulder sack straps
      bodyPitch = -0.14;
      headPitch = 0.06;
      lArmX = 1.75;
      rArmX = 1.75;
      lArmZ = 0.36;
      rArmZ = -0.36;
      break;
    case 'angry_fist':
      bodyPitch = -0.1;
      headPitch = -0.04;
      lArmX = 0.35;
      rArmX = 2.15;
      lArmZ = -0.08;
      rArmZ = -0.12;
      break;
    case 'wave':
      lArmX = 0.16;
      rArmX = 2.45;
      lArmZ = -0.06;
      rArmZ = 0.32 + Math.sin(t * 9) * 0.28;
      break;
    case 'jump_pose':
      bodyY = 0.45;
      bodyPitch = -0.1;
      lArmX = 1.95;
      rArmX = 1.95;
      lArmZ = -0.18;
      rArmZ = 0.18;
      lLegX = 0.55;
      rLegX = -0.45;
      break;
    case 'crouch':
      bodyY = -0.34;
      bodyPitch = -0.34;
      headPitch = 0.22;
      lArmX = 0.65;
      rArmX = 0.65;
      lArmZ = 0.12;
      rArmZ = -0.12;
      lLegX = 0.48;
      rLegX = 0.48;
      break;
    case 'surrender':
      lArmX = 2.55;
      rArmX = 2.55;
      lArmZ = -0.28;
      rArmZ = 0.28;
      break;
    case 'defeat_slump':
      bodyY = -0.18;
      bodyPitch = -0.26;
      headPitch = -0.32;
      lArmX = 0.22;
      rArmX = 0.22;
      lArmZ = -0.1;
      rArmZ = 0.1;
      break;
    case 'victory_cheer':
      bodyY = 0.12;
      bodyPitch = 0.04;
      headPitch = 0.14;
      lArmX = 2.5;
      rArmX = 2.5;
      lArmZ = -0.34;
      rArmZ = 0.34;
      break;
    default:
      break;
  }

  const hasRaisedLeftArm = lArmX > 1.2;
  const hasRaisedRightArm = rArmX > 1.2;

  // 2. Procedural animation overlay
  switch (anim) {
    case 'idle':
      bodyY += Math.sin(t * 2.6) * 0.04;
      lArmX += Math.sin(t * 2.6) * 0.05;
      rArmX -= Math.sin(t * 2.6) * 0.05;
      break;
    case 'walk': {
      const s = Math.sin(t * 5.2);
      bodyY += Math.abs(s) * 0.07;
      bodyPitch -= 0.04;
      lLegX += s * 0.55;
      rLegX -= s * 0.55;
      if (pose !== 'carry_sack') {
        lArmX += hasRaisedLeftArm ? s * 0.1 : 0.12 - s * 0.42;
        rArmX += hasRaisedRightArm ? -s * 0.1 : 0.12 + s * 0.42;
      } else {
        lArmX += s * 0.05;
        rArmX -= s * 0.05;
      }
      break;
    }
    case 'sneak_walk': {
      const s = Math.sin(t * 4.2);
      bodyY += Math.abs(s) * 0.06;
      bodyRoll += s * 0.08;
      lLegX += s * 0.48;
      rLegX -= s * 0.48;
      if (pose !== 'carry_sack') {
        lArmX -= s * (hasRaisedLeftArm ? 0.1 : 0.22);
        rArmX += s * (hasRaisedRightArm ? 0.1 : 0.22);
      }
      headYaw += Math.sin(t * 2.1) * 0.35;
      break;
    }
    case 'run': {
      const s = Math.sin(t * 9.5);
      bodyY += Math.abs(s) * 0.14;
      bodyPitch -= 0.14;
      lLegX += s * 0.85;
      rLegX -= s * 0.85;
      if (pose !== 'carry_sack') {
        lArmX += hasRaisedLeftArm ? s * 0.12 : 0.24 - s * 0.72;
        rArmX += hasRaisedRightArm ? -s * 0.12 : 0.24 + s * 0.72;
      } else {
        lArmX += s * 0.08;
        rArmX -= s * 0.08;
      }
      break;
    }
    case 'sprint': {
      const s = Math.sin(t * 14.5);
      bodyY += Math.abs(s) * 0.19;
      bodyPitch -= 0.2;
      lLegX += s * 1.05;
      rLegX -= s * 1.05;
      if (pose !== 'carry_sack') {
        lArmX += hasRaisedLeftArm ? s * 0.14 : 0.3 - s * 0.88;
        rArmX += hasRaisedRightArm ? -s * 0.14 : 0.3 + s * 0.88;
      } else {
        lArmX += s * 0.09;
        rArmX -= s * 0.09;
      }
      break;
    }
    case 'jump': {
      const arc = Math.abs(Math.sin(t * 3.8));
      bodyY += arc * 1.25;
      lLegX += arc * 0.5;
      rLegX -= arc * 0.4;
      if (pose !== 'carry_sack') {
        lArmX = Math.min(2.65, lArmX + arc * (hasRaisedLeftArm ? 0.25 : 1.35));
        rArmX = Math.min(2.65, rArmX + arc * (hasRaisedRightArm ? 0.25 : 1.35));
      }
      break;
    }
    case 'somersault': {
      const phase = (t * 1.4) % 1;
      bodyY += Math.sin(phase * Math.PI) * 1.85;
      bodyPitch = -phase * Math.PI * 2;
      break;
    }
    case 'climb': {
      const s = Math.sin(t * 7.5);
      bodyY += Math.sin(t * 3.75) * 0.12;
      bodyPitch -= 0.08;
      lArmX = 1.85 + s * 0.65;
      rArmX = 1.85 - s * 0.65;
      lArmZ = 0.2;
      rArmZ = -0.2;
      lLegX = -s * 0.55;
      rLegX = s * 0.55;
      break;
    }
    case 'celebrate': {
      const hop = Math.abs(Math.sin(t * 7.2));
      bodyY += hop * 0.45;
      lArmX = 2.45 + Math.sin(t * 12) * 0.25;
      rArmX = 2.45 - Math.sin(t * 12) * 0.25;
      lArmZ = -0.32;
      rArmZ = 0.32;
      bodyRoll = Math.sin(t * 6) * 0.12;
      break;
    }
    default:
      break;
  }

  // 3. Action accents
  switch (action) {
    case 'look_back':
      headYaw += 1.05 + Math.sin(t * 5) * 0.15;
      break;
    case 'alarm_react':
      bodyY += Math.abs(Math.sin(t * 11)) * 0.16;
      headPitch = 0.06;
      headYaw += Math.sin(t * 14) * 0.24;
      lArmX = 2.15;
      rArmX = 2.15;
      lArmZ = -0.22;
      rArmZ = 0.22;
      break;
    case 'grab_sack':
      bodyPitch -= 0.18;
      lArmX = 1.4 + Math.sin(t * 8) * 0.2;
      rArmX = 1.4 - Math.sin(t * 8) * 0.2;
      lArmZ = 0.22;
      rArmZ = -0.22;
      break;
    case 'point_forward':
      rArmX = 1.58;
      rArmZ = -0.04;
      break;
    case 'shiver':
      bodyRoll += Math.sin(t * 32) * 0.08;
      headYaw += Math.sin(t * 28) * 0.1;
      break;
    case 'brown_turbo':
      bodyPitch -= 0.22;
      bodyRoll += Math.sin(t * 18) * 0.09;
      break;
    default:
      break;
  }

  // 4. Anatomical guardrails: arms never wrap over the head past vertical (> 2.82 rad)
  //    or twist unnaturally behind the back (< -0.85 rad during full-stride backswing).
  lArmX = Math.max(-0.85, Math.min(2.82, lArmX));
  rArmX = Math.max(-0.85, Math.min(2.82, rArmX));

  return {
    bodyY,
    bodyPitch,
    bodyRoll,
    headPitch,
    headYaw,
    lArmX,
    rArmX,
    lArmZ,
    rArmZ,
    lLegX,
    rLegX,
  };
}
