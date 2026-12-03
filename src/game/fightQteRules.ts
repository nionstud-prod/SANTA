import type { RigPoseSample } from './poseConvention';
import type {
  FightQteActionKind,
  FightQteCameraAngle,
  FightQteHudSnapshot,
  FightQtePhase,
} from './types';

/**
 * Pure deterministic rules, QTE exchange sequence, dynamic camera cuts, and anatomically verified
 * character poses for the Post-Finale Interactive Martial-Arts Duel (Santa vs Fox).
 *
 * Pose convention (matches `src/game/poseConvention.ts` strictly):
 * - Both rigs face local -Z (`santa.root.rotation.y = -π/2` faces +X toward Fox; `fox.root.rotation.y = +π/2` faces -X toward Santa).
 * - Hanging arms/legs point -Y; `+rx` swings limbs FORWARD (`-Z`), `-rx` swings backward behind spine.
 * - Left arm outward abduction is `leftArmZ < 0`; right arm outward abduction is `rightArmZ > 0`.
 * - `+bodyRotX` leans torso BACKWARD (Matrix limbo); `-bodyRotX` leans torso FORWARD.
 */

export interface FightQteBeatDef {
  id: number;
  action: FightQteActionKind;
  /** Physical KeyboardEvent.code (layout-independent across EN/RU keyboards!) */
  keyCode: string;
  /** Short legible label displayed inside the circular on-screen QTE prompt */
  keyLabel: string;
  /** Secondary Russian action verb shown beneath/around the circle */
  actionLabel: string;
  /** Dramatic camera cut for this exchange */
  cameraAngle: FightQteCameraAngle;
  /** Style badge shown in the top cinema bar */
  cameraBadge: string;
  /** Circular prompt anchor on screen (percent) */
  xPct: number;
  yPct: number;
  /** Seconds of approach telegraph before the active QTE ring appears */
  windupSec: number;
  /** Time window (seconds) to press the circular key prompt */
  windowSec: number;
  /** Comic callout text on successful parry/strike */
  successCallout: string;
  /** Fox HP damage dealt on strike (parries deal small chip/stagger) */
  foxDamage: number;
}

export const FIGHT_QTE_SANTA_MAX_HEARTS = 3;

export const FIGHT_QTE_BEATS: readonly FightQteBeatDef[] = [
  {
    id: 1,
    action: 'parry',
    keyCode: 'KeyA',
    keyLabel: 'A',
    actionLabel: 'ОТБИТЬ УДАР!',
    cameraAngle: 'side_wide',
    cameraBadge: 'РАКУРС · ШИРОКИЙ ПЛАН',
    xPct: 49,
    yPct: 46,
    windupSec: 0.7,
    windowSec: 2.35,
    successCallout: 'БЛОК!!',
    foxDamage: 6,
  },
  {
    id: 2,
    action: 'strike',
    keyCode: 'KeyD',
    keyLabel: 'D',
    actionLabel: 'БЕЙ В ОТВЕТ!',
    cameraAngle: 'over_santa',
    cameraBadge: 'РАКУРС · ИЗ-ЗА ПЛЕЧА ДЕДА',
    xPct: 64,
    yPct: 44,
    windupSec: 0.55,
    windowSec: 2.25,
    successCallout: 'НА!! КИЯ!',
    foxDamage: 14,
  },
  {
    id: 3,
    action: 'parry',
    keyCode: 'KeyW',
    keyLabel: 'W',
    actionLabel: 'УКЛОН МАТРИЦЫ!',
    cameraAngle: 'matrix_orbit',
    cameraBadge: 'BULLET-TIME · 360°',
    xPct: 50,
    yPct: 38,
    windupSec: 0.65,
    windowSec: 2.15,
    successCallout: 'МАТРИЦА!!',
    foxDamage: 8,
  },
  {
    id: 4,
    action: 'strike',
    keyCode: 'Space',
    keyLabel: 'ПРОБЕЛ',
    actionLabel: 'АППЕРКОТ!',
    cameraAngle: 'low_hero',
    cameraBadge: 'РАКУРС · СНИЗУ ВВЕРХ',
    xPct: 54,
    yPct: 54,
    windupSec: 0.55,
    windowSec: 2.1,
    successCallout: 'БАМ!! В ЧЕЛЮСТЬ!',
    foxDamage: 16,
  },
  {
    id: 5,
    action: 'parry',
    keyCode: 'KeyQ',
    keyLabel: 'Q',
    actionLabel: 'ПАРИРУЙ ХВОСТ!',
    cameraAngle: 'over_fox',
    cameraBadge: 'РАКУРС · ОТ ЛИСА',
    xPct: 34,
    yPct: 56,
    windupSec: 0.55,
    windowSec: 2.0,
    successCallout: 'ПЕРЕХВАТ!!',
    foxDamage: 8,
  },
  {
    id: 6,
    action: 'strike',
    keyCode: 'KeyE',
    keyLabel: 'E',
    actionLabel: 'КУНГ-ФУ ШЛЕПОК!',
    cameraAngle: 'closeup_clash',
    cameraBadge: 'РАКУРС · КРУПНЫЙ ПЛАН',
    xPct: 66,
    yPct: 46,
    windupSec: 0.5,
    windowSec: 1.95,
    successCallout: 'ШЛЁП!! КИЯ!!',
    foxDamage: 16,
  },
  {
    id: 7,
    action: 'parry',
    keyCode: 'KeyS',
    keyLabel: 'S',
    actionLabel: 'ОТБЕЙ ПРЫЖОК!',
    cameraAngle: 'matrix_orbit',
    cameraBadge: 'BULLET-TIME · ЗАМЕДЛЕНИЕ',
    xPct: 44,
    yPct: 60,
    windupSec: 0.55,
    windowSec: 1.9,
    successCallout: 'ОТБИЛ!!',
    foxDamage: 10,
  },
  {
    id: 8,
    action: 'strike',
    keyCode: 'KeyF',
    keyLabel: 'F',
    actionLabel: 'ФИНАЛЬНЫЙ УДАР!',
    cameraAngle: 'ko_launch',
    cameraBadge: 'ФИНАЛ · НОКАУТ!',
    xPct: 52,
    yPct: 44,
    windupSec: 0.55,
    windowSec: 2.2,
    successCallout: 'НОКАУТ!!',
    foxDamage: 22,
  },
];

export interface FightQteState {
  phase: FightQtePhase;
  beatIndex: number;
  beatTimer: number;
  santaHearts: number;
  maxSantaHearts: number;
  foxHp: number;
  scoreBonus: number;
  hitsLanded: number;
  parriesLanded: number;
  lastResult: 'none' | 'success' | 'miss';
  feedbackText: string;
  feedbackTimer: number;
  cameraAngle: FightQteCameraAngle;
  koTimer: number;
}

export interface FightQteStepResult {
  promptActivated: boolean;
  timedOutMiss: boolean;
  defeatTriggered: boolean;
  victoryCompleted: boolean;
}

export interface FightQteInputResult {
  handled: boolean;
  success: boolean;
  wrongKey: boolean;
  calloutText: string;
  action: FightQteActionKind;
  koTriggered: boolean;
  defeatTriggered: boolean;
}

export interface FightQteScenePose {
  santaX: number;
  santaY: number;
  santaYaw: number;
  foxX: number;
  foxY: number;
  foxYaw: number;
  foxRollZ: number;
  santaPose: RigPoseSample;
  foxPose: RigPoseSample;
  matrixGlow: boolean;
}

export interface FightQteCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

export function createInitialFightQteState(): FightQteState {
  return {
    phase: 'windup',
    beatIndex: 0,
    beatTimer: 0,
    santaHearts: FIGHT_QTE_SANTA_MAX_HEARTS,
    maxSantaHearts: FIGHT_QTE_SANTA_MAX_HEARTS,
    foxHp: 100,
    scoreBonus: 0,
    hitsLanded: 0,
    parriesLanded: 0,
    lastResult: 'none',
    feedbackText: '',
    feedbackTimer: 0,
    cameraAngle: FIGHT_QTE_BEATS[0].cameraAngle,
    koTimer: 0,
  };
}

export function getCurrentFightBeat(state: FightQteState): FightQteBeatDef {
  const idx = Math.max(0, Math.min(FIGHT_QTE_BEATS.length - 1, state.beatIndex));
  return FIGHT_QTE_BEATS[idx];
}

function advanceAfterResolve(state: FightQteState): void {
  if (state.santaHearts <= 0) {
    state.phase = 'defeat';
    state.beatTimer = 0;
    return;
  }
  if (state.beatIndex >= FIGHT_QTE_BEATS.length - 1 || state.foxHp <= 0) {
    state.foxHp = 0;
    state.phase = 'ko_outro';
    state.cameraAngle = 'ko_launch';
    state.koTimer = 0;
    return;
  }
  state.beatIndex += 1;
  state.phase = 'windup';
  state.beatTimer = 0;
  state.lastResult = 'none';
  state.cameraAngle = getCurrentFightBeat(state).cameraAngle;
}

export function stepFightQte(state: FightQteState, dt: number): FightQteStepResult {
  const res: FightQteStepResult = {
    promptActivated: false,
    timedOutMiss: false,
    defeatTriggered: false,
    victoryCompleted: false,
  };

  if (state.feedbackTimer > 0) {
    state.feedbackTimer = Math.max(0, state.feedbackTimer - dt);
  }

  if (state.phase === 'defeat') {
    return res;
  }

  if (state.phase === 'ko_outro') {
    state.koTimer += dt;
    if (state.koTimer >= 2.25) {
      res.victoryCompleted = true;
    }
    return res;
  }

  const beat = getCurrentFightBeat(state);
  state.beatTimer += dt;

  if (state.phase === 'windup') {
    if (state.beatTimer >= beat.windupSec) {
      state.phase = 'prompt';
      state.beatTimer = 0;
      res.promptActivated = true;
    }
    return res;
  }

  if (state.phase === 'prompt') {
    if (state.beatTimer >= beat.windowSec) {
      // Missed timing window -> Fox lands a counter hit on Santa
      state.santaHearts = Math.max(0, state.santaHearts - 1);
      state.lastResult = 'miss';
      state.feedbackText = beat.action === 'parry' ? 'ПРОПУСТИЛ УДАР!' : 'МИМО!';
      state.feedbackTimer = 0.85;
      state.phase = 'resolve_miss';
      state.beatTimer = 0;
      res.timedOutMiss = true;
      if (state.santaHearts <= 0) {
        res.defeatTriggered = true;
      }
    }
    return res;
  }

  // resolve_hit or resolve_miss recovery hold
  const resolveDuration = state.phase === 'resolve_hit' ? 0.62 : 0.72;
  if (state.beatTimer >= resolveDuration) {
    advanceAfterResolve(state);
  }

  return res;
}

/**
 * Evaluates a physical key press (KeyboardEvent.code) or circular on-screen QTE button tap.
 * Only active during `phase === 'prompt'`.
 */
export function submitFightQteKey(state: FightQteState, keyCode: string): FightQteInputResult {
  const beat = getCurrentFightBeat(state);
  if (state.phase !== 'prompt') {
    return {
      handled: false,
      success: false,
      wrongKey: false,
      calloutText: '',
      action: beat.action,
      koTriggered: false,
      defeatTriggered: false,
    };
  }

  const matched = keyCode === beat.keyCode;
  if (matched) {
    state.lastResult = 'success';
    state.feedbackText = beat.successCallout;
    state.feedbackTimer = 0.9;
    state.foxHp = Math.max(0, state.foxHp - beat.foxDamage);
    state.scoreBonus += beat.action === 'strike' ? 300 : 200;
    if (beat.action === 'strike') {
      state.hitsLanded += 1;
    } else {
      state.parriesLanded += 1;
    }
    state.phase = 'resolve_hit';
    state.beatTimer = 0;
    const isFinalBeat = state.beatIndex >= FIGHT_QTE_BEATS.length - 1 || state.foxHp <= 0;
    return {
      handled: true,
      success: true,
      wrongKey: false,
      calloutText: beat.successCallout,
      action: beat.action,
      koTriggered: isFinalBeat,
      defeatTriggered: false,
    };
  }

  // Wrong key pressed during active prompt -> immediate miss penalty
  state.santaHearts = Math.max(0, state.santaHearts - 1);
  state.lastResult = 'miss';
  state.feedbackText = 'НЕ ТА КЛАВИША!';
  state.feedbackTimer = 0.85;
  state.phase = 'resolve_miss';
  state.beatTimer = 0;
  return {
    handled: true,
    success: false,
    wrongKey: true,
    calloutText: 'НЕ ТА КЛАВИША!',
    action: beat.action,
    koTriggered: false,
    defeatTriggered: state.santaHearts <= 0,
  };
}

export function toFightQteHudSnapshot(state: FightQteState): FightQteHudSnapshot {
  const beat = getCurrentFightBeat(state);
  const remainingRatio =
    state.phase === 'prompt'
      ? Math.max(0, Math.min(1, 1 - state.beatTimer / Math.max(0.05, beat.windowSec)))
      : state.phase === 'windup'
        ? 1
        : 0;

  return {
    phase: state.phase,
    round: Math.min(FIGHT_QTE_BEATS.length, state.beatIndex + 1),
    totalRounds: FIGHT_QTE_BEATS.length,
    santaHearts: state.santaHearts,
    maxSantaHearts: state.maxSantaHearts,
    foxHp: state.foxHp,
    cameraAngle: state.cameraAngle,
    cameraBadge: beat.cameraBadge,
    promptActive: state.phase === 'prompt',
    action: beat.action,
    keyCode: beat.keyCode,
    keyLabel: beat.keyLabel,
    actionLabel: beat.actionLabel,
    xPct: beat.xPct,
    yPct: beat.yPct,
    remainingRatio,
    feedbackText: state.feedbackTimer > 0 ? state.feedbackText : '',
    lastResult: state.lastResult,
  };
}

/**
 * Computes anatomically valid Santa & Fox combat poses for every QTE state.
 * All arm forward swings use positive `+rx`, abduction uses left `-rz` / right `+rz`,
 * and head rotations remain strictly within natural human/fox limits.
 */
export function computeFightQtePoses(
  state: FightQteState,
  totalTime: number,
): FightQteScenePose {
  const beat = getCurrentFightBeat(state);
  const breathe = Math.sin(totalTime * 6.5) * 0.06;

  // Base forward martial-arts guard poses (both facing each other across X=0)
  const santaPose: RigPoseSample = {
    bodyPosY: 0.04 + Math.abs(breathe) * 0.4,
    bodyRotX: -0.06,
    bodyRotY: 0.22,
    bodyRotZ: 0,
    headRotX: 0.04,
    headRotY: -0.14,
    headRotZ: 0,
    leftArmX: 1.28 + breathe,
    leftArmY: 0.14,
    leftArmZ: -0.34,
    rightArmX: 1.56 - breathe,
    rightArmY: -0.18,
    rightArmZ: 0.34,
    leftLegX: 0.32,
    rightLegX: -0.26,
  };

  const foxPose: RigPoseSample = {
    bodyPosY: 0.04 + Math.abs(breathe) * 0.4,
    bodyRotX: -0.08,
    bodyRotY: -0.22,
    bodyRotZ: 0,
    headRotX: 0.04,
    headRotY: 0.14,
    headRotZ: 0,
    leftArmX: 1.48 - breathe,
    leftArmY: 0.16,
    leftArmZ: -0.32,
    rightArmX: 1.24 + breathe,
    rightArmY: -0.16,
    rightArmZ: 0.32,
    leftLegX: -0.26,
    rightLegX: 0.34,
  };

  let santaX = -1.65;
  let santaY = 0.04;
  let foxX = 1.65;
  let foxY = 0.04;
  let foxRollZ = 0;
  const matrixGlow = beat.cameraAngle === 'matrix_orbit';

  if (state.phase === 'ko_outro') {
    const p = Math.min(1, state.koTimer / 1.4);
    // Santa strikes heroic victory kung-fu finish pose
    santaX = -0.75;
    santaPose.bodyRotX = -0.14;
    santaPose.bodyRotY = 0.28;
    santaPose.rightArmX = 1.85;
    santaPose.rightArmZ = 0.24;
    santaPose.leftArmX = 1.15;
    santaPose.leftArmZ = -0.58;
    santaPose.leftLegX = 0.48;
    santaPose.rightLegX = -0.38;

    // Fox sails backward into a snowbank!
    foxX = 1.1 + p * 6.8;
    foxY = Math.max(0.08, Math.sin(p * Math.PI) * 3.1);
    foxRollZ = -p * 2.1;
    foxPose.bodyRotX = 0.55;
    foxPose.leftArmX = 2.15;
    foxPose.leftArmZ = -0.6;
    foxPose.rightArmX = 2.1;
    foxPose.rightArmZ = 0.6;
    foxPose.leftLegX = 0.72;
    foxPose.rightLegX = 0.42;

    return {
      santaX,
      santaY,
      santaYaw: -Math.PI * 0.5,
      foxX,
      foxY,
      foxYaw: Math.PI * 0.5,
      foxRollZ,
      santaPose,
      foxPose,
      matrixGlow: false,
    };
  }

  if (state.phase === 'defeat') {
    // Santa knocked back on one knee while Fox celebrates
    santaX = -2.45;
    santaPose.bodyPosY = -0.22;
    santaPose.bodyRotX = 0.28;
    santaPose.headRotX = 0.18;
    santaPose.leftArmX = 0.85;
    santaPose.rightArmX = 0.92;
    santaPose.leftLegX = 0.52;
    santaPose.rightLegX = -0.45;

    foxX = 1.4;
    foxPose.bodyPosY = 0.08 + Math.abs(Math.sin(totalTime * 6)) * 0.16;
    foxPose.leftArmX = 2.25;
    foxPose.leftArmZ = -0.5;
    foxPose.rightArmX = 2.25;
    foxPose.rightArmZ = 0.5;
    return {
      santaX,
      santaY,
      santaYaw: -Math.PI * 0.5,
      foxX,
      foxY,
      foxYaw: Math.PI * 0.5,
      foxRollZ: 0,
      santaPose,
      foxPose,
      matrixGlow: false,
    };
  }

  if (state.phase === 'prompt' || state.phase === 'windup') {
    const tNorm =
      state.phase === 'windup'
        ? Math.min(1, state.beatTimer / Math.max(0.1, beat.windupSec)) * 0.45
        : 0.45 + Math.min(1, state.beatTimer / Math.max(0.1, beat.windowSec)) * 0.55;

    if (beat.action === 'parry') {
      // Fox lunges forward with an incoming kick/claw slash!
      foxX = 1.9 - tNorm * 1.45;
      foxY = matrixGlow ? 0.85 + Math.sin(tNorm * Math.PI) * 0.55 : 0.04 + Math.sin(tNorm * Math.PI) * 0.35;
      foxPose.bodyRotX = -0.24;
      foxPose.leftArmX = 1.92;
      foxPose.rightArmX = 1.35;
      foxPose.rightLegX = 1.18;
      foxPose.leftLegX = -0.35;

      // Santa braces for block / Matrix lean!
      santaX = -1.45;
      santaPose.bodyRotX = matrixGlow ? 0.22 + tNorm * 0.35 : -0.08;
      santaPose.leftArmX = 1.68;
      santaPose.leftArmZ = -0.25;
      santaPose.rightArmX = 1.72;
      santaPose.rightArmZ = 0.25;
    } else {
      // Fox leaves an opening; Santa winds up for a counter-strike!
      foxX = 1.35;
      foxPose.bodyRotX = 0.14;
      foxPose.leftArmX = 0.95;
      foxPose.rightArmX = 0.92;

      santaX = -1.75 + tNorm * 0.85;
      santaPose.bodyRotX = -0.18;
      santaPose.bodyRotY = 0.35;
      santaPose.rightArmX = 1.25 + tNorm * 0.55;
      santaPose.leftArmX = 1.55;
      santaPose.leftLegX = 0.45;
    }
  } else if (state.phase === 'resolve_hit') {
    const p = Math.min(1, state.beatTimer / 0.55);
    if (beat.action === 'parry') {
      // Santa cleanly deflects Fox's strike (Matrix limbo or crisp forearm block!)
      santaX = -1.15;
      santaPose.bodyRotX = matrixGlow ? 0.64 : -0.12;
      santaPose.leftArmX = 1.95;
      santaPose.leftArmZ = -0.42;
      santaPose.rightArmX = 1.85;
      santaPose.rightArmZ = 0.42;
      santaPose.leftLegX = 0.42;
      santaPose.rightLegX = -0.36;

      // Fox recoils backward off-balance
      foxX = 0.55 + p * 1.35;
      foxY = Math.sin(p * Math.PI) * 0.48;
      foxPose.bodyRotX = 0.36;
      foxPose.leftArmX = 1.85;
      foxPose.leftArmZ = -0.52;
      foxPose.rightArmX = 1.8;
      foxPose.rightArmZ = 0.52;
    } else {
      // Santa drives a powerful forward kung-fu punch/chop into Fox!
      santaX = -0.82 + p * 0.25;
      santaY = Math.sin(p * Math.PI) * 0.32;
      santaPose.bodyRotX = -0.22;
      santaPose.bodyRotY = -0.28;
      santaPose.rightArmX = 2.02;
      santaPose.rightArmZ = 0.14;
      santaPose.leftArmX = 1.08;
      santaPose.leftArmZ = -0.52;
      santaPose.leftLegX = 0.54;
      santaPose.rightLegX = -0.44;

      // Fox reels backward with paws flying up!
      foxX = 0.95 + p * 1.45;
      foxY = Math.sin(p * Math.PI) * 0.65;
      foxPose.bodyRotX = 0.48;
      foxPose.headRotX = -0.24;
      foxPose.leftArmX = 2.1;
      foxPose.leftArmZ = -0.58;
      foxPose.rightArmX = 2.05;
      foxPose.rightArmZ = 0.58;
      foxPose.leftLegX = 0.52;
      foxPose.rightLegX = -0.25;
    }
  } else if (state.phase === 'resolve_miss') {
    const p = Math.min(1, state.beatTimer / 0.65);
    // Fox connects; Santa staggers back!
    foxX = 0.45 + (1 - p) * 0.2;
    foxPose.bodyRotX = -0.26;
    foxPose.rightArmX = 1.98;
    foxPose.leftArmX = 1.35;
    foxPose.rightLegX = 0.95;

    santaX = -1.25 - p * 1.05;
    santaY = Math.sin(p * Math.PI) * 0.3;
    santaPose.bodyRotX = 0.44;
    santaPose.headRotX = -0.2;
    santaPose.leftArmX = 1.95;
    santaPose.leftArmZ = -0.55;
    santaPose.rightArmX = 1.9;
    santaPose.rightArmZ = 0.55;
  }

  return {
    santaX,
    santaY,
    santaYaw: -Math.PI * 0.5,
    foxX,
    foxY,
    foxYaw: Math.PI * 0.5,
    foxRollZ,
    santaPose,
    foxPose,
    matrixGlow,
  };
}

/**
 * Computes dramatic dynamic camera cuts for every round of the interactive QTE duel.
 */
export function computeFightQteCamera(
  state: FightQteState,
  totalTime: number,
  arenaZ = -4.0,
): FightQteCameraPose {
  const sway = Math.sin(totalTime * 2.4) * 0.22;

  switch (state.cameraAngle) {
    case 'side_wide':
      return {
        posX: sway,
        posY: 2.35,
        posZ: arenaZ + 7.4,
        lookX: 0,
        lookY: 1.45,
        lookZ: arenaZ,
        fov: 46,
      };
    case 'over_santa':
      return {
        posX: -4.4,
        posY: 2.15,
        posZ: arenaZ + 3.2,
        lookX: 0.9,
        lookY: 1.45,
        lookZ: arenaZ,
        fov: 44,
      };
    case 'over_fox':
      return {
        posX: 4.5,
        posY: 2.2,
        posZ: arenaZ + 3.1,
        lookX: -0.95,
        lookY: 1.4,
        lookZ: arenaZ,
        fov: 44,
      };
    case 'matrix_orbit': {
      const orbitAng = totalTime * 0.95 + state.beatIndex * 1.1;
      const rad = 6.1;
      return {
        posX: Math.sin(orbitAng) * rad,
        posY: 2.1 + Math.cos(orbitAng * 1.3) * 0.35,
        posZ: arenaZ + Math.cos(orbitAng) * rad,
        lookX: 0,
        lookY: 1.35,
        lookZ: arenaZ,
        fov: 42,
      };
    }
    case 'low_hero':
      return {
        posX: -1.1 + sway,
        posY: 0.95,
        posZ: arenaZ + 5.8,
        lookX: 0.15,
        lookY: 1.85,
        lookZ: arenaZ,
        fov: 50,
      };
    case 'closeup_clash':
      return {
        posX: sway * 0.6,
        posY: 1.85,
        posZ: arenaZ + 4.8,
        lookX: 0,
        lookY: 1.5,
        lookZ: arenaZ,
        fov: 38,
      };
    case 'ko_launch': {
      const pull = state.phase === 'ko_outro' ? Math.min(1, state.koTimer / 1.5) : 0;
      return {
        posX: 0.6 + pull * 2.1,
        posY: 2.05 + pull * 0.85,
        posZ: arenaZ + 6.8 + pull * 2.4,
        lookX: 0.4 + pull * 2.8,
        lookY: 1.55 + pull * 0.35,
        lookZ: arenaZ,
        fov: 44 + pull * 6,
      };
    }
  }
}
