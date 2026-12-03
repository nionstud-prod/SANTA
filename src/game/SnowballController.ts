import * as THREE from 'three';
import { RunnerAudio } from './audio';
import { createWinterTree, type FoxRig, type SantaRig } from './models';
import {
  computeCatchCutscenePoses,
  computeFinaleCutscenePoses,
  type RigPoseSample,
} from './poseConvention';
import {
  REWIND_DRAIN_PER_SEC,
  REWIND_MIN_ACTIVATION,
  dampValue,
} from './rules';
import {
  computeFightQteCamera,
  computeFightQtePoses,
  type FightQteState,
} from './fightQteRules';
import {
  createFinaleEffectsRig,
  createSnowballHazardMesh,
  createSnowballHeroRig,
  createSnowballSectionGeometryGroup,
  createSnowballTrailPool,
  syncAttachedSkiersOnRig,
  type SnowballHeroRig,
  type SnowballTrailEntry,
} from './snowballAssets';
import {
  SNOWBALL_BASE_RADIUS,
  SNOWBALL_CEILING_HEIGHT,
  SNOWBALL_LANE_WIDTH,
  SNOWBALL_MAX_SPEED,
  SNOWBALL_SLOPE_PITCH,
  SNOWBALL_START_SPEED,
  computeSnowballCrossSectionPose,
  createInitialSnowballState,
  steerSnowball,
  stepSnowballSimulation,
} from './snowballRules';
import type { ProceduralTexturePack } from './textures';
import type {
  AttachedSkier,
  ComicTone,
  SnowballSimState,
  SnowballSlot,
  SnowballSurface,
  SnowballTrailMark,
} from './types';

interface SnowballRewindFrame {
  distance: number;
  elapsed: number;
  speed: number;
  surface: SnowballSurface;
  targetSlot: SnowballSlot;
  slotPos: number;
  ceilingBlend: number;
  rollAngle: number;
  radius: number;
  snowflakes: number;
  score: number;
  stuckTotal: number;
  lastTrailDist: number;
  attachedSkiers: AttachedSkier[];
  hazards: Array<{ id: number; liveSlot: number; crossVel: number; consumed: boolean }>;
  collectedPickupIds: number[];
  trailMarks: SnowballTrailMark[];
}

interface MountedSection {
  id: number;
  startDist: number;
  endDist: number;
  group: THREE.Group;
}

interface MountedHazard {
  id: number;
  mesh: THREE.Group;
}

interface MountedPickup {
  id: number;
  mesh: THREE.Group;
}

export interface SnowballCallbacks {
  emitParticles: (
    count: number,
    x: number,
    y: number,
    z: number,
    spreadX: number,
    spreadY: number,
    spreadZ: number,
    speedMin: number,
    speedMax: number,
    sizeMin: number,
    sizeMax: number,
    lifeMin: number,
    lifeMax: number,
    gravity: number,
    r: number,
    g: number,
    b: number,
  ) => void;
  triggerComicCallout: (
    text: string,
    tone: ComicTone,
    xPct: number,
    yPct: number,
    rotateDeg: number,
    duration: number,
    force?: boolean,
  ) => void;
  onTriggerLastLifeFreeze: () => void;
  onDefeatComplete: () => void;
  onVictoryReachedBase: () => void;
}

const MAX_TRAIL_MARKS = 85;
const REWIND_SAMPLE_DT = 0.05;
const MAX_REWIND_FRAMES = 140;

const _tmpVec = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpNormal = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();

export class SnowballController {
  public readonly worldGroup = new THREE.Group();
  private readonly slopeGroup = new THREE.Group();
  private readonly dynamicGroup = new THREE.Group();
  private readonly forestFlanksGroup = new THREE.Group();

  private readonly textures: ProceduralTexturePack;
  private readonly audio: RunnerAudio;
  private readonly callbacks: SnowballCallbacks;

  public sim: SnowballSimState = createInitialSnowballState(2026);
  public snowballRig: SnowballHeroRig;
  private trailPool: { root: THREE.Group; entries: SnowballTrailEntry[] };
  private trailMarks: SnowballTrailMark[] = [];
  private nextTrailId = 1;

  private mountedSections: MountedSection[] = [];
  private mountedHazards = new Map<number, MountedHazard>();
  private mountedPickups = new Map<number, MountedPickup>();
  private forestTrees: Array<{ mesh: THREE.Group; side: -1 | 1; xOff: number; zLocal: number }> = [];

  private rewindFrames: SnowballRewindFrame[] = [];
  private rewindRecordAccum = 0;
  private rewindPlaybackAccum = 0;
  private crashBurstFired = false;
  private cameraTrauma = 0;
  public upcomingHint: '' | 'left_wall' | 'right_wall' | 'ceiling' | 'cliff' = '';

  // Dedicated finale cutscene rig (melt puddle + steam + Matrix bullet-time rings!)
  public finaleRig: ReturnType<typeof createFinaleEffectsRig>;
  public cutsceneSnowball: SnowballHeroRig;

  // Smooth camera tracking state
  private readonly camLook = new THREE.Vector3(0, 2.2, -16);
  private readonly camPos = new THREE.Vector3(0, 5.8, 10.5);

  constructor(
    textures: ProceduralTexturePack,
    audio: RunnerAudio,
    callbacks: SnowballCallbacks,
  ) {
    this.textures = textures;
    this.audio = audio;
    this.callbacks = callbacks;

    this.worldGroup.visible = false;
    // Continuous downhill mountain slope tilt!
    this.slopeGroup.rotation.x = SNOWBALL_SLOPE_PITCH;
    this.worldGroup.add(this.slopeGroup);

    this.slopeGroup.add(this.dynamicGroup);
    this.slopeGroup.add(this.forestFlanksGroup);

    this.snowballRig = createSnowballHeroRig(textures);
    this.slopeGroup.add(this.snowballRig.root);

    this.trailPool = createSnowballTrailPool(MAX_TRAIL_MARKS);
    this.slopeGroup.add(this.trailPool.root);

    this.buildForestFlanks();

    // Dedicated cutscene rigs (visible only during catch_snowball / finale_fight cutscenes)
    this.finaleRig = createFinaleEffectsRig();
    this.finaleRig.root.visible = false;
    this.cutsceneSnowball = createSnowballHeroRig(textures);
    this.cutsceneSnowball.root.visible = false;
  }

  private buildForestFlanks(): void {
    // Recycling dense alpine pine forest framing both outer flanks of the mountain slope!
    const countPerSide = 22;
    const spacing = 11.5;
    for (let i = 0; i < countPerSide; i++) {
      for (const side of [-1, 1] as const) {
        const scale = 1.1 + ((i * 19 + (side > 0 ? 7 : 3)) % 7) * 0.14;
        const tree = createWinterTree(scale, i % 2 === 0);
        const xOff = side * (10.4 + ((i * 13) % 5) * 1.45);
        const zLocal = 14 - i * spacing;
        tree.position.set(xOff, 5.2, zLocal);
        tree.rotation.y = (i * 1.7 + side) % (Math.PI * 2);
        this.forestFlanksGroup.add(tree);
        this.forestTrees.push({ mesh: tree, side, xOff, zLocal });
      }
    }
  }

  public startNewDescent(seed: number, santa: SantaRig, fox: FoxRig): void {
    this.clearDynamicMeshes();
    this.sim = createInitialSnowballState(seed);
    this.trailMarks = [];
    this.nextTrailId = 1;
    this.rewindFrames = [];
    this.rewindRecordAccum = 0;
    this.rewindPlaybackAccum = 0;
    this.crashBurstFired = false;
    this.cameraTrauma = 0;
    this.upcomingHint = '';

    this.worldGroup.visible = true;
    this.snowballRig.root.visible = true;
    this.snowballRig.spinGroup.rotation.set(0, 0, 0);
    this.snowballRig.spinGroup.scale.setScalar(this.sim.radius);
    syncAttachedSkiersOnRig(this.snowballRig, []);

    // Hide standalone Santa & Fox inside the snowball (until a crash launches them out!)
    santa.root.visible = false;
    fox.root.visible = false;

    // Build all course section geometry groups upfront with neighbor-aware smooth concave transitions!
    for (let i = 0; i < this.sim.sections.length; i++) {
      const sec = this.sim.sections[i];
      const prevKind = i > 0 ? this.sim.sections[i - 1].kind : undefined;
      const nextKind = i < this.sim.sections.length - 1 ? this.sim.sections[i + 1].kind : undefined;
      const len = sec.endDist - sec.startDist;
      const group = createSnowballSectionGeometryGroup(
        sec.kind,
        len + 0.8,
        this.textures,
        sec.gapLanes,
        prevKind,
        nextKind,
      );
      this.dynamicGroup.add(group);
      this.mountedSections.push({
        id: sec.id,
        startDist: sec.startDist,
        endDist: sec.endDist,
        group,
      });
    }

    this.snapCameraToCurrentPose();
    this.syncWorldMeshes(0.016, 0);
    this.recordRewindFrame();
  }

  private snapCameraToCurrentPose(): void {
    const pose = computeSnowballCrossSectionPose(
      this.sim.slotPos,
      this.sim.ceilingBlend,
      this.sim.radius,
    );
    const onCeiling = this.sim.ceilingBlend;
    const targetX = pose.x * 0.48;
    const floorCamY = 5.95 + pose.y * 0.44;
    const ceilCamY = 2.85;
    const targetY = floorCamY * (1 - onCeiling) + ceilCamY * onCeiling;
    const targetZ = 10.6;
    const lookFloorY = 1.65 + pose.y * 0.22;
    const lookCeilY = 4.6;
    const lookY = lookFloorY * (1 - onCeiling) + lookCeilY * onCeiling;
    const pitchQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      SNOWBALL_SLOPE_PITCH,
    );
    this.camPos.set(targetX, targetY, targetZ).applyQuaternion(pitchQ);
    this.camLook.set(pose.x * 0.34, lookY, -26.0).applyQuaternion(pitchQ);
  }

  /**
   * Studio Tester helper: jumps Stage 2 snowball to a specific slope distance & optional slot
   * (with optional pre-attached sample targets) so wall transitions & animals can be verified immediately.
   */
  public jumpToDistanceForTester(
    targetDist: number,
    targetSlot: SnowballSlot = 0,
    demoAttachedCount = 0,
    camera?: THREE.PerspectiveCamera,
  ): void {
    this.sim.distance = Math.max(0, Math.min(this.sim.goalDistance - 30, targetDist));
    this.sim.targetSlot = targetSlot;
    this.sim.slotPos = targetSlot;
    this.sim.fallingOffCliff = false;
    this.sim.fallVelocityY = 0;
    this.sim.fallOffsetY = 0;
    this.sim.crashed = false;
    this.sim.crashTimer = 0;
    this.sim.lastTrailDist = this.sim.distance;

    const sec = this.sim.sections.find(
      (s) => this.sim.distance >= s.startDist && this.sim.distance < s.endDist,
    );
    const isCeil = sec?.kind === 'ceiling_arch';
    this.sim.ceilingBlend = isCeil ? 1 : 0;
    this.sim.surface = isCeil
      ? 'ceiling'
      : targetSlot >= 1.35
        ? 'right_wall'
        : targetSlot <= -1.35
          ? 'left_wall'
          : 'floor';

    if (demoAttachedCount > 0 && this.sim.attachedSkiers.length < demoAttachedCount) {
      const demoKinds: AttachedSkier['kind'][] = ['skier', 'bear', 'moose', 'snowboarder'];
      for (let i = this.sim.attachedSkiers.length; i < demoAttachedCount; i++) {
        const kind = demoKinds[i % demoKinds.length];
        this.sim.attachedSkiers.push({
          id: 9000 + i,
          kind,
          theta: ((i * 2.39996) % (Math.PI * 2)),
          phi: 0.48 + ((i * 0.61) % 1.9),
          spinRoll: ((i * 1.13) % (Math.PI * 2)) - Math.PI,
          colorIdx: i % 5,
        });
      }
      this.sim.stuckTotal = Math.max(this.sim.stuckTotal, this.sim.attachedSkiers.length);
      syncAttachedSkiersOnRig(this.snowballRig, this.sim.attachedSkiers);
    }

    this.snapCameraToCurrentPose();
    if (camera) {
      camera.up.set(0, 1, 0);
      camera.position.copy(this.camPos);
      camera.lookAt(this.camLook);
    }
    this.syncWorldMeshes(0.016, 0);
  }

  public hideWorld(): void {
    this.worldGroup.visible = false;
    this.finaleRig.root.visible = false;
    this.cutsceneSnowball.root.visible = false;
  }

  private clearDynamicMeshes(): void {
    for (const ms of this.mountedSections) {
      this.dynamicGroup.remove(ms.group);
    }
    this.mountedSections = [];

    for (const mh of this.mountedHazards.values()) {
      this.dynamicGroup.remove(mh.mesh);
    }
    this.mountedHazards.clear();

    for (const mp of this.mountedPickups.values()) {
      this.dynamicGroup.remove(mp.mesh);
    }
    this.mountedPickups.clear();

    for (const entry of this.trailPool.entries) {
      entry.active = false;
      entry.group.visible = false;
    }
  }

  public steer(delta: -1 | 1): void {
    if (steerSnowball(this.sim, delta)) {
      this.audio.playLaneShift();
    }
  }

  public recordRewindFrame(): void {
    const collectedPickupIds: number[] = [];
    for (let i = 0; i < this.sim.pickups.length; i++) {
      if (this.sim.pickups[i].collected) collectedPickupIds.push(this.sim.pickups[i].id);
    }
    const frame: SnowballRewindFrame = {
      distance: this.sim.distance,
      elapsed: this.sim.elapsed,
      speed: this.sim.speed,
      surface: this.sim.surface,
      targetSlot: this.sim.targetSlot,
      slotPos: this.sim.slotPos,
      ceilingBlend: this.sim.ceilingBlend,
      rollAngle: this.sim.rollAngle,
      radius: this.sim.radius,
      snowflakes: this.sim.snowflakes,
      score: this.sim.score,
      stuckTotal: this.sim.stuckTotal,
      lastTrailDist: this.sim.lastTrailDist,
      attachedSkiers: this.sim.attachedSkiers.map((s) => ({ ...s })),
      hazards: this.sim.hazards.map((h) => ({
        id: h.id,
        liveSlot: h.liveSlot,
        crossVel: h.crossVel,
        consumed: h.consumed,
      })),
      collectedPickupIds,
      trailMarks: this.trailMarks.map((m) => ({ ...m })),
    };
    this.rewindFrames.push(frame);
    if (this.rewindFrames.length > MAX_REWIND_FRAMES) {
      this.rewindFrames.shift();
    }
  }

  public hasRewindHistory(): boolean {
    return this.rewindFrames.length > 2;
  }

  /**
   * Rewinds Stage 2 Snowball state smoothly backward while the player holds the Rewind button!
   * Returns false once energy or history is exhausted.
   */
  public stepRewind(
    rawDt: number,
    totalTime: number,
    camera: THREE.PerspectiveCamera,
    baseFov: number,
    santa: SantaRig,
    fox: FoxRig,
  ): boolean {
    this.sim.rewindEnergy = Math.max(0, this.sim.rewindEnergy - REWIND_DRAIN_PER_SEC * rawDt);
    this.rewindPlaybackAccum += rawDt * 2.15;

    let popped = false;
    while (this.rewindPlaybackAccum >= REWIND_SAMPLE_DT && this.rewindFrames.length > 1) {
      this.rewindPlaybackAccum -= REWIND_SAMPLE_DT;
      const snap = this.rewindFrames.pop()!;
      this.applyRewindFrame(snap, santa, fox);
      popped = true;
    }

    this.syncWorldMeshes(rawDt, totalTime);
    this.updateCamera(rawDt, totalTime, camera, baseFov, true);

    return this.sim.rewindEnergy > 0.01 && (popped || this.rewindFrames.length > 1);
  }

  private applyRewindFrame(snap: SnowballRewindFrame, santa: SantaRig, fox: FoxRig): void {
    this.sim.distance = snap.distance;
    this.sim.elapsed = snap.elapsed;
    this.sim.speed = snap.speed;
    this.sim.surface = snap.surface;
    this.sim.targetSlot = snap.targetSlot;
    this.sim.slotPos = snap.slotPos;
    this.sim.ceilingBlend = snap.ceilingBlend;
    this.sim.rollAngle = snap.rollAngle;
    this.sim.radius = snap.radius;
    this.sim.snowflakes = snap.snowflakes;
    this.sim.score = snap.score;
    this.sim.stuckTotal = snap.stuckTotal;
    this.sim.lastTrailDist = snap.lastTrailDist;
    this.sim.attachedSkiers = snap.attachedSkiers.map((s) => ({ ...s }));
    this.sim.fallingOffCliff = false;
    this.sim.fallVelocityY = 0;
    this.sim.fallOffsetY = 0;
    this.sim.crashed = false;
    this.sim.crashTimer = 0;
    this.sim.crashReason = null;
    this.sim.santaLaunch = null;
    this.sim.foxLaunch = null;
    this.sim.hearts = 1;
    this.crashBurstFired = false;

    santa.root.visible = false;
    fox.root.visible = false;
    this.snowballRig.root.visible = true;

    const hMap = new Map(snap.hazards.map((h) => [h.id, h]));
    for (const h of this.sim.hazards) {
      const saved = hMap.get(h.id);
      if (saved) {
        h.liveSlot = saved.liveSlot;
        h.crossVel = saved.crossVel;
        h.consumed = saved.consumed;
      }
    }

    const colSet = new Set(snap.collectedPickupIds);
    for (const p of this.sim.pickups) {
      p.collected = colSet.has(p.id);
    }

    this.trailMarks = snap.trailMarks.map((m) => ({ ...m }));
    syncAttachedSkiersOnRig(this.snowballRig, this.sim.attachedSkiers);
  }

  public forceCrashDefeat(santa: SantaRig, fox: FoxRig): void {
    if (this.sim.crashed) return;
    this.sim.hearts = 0;
    this.sim.crashed = true;
    this.sim.crashReason = this.sim.fallingOffCliff ? 'cliff' : 'tree';
    const pose = computeSnowballCrossSectionPose(
      this.sim.slotPos,
      this.sim.ceilingBlend,
      this.sim.radius,
    );
    pose.y += this.sim.fallOffsetY;
    this.sim.santaLaunch = {
      x: pose.x - 0.5,
      y: pose.y + 0.5,
      z: -0.5,
      vx: -5.2,
      vy: 15.8,
      vz: -(this.sim.speed * 1.15 + 15),
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: -8.8,
      vry: 4.6,
      vrz: 6.5,
    };
    this.sim.foxLaunch = {
      x: pose.x + 0.5,
      y: pose.y + 0.7,
      z: -0.7,
      vx: 5.8,
      vy: 17.5,
      vz: -(this.sim.speed * 1.28 + 17),
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: -10.4,
      vry: -5.4,
      vrz: -7.8,
    };
    this.triggerCrashExplosionVisuals(pose, santa, fox);
  }

  private triggerCrashExplosionVisuals(
    pose: { x: number; y: number },
    santa: SantaRig,
    fox: FoxRig,
  ): void {
    if (this.crashBurstFired) return;
    this.crashBurstFired = true;
    this.snowballRig.root.visible = false;
    santa.root.visible = true;
    fox.root.visible = true;
    fox.giftSack.visible = false;
    this.cameraTrauma = 1.0;
    this.audio.playSnowballCrash();

    // Convert slope-local crash point to world space for particle burst
    _tmpVec.set(pose.x, pose.y, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), SNOWBALL_SLOPE_PITCH);
    this.callbacks.emitParticles(
      36,
      _tmpVec.x,
      _tmpVec.y,
      _tmpVec.z,
      1.6,
      1.4,
      1.6,
      5.5,
      15.0,
      0.55,
      1.35,
      0.7,
      1.35,
      16,
      0.95,
      0.98,
      1.0,
    );
    this.callbacks.triggerComicCallout('БАБАХ!!', 'red', 50, 24, -7, 1.5, true);
  }

  public updatePlaying(
    dt: number,
    totalTime: number,
    canOfferRewindFreeze: boolean,
    camera: THREE.PerspectiveCamera,
    baseFov: number,
    santa: SantaRig,
    fox: FoxRig,
  ): void {
    const res = stepSnowballSimulation(this.sim, dt, canOfferRewindFreeze);
    this.upcomingHint = res.upcomingHint;

    if (res.triggerLastLifeFreeze) {
      this.callbacks.onTriggerLastLifeFreeze();
      return;
    }

    if (res.stuckSkier) {
      this.audio.playSkierStick();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
      syncAttachedSkiersOnRig(this.snowballRig, this.sim.attachedSkiers);
      const label =
        res.stuckSkier.kind === 'bear'
          ? 'МЕДВЕДЬ В КОМЕ! +250'
          : res.stuckSkier.kind === 'moose'
            ? 'ЛОСЬ ПРИЛИП! +300'
            : res.stuckSkier.kind === 'skier'
              ? 'ПРИЛИП ЛЫЖНИК! +150'
              : 'ПРИЛИП СНОУБОРД! +150';
      const tone: ComicTone =
        res.stuckSkier.kind === 'bear' || res.stuckSkier.kind === 'moose' ? 'gold' : 'cyan';
      this.callbacks.triggerComicCallout(label, tone, 28, 22, -5, 1.15);
    }

    if (res.trailSampled && !this.sim.fallingOffCliff && !this.sim.crashed) {
      this.trailMarks.push({
        id: this.nextTrailId++,
        dist: this.sim.distance,
        surface: this.sim.surface,
        slotPos: this.sim.slotPos,
        width: this.sim.radius * 1.72,
      });
      if (this.trailMarks.length > MAX_TRAIL_MARKS) {
        this.trailMarks.shift();
      }
    }

    if (res.crashedNow) {
      const pose = computeSnowballCrossSectionPose(
        this.sim.slotPos,
        this.sim.ceilingBlend,
        this.sim.radius,
      );
      pose.y += this.sim.fallOffsetY;
      this.triggerCrashExplosionVisuals(pose, santa, fox);
    }

    if (this.sim.crashed) {
      // Animate Santa & Fox flying far, far away through the mountain sky!
      this.syncCrashFlyingCharacters(santa, fox, totalTime);
      this.syncWorldMeshes(dt, totalTime);
      this.updateCamera(dt, totalTime, camera, baseFov, false);
      if (this.sim.crashTimer >= 2.15) {
        this.sim.outcome = 'defeat';
        this.callbacks.onDefeatComplete();
      }
      return;
    }

    if (res.reachedMountainBase) {
      this.audio.playVictory();
      this.callbacks.onVictoryReachedBase();
      return;
    }

    // Record rewind snapshots at 20Hz while alive
    if (!this.sim.fallingOffCliff) {
      this.rewindRecordAccum += dt;
      if (this.rewindRecordAccum >= REWIND_SAMPLE_DT) {
        this.rewindRecordAccum -= REWIND_SAMPLE_DT;
        this.recordRewindFrame();
      }
    }

    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);
    this.syncWorldMeshes(dt, totalTime);
    this.updateCamera(dt, totalTime, camera, baseFov, false);
  }

  private syncCrashFlyingCharacters(santa: SantaRig, fox: FoxRig, totalTime: number): void {
    const pitchQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      SNOWBALL_SLOPE_PITCH,
    );
    if (this.sim.santaLaunch) {
      const s = this.sim.santaLaunch;
      _tmpVec.set(s.x, s.y, s.z).applyQuaternion(pitchQ);
      santa.root.position.copy(_tmpVec);
      santa.root.rotation.set(s.rx, s.ry, s.rz);
      const flail = Math.sin(totalTime * 22);
      santa.leftArm.rotation.set(2.3 + flail * 0.5, 0, -0.5);
      santa.rightArm.rotation.set(2.3 - flail * 0.5, 0, 0.5);
      santa.leftLeg.rotation.set(flail * 0.7, 0, 0);
      santa.rightLeg.rotation.set(-flail * 0.7, 0, 0);
    }
    if (this.sim.foxLaunch) {
      const f = this.sim.foxLaunch;
      _tmpVec.set(f.x, f.y, f.z).applyQuaternion(pitchQ);
      fox.root.position.copy(_tmpVec);
      fox.root.rotation.set(f.rx, f.ry, f.rz);
      const flail = Math.cos(totalTime * 25);
      fox.leftArm.rotation.set(2.4 - flail * 0.4, 0, -0.45);
      fox.rightArm.rotation.set(2.4 + flail * 0.4, 0, 0.45);
      fox.leftLeg.rotation.set(-flail * 0.7, 0, 0);
      fox.rightLeg.rotation.set(flail * 0.7, 0, 0);
      fox.tail.rotation.y = flail * 0.8;
    }
  }

  private applyRigPose(rig: SantaRig | FoxRig, pose: RigPoseSample): void {
    rig.body.position.set(0, pose.bodyPosY, 0);
    rig.body.rotation.set(pose.bodyRotX, pose.bodyRotY, pose.bodyRotZ);
    rig.head.rotation.set(pose.headRotX, pose.headRotY, pose.headRotZ);
    rig.leftArm.rotation.set(pose.leftArmX, pose.leftArmY, pose.leftArmZ);
    rig.rightArm.rotation.set(pose.rightArmX, pose.rightArmY, pose.rightArmZ);
    rig.leftLeg.rotation.set(pose.leftLegX, 0, 0);
    rig.rightLeg.rotation.set(pose.rightLegX, 0, 0);
  }

  private syncWorldMeshes(dt: number, totalTime: number): void {
    const dist = this.sim.distance;

    // 1. Position course section meshes relative to current distance (player always at slope z = 0)
    for (const ms of this.mountedSections) {
      const midDist = (ms.startDist + ms.endDist) * 0.5;
      const zRel = dist - midDist;
      const halfLen = (ms.endDist - ms.startDist) * 0.5;
      const inWindow = zRel - halfLen < 45 && zRel + halfLen > -250;
      ms.group.visible = inWindow;
      if (inWindow) {
        ms.group.position.set(0, 0, zRel);
      }
    }

    // 2. Scroll dense alpine forest trees framing the outer mountain flanks
    const treeSpan = 22 * 11.5;
    for (const ft of this.forestTrees) {
      ft.zLocal += this.sim.speed * dt;
      if (ft.zLocal > 24) {
        ft.zLocal -= treeSpan;
      }
      // Hide forest flank trees cleanly when inside a ceiling_arch or wall_only canyon!
      const worldD = dist - ft.zLocal;
      let hideForCanyon = false;
      for (let i = 0; i < this.sim.sections.length; i++) {
        const s = this.sim.sections[i];
        if (worldD >= s.startDist - 8 && worldD <= s.endDist + 8) {
          if (
            s.kind === 'ceiling_arch' ||
            s.kind === 'wall_only_left' ||
            s.kind === 'wall_only_right'
          ) {
            hideForCanyon = true;
          }
          break;
        }
      }
      ft.mesh.visible = !hideForCanyon;
      ft.mesh.position.set(ft.xOff, 5.1, ft.zLocal);
    }

    // 3. Position the Giant Snowball on the curved cross-section & apply smooth forward rolling spin!
    const pose = computeSnowballCrossSectionPose(
      this.sim.slotPos,
      this.sim.ceilingBlend,
      this.sim.radius,
    );
    this.snowballRig.root.position.set(pose.x, pose.y + this.sim.fallOffsetY, 0);
    this.snowballRig.spinGroup.scale.setScalar(this.sim.radius);
    // Smooth forward roll (-X when on floor, reversed +X when upside-down on ceiling!) + subtle steering bank
    const rollSign = this.sim.ceilingBlend > 0.5 ? 1 : -1;
    this.snowballRig.spinGroup.rotation.set(
      rollSign * this.sim.rollAngle,
      0,
      (this.sim.slotPos - this.sim.targetSlot) * 0.25,
    );
    this.snowballRig.shadow.visible =
      this.sim.surface === 'floor' && !this.sim.fallingOffCliff && !this.sim.crashed;
    this.snowballRig.shadow.position.y = -this.sim.radius + 0.04;

    // 4. Render pressed snow groove trail pool directly behind the snowball!
    for (let i = 0; i < this.trailPool.entries.length; i++) {
      const entry = this.trailPool.entries[i];
      const mark = this.trailMarks[this.trailMarks.length - 1 - i];
      if (!mark) {
        entry.group.visible = false;
        entry.active = false;
        continue;
      }
      const zRel = dist - mark.dist;
      if (zRel < -2 || zRel > 75) {
        entry.group.visible = false;
        entry.active = false;
        continue;
      }
      const cBlend = mark.surface === 'ceiling' ? 1 : 0;
      const mPose = computeSnowballCrossSectionPose(mark.slotPos, cBlend, 0.04);
      entry.group.visible = true;
      entry.active = true;
      entry.group.position.set(mPose.x, mPose.y, zRel);
      _tmpNormal.set(mPose.nx, mPose.ny, 0).normalize();
      entry.group.quaternion.setFromUnitVectors(_tmpUp, _tmpNormal);
      entry.group.scale.set(mark.width / 2.15, 1, 1);
    }

    // 5. Mount/update visible hazards (trees, rocky cliffs, ceiling icicles, skiers, snowboarders, bears & moose!)
    for (let i = 0; i < this.sim.hazards.length; i++) {
      const h = this.sim.hazards[i];
      const zRel = dist - h.dist;
      const visible = !h.consumed && zRel > -210 && zRel < 22;
      let mounted = this.mountedHazards.get(h.id);
      if (visible) {
        if (!mounted) {
          const mesh = createSnowballHazardMesh(h.kind, this.textures, h.id);
          this.dynamicGroup.add(mesh);
          mounted = { id: h.id, mesh };
          this.mountedHazards.set(h.id, mounted);
        }
        mounted.mesh.visible = true;
        if (h.surface === 'ceiling') {
          const cPose = computeSnowballCrossSectionPose(h.liveSlot, 1, 0);
          mounted.mesh.position.set(cPose.x, SNOWBALL_CEILING_HEIGHT + 0.15, zRel);
          mounted.mesh.quaternion.identity();
        } else {
          const fPose = computeSnowballCrossSectionPose(h.liveSlot, 0, 0);
          mounted.mesh.position.set(fPose.x, fPose.y, zRel);
          // Orient curved-wall obstacles & targets cleanly along the concave wall's inward normal!
          if (h.surface === 'left_wall' || h.surface === 'right_wall' || Math.abs(h.liveSlot) > 1.32) {
            _tmpNormal.set(fPose.nx, fPose.ny, 0).normalize();
            mounted.mesh.quaternion.setFromUnitVectors(_tmpUp, _tmpNormal);
            if (h.kind === 'skier' || h.kind === 'snowboarder' || h.kind === 'bear' || h.kind === 'moose') {
              mounted.mesh.rotateY(h.originSide < 0 ? Math.PI * 0.4 : -Math.PI * 0.4);
            }
          } else {
            mounted.mesh.quaternion.identity();
            if (h.kind === 'skier' || h.kind === 'snowboarder') {
              mounted.mesh.rotation.y = h.crossVel >= 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
              mounted.mesh.rotation.z = Math.sin(totalTime * 11 + h.id) * 0.12;
            } else if (h.kind === 'bear' || h.kind === 'moose') {
              const dirYaw = h.crossVel >= 0 ? Math.PI * 0.46 : -Math.PI * 0.46;
              mounted.mesh.rotation.y = dirYaw;
              mounted.mesh.rotation.z = Math.sin(totalTime * 7.5 + h.id) * 0.08;
            }
          }
        }
      } else if (mounted) {
        this.dynamicGroup.remove(mounted.mesh);
        this.mountedHazards.delete(h.id);
      }
    }
  }

  /**
   * Confirmed User Camera Behavior:
   * - Camera ALWAYS holds an upright, level horizon (never flips upside-down!).
   * - Snowball NEVER blocks forward view of trees, rocks, cliffs, or ceiling icicles!
   * - Speed-scaled camera shake & dynamic FOV widening as speed builds from 24 -> 52 m/s!
   */
  private updateCamera(
    dt: number,
    totalTime: number,
    camera: THREE.PerspectiveCamera,
    baseFov: number,
    isRewinding: boolean,
  ): void {
    const pose = computeSnowballCrossSectionPose(
      this.sim.slotPos,
      this.sim.ceilingBlend,
      this.sim.radius,
    );
    const speedRatio = Math.max(
      0,
      Math.min(1, (this.sim.speed - SNOWBALL_START_SPEED) / (SNOWBALL_MAX_SPEED - SNOWBALL_START_SPEED)),
    );

    const onCeiling = this.sim.ceilingBlend;
    const isPortrait = camera.aspect < 0.95;
    // On floor/walls: camera stays high above & behind snowball (snowball sits in lower third -> 100% clear view ahead!)
    // On narrow portrait mobile viewports, track lateral X more closely and step back slightly so wall climbing never clips off-screen!
    const targetX = pose.x * (isPortrait ? 0.8 : 0.48);
    const floorCamY = (isPortrait ? 6.45 : 5.95) + pose.y * 0.44;
    const ceilCamY = 2.85;
    const targetY = floorCamY * (1 - onCeiling) + ceilCamY * onCeiling;
    const targetZ = (isPortrait ? 12.6 : 10.6) + speedRatio * 1.4;

    const lookFloorY = 1.65 + pose.y * 0.22;
    const lookCeilY = 4.6;
    const lookY = lookFloorY * (1 - onCeiling) + lookCeilY * onCeiling;
    const lookZ = -26.0;

    // Convert slope-local camera targets to world space (respecting downhill pitch while keeping camera UP = (0,1,0)!)
    const pitchQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      SNOWBALL_SLOPE_PITCH,
    );
    _camGoalPos.set(targetX, targetY, targetZ).applyQuaternion(pitchQ);
    _camGoalLook.set(pose.x * (isPortrait ? 0.62 : 0.34), lookY, lookZ).applyQuaternion(pitchQ);

    const alpha = 1 - Math.exp(-8.5 * dt);
    this.camPos.lerp(_camGoalPos, alpha);
    this.camLook.lerp(_camGoalLook, alpha);

    // Progressive speed-scaled vibration shake + crash trauma shake (level horizon!)
    const speedShake = isRewinding ? 0.02 : (0.04 + speedRatio * 0.14);
    const traumaShake = this.cameraTrauma * this.cameraTrauma * 0.55;
    const shakeAmp = speedShake + traumaShake;
    const shakeX = Math.sin(totalTime * 46) * shakeAmp * 0.85;
    const shakeY = Math.cos(totalTime * 53) * shakeAmp * 0.75;

    camera.up.set(0, 1, 0);
    camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    camera.lookAt(this.camLook);
    // Keep horizon strictly upright (only tiny micro jitter on heavy crash trauma)
    camera.rotation.z = Math.sin(totalTime * 38) * traumaShake * 0.08;

    const targetFov = baseFov + speedRatio * 14 + (isRewinding ? -4 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.08) {
      camera.fov = dampValue(camera.fov, targetFov, 7, dt);
      camera.updateProjectionMatrix();
    }
  }

  public getSpeedKmh(): number {
    return Math.round(this.sim.speed * 2.4);
  }

  public getProgress(): number {
    return Math.max(0, Math.min(1, this.sim.distance / Math.max(1, this.sim.goalDistance)));
  }

  public isRewindReady(): boolean {
    return this.sim.rewindEnergy >= REWIND_MIN_ACTIVATION;
  }

  // ==================== CUTSCENE 2: CATCH FOX -> TUMBLE DOWN MOUNTAIN -> GIANT SNOWBALL ====================

  /**
   * 3-Act Post-Stage-1 Cutscene (~10.5s):
   * - Act 0 (0..3.4s): Santa dives & tackles Fox on the snowy ridge crest!
   * - Act 1 (3.4..7.2s): Locked in a comedic scuffle, both tumble head-over-heels down the mountain slope!
   * - Act 2 (7.2..10.5s): Snow packs rapidly around them into a GIANT SNOWBALL -> speeds downhill into Stage 2!
   */
  public stepCatchSnowballCutscene(
    t: number,
    totalTime: number,
    santa: SantaRig,
    fox: FoxRig,
    camera: THREE.PerspectiveCamera,
    playedCues: Set<number>,
  ): {
    done: boolean;
    caption: string;
    shotIndex: number;
    fadeOpacity: number;
  } {
    const TOTAL = 10.5;
    if (t >= TOTAL) {
      return { done: true, caption: '', shotIndex: 2, fadeOpacity: 0 };
    }

    let fade = 0;
    if (t > TOTAL - 0.45) fade = (t - (TOTAL - 0.45)) / 0.45;

    this.worldGroup.visible = true;
    this.snowballRig.root.visible = false;
    this.finaleRig.root.visible = false;
    santa.angryFaceGroup.visible = true;
    fox.giftSack.visible = t < 2.2;

    const pitchQ = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      SNOWBALL_SLOPE_PITCH,
    );

    if (t < 3.4) {
      // ACT 0: Santa dives and tackles Fox right on the upper snow ridge (well inside the seamless snowy chute!)
      const p = THREE.MathUtils.clamp(t / 3.4, 0, 1);
      this.cutsceneSnowball.root.visible = false;
      santa.root.visible = true;
      fox.root.visible = true;

      if (!playedCues.has(101)) {
        playedCues.add(101);
        this.audio.playVictory();
        this.callbacks.triggerComicCallout('ПОПАЛСЯ, ЛИС!!', 'gold', 50, 22, -4, 1.8, true);
      }
      if (t > 1.75 && !playedCues.has(102)) {
        playedCues.add(102);
        this.audio.playSkierStick();
        this.callbacks.triggerComicCallout('КУБАРЕМ!!', 'red', 62, 26, 6, 1.5, true);
      }

      const tackleP = THREE.MathUtils.smoothstep(p, 0.08, 0.55);
      const santaZ = THREE.MathUtils.lerp(-17.0, -22.2, tackleP);
      const foxZ = THREE.MathUtils.lerp(-22.8, -23.0, tackleP);
      const diveArc = Math.sin(tackleP * Math.PI) * 1.45;

      const catchPoses = computeCatchCutscenePoses(t);
      this.applyRigPose(santa, catchPoses.santa);
      this.applyRigPose(fox, catchPoses.fox);

      if (p < 0.55) {
        _tmpVec.set(-0.75, 0.15 + diveArc, santaZ).applyQuaternion(pitchQ);
        santa.root.position.copy(_tmpVec);
        santa.root.rotation.set(-tackleP * 1.05, 0, 0);

        _tmpVec.set(0.65, 0.12, foxZ).applyQuaternion(pitchQ);
        fox.root.position.copy(_tmpVec);
        fox.root.rotation.set(0, Math.PI, 0);
      } else {
        // Locked in a spinning cartoon tussle tumbling down the steep snowy chute!
        const spinP = (p - 0.55) / 0.45;
        const slideZ = -23.0 - spinP * 16;
        const angle = spinP * Math.PI * 5.5;
        _tmpVec.set(Math.cos(angle) * 0.55, 1.15 + Math.abs(Math.sin(angle)) * 0.5, slideZ).applyQuaternion(pitchQ);
        santa.root.position.copy(_tmpVec);
        santa.root.rotation.set(-angle, angle * 0.3, 0.4);

        _tmpVec.set(-Math.cos(angle) * 0.55, 1.15 + Math.abs(Math.cos(angle)) * 0.5, slideZ - 0.4).applyQuaternion(pitchQ);
        fox.root.position.copy(_tmpVec);
        fox.root.rotation.set(angle, -angle * 0.4, -0.4);
      }

      const focusZ = p < 0.55 ? THREE.MathUtils.lerp(-20.0, -22.6, tackleP) : -23.0 - ((p - 0.55) / 0.45) * 16;
      _camGoalPos.set(6.2 - p * 1.4, 4.3, focusZ + 9.2).applyQuaternion(pitchQ);
      _camGoalLook.set(0, 1.35, focusZ - 1.5).applyQuaternion(pitchQ);
      camera.up.set(0, 1, 0);
      camera.position.copy(_camGoalPos);
      camera.lookAt(_camGoalLook);
      return {
        done: false,
        caption: 'Дед Мороз хватает хитрого лиса — и оба срываются кубарем со снежного гребня!',
        shotIndex: 0,
        fadeOpacity: fade,
      };
    }

    if (t < 7.2) {
      // ACT 1: Tumbling faster and faster down the mountain, packing into a growing snowball!
      const p = THREE.MathUtils.clamp((t - 3.4) / 3.8, 0, 1);
      const slideZ = -39 - p * 42;
      const growScale = THREE.MathUtils.lerp(0.35, SNOWBALL_BASE_RADIUS * 1.05, p);

      this.cutsceneSnowball.root.visible = true;
      this.cutsceneSnowball.spinGroup.scale.setScalar(growScale);
      this.cutsceneSnowball.spinGroup.rotation.set(-p * Math.PI * 10, 0, Math.sin(p * 12) * 0.12);
      _tmpVec.set(Math.sin(p * 6) * 0.8, growScale, slideZ).applyQuaternion(pitchQ);
      this.cutsceneSnowball.root.position.copy(_tmpVec);

      // Keep Santa & Fox briefly visible flailing around the core until the snow engulfs them!
      const engulfed = p > 0.62;
      santa.root.visible = !engulfed;
      fox.root.visible = !engulfed;
      if (!engulfed) {
        const ang = p * Math.PI * 12;
        santa.root.position.set(
          _tmpVec.x + Math.cos(ang) * (growScale + 0.35),
          _tmpVec.y + Math.sin(ang) * (growScale + 0.35),
          _tmpVec.z,
        );
        santa.root.rotation.set(-ang, 0.4, ang * 0.5);
        fox.root.position.set(
          _tmpVec.x - Math.cos(ang) * (growScale + 0.35),
          _tmpVec.y - Math.sin(ang) * (growScale + 0.35),
          _tmpVec.z - 0.3,
        );
        fox.root.rotation.set(ang, -0.5, -ang * 0.5);
      }

      if (p > 0.45 && !playedCues.has(103)) {
        playedCues.add(103);
        this.callbacks.triggerComicCallout('СНЕЖНЫЙ КОМ!!', 'cyan', 50, 22, -5, 1.8, true);
      }

      if (Math.floor(totalTime * 20) % 2 === 0) {
        this.callbacks.emitParticles(
          4,
          _tmpVec.x,
          _tmpVec.y,
          _tmpVec.z,
          1.2,
          1.0,
          1.2,
          2.0,
          6.5,
          0.35,
          0.85,
          0.35,
          0.65,
          8,
          0.95,
          0.98,
          1.0,
        );
      }

      camera.up.set(0, 1, 0);
      camera.position.set(_tmpVec.x + 6.5 - p * 4.5, _tmpVec.y + 3.4, _tmpVec.z + 9.5);
      camera.lookAt(_tmpVec.x, _tmpVec.y + 0.4, _tmpVec.z - 5);
      return {
        done: false,
        caption: 'С каждым кувырком налипает всё больше снега — они превращаются в гигантский снежный ком!',
        shotIndex: 1,
        fadeOpacity: fade,
      };
    }

    // ACT 2: Full-size Giant Snowball accelerating into Stage 2 chase camera!
    const p = THREE.MathUtils.clamp((t - 7.2) / 3.3, 0, 1);
    const slideZ = -81 - p * 38;
    santa.root.visible = false;
    fox.root.visible = false;
    this.cutsceneSnowball.root.visible = true;
    this.cutsceneSnowball.spinGroup.scale.setScalar(SNOWBALL_BASE_RADIUS);
    this.cutsceneSnowball.spinGroup.rotation.set(-(p * Math.PI * 10 + 31), 0, 0);
    _tmpVec.set(0, SNOWBALL_BASE_RADIUS, slideZ).applyQuaternion(pitchQ);
    this.cutsceneSnowball.root.position.copy(_tmpVec);

    if (!playedCues.has(104)) {
      playedCues.add(104);
      this.callbacks.triggerComicCallout('ДЕРЖИСЬ! СПУСК!', 'gold', 50, 24, -3, 1.7, true);
    }

    camera.up.set(0, 1, 0);
    camera.position.set(
      THREE.MathUtils.lerp(2.2, 0, p),
      _tmpVec.y + THREE.MathUtils.lerp(3.2, 5.1, p),
      _tmpVec.z + THREE.MathUtils.lerp(8.5, 10.6, p),
    );
    camera.lookAt(_tmpVec.x, _tmpVec.y + 0.5, _tmpVec.z - 16);

    return {
      done: false,
      caption: '2 ТУР: Удержи ком на склоне — объезжай деревья, утёсы и обрывы!',
      shotIndex: 2,
      fadeOpacity: fade,
    };
  }

  // ==================== CUTSCENE 3: SNOWBALL MELTS + MATRIX & RETRO JAPANESE MARTIAL-ARTS FINALE! ====================

  /**
   * 3-Act Victory Finale Cutscene (~17.5s):
   * - Act 0 (0..4.0s): Giant snowball halts at mountain base, melts into glistening blue puddle + steam; Santa & Fox crawl out!
   * - Act 1 (4.0..9.8s): MATRIX BULLET-TIME! Fox launches a flying kick -> time freezes -> 360° orbit as Santa leans way back Matrix-style while green shockwave rings pulse!
   * - Act 2 (9.8..17.5s): RETRO JAPANESE COMEDY MARTIAL-ARTS DUEL! Dramatic snap-zooms, exaggerated crane/tiger stances, hilarious slap-chop exchanges, synchronized mid-air clash freeze -> Credits ("Продолжение следует...")!
   */
  public stepFinaleFightCutscene(
    t: number,
    totalTime: number,
    santa: SantaRig,
    fox: FoxRig,
    camera: THREE.PerspectiveCamera,
    playedCues: Set<number>,
  ): {
    done: boolean;
    caption: string;
    shotIndex: number;
    fadeOpacity: number;
    finaleStyleMode: 'none' | 'matrix' | 'retro_jp';
  } {
    const TOTAL = 17.5;
    if (t >= TOTAL) {
      return {
        done: true,
        caption: '',
        shotIndex: 2,
        fadeOpacity: 1,
        finaleStyleMode: 'none',
      };
    }

    let fade = 0;
    if (t > TOTAL - 0.7) fade = (t - (TOTAL - 0.7)) / 0.7;

    this.worldGroup.visible = false;
    this.finaleRig.root.visible = true;
    this.finaleRig.root.position.set(0, 0, -4);
    santa.angryFaceGroup.visible = t >= 3.2;
    fox.giftSack.visible = false;

    const arenaZ = -4.0;
    const finalePoses = computeFinaleCutscenePoses(t, totalTime);

    if (t < 4.0) {
      // ===== ACT 0 (0..4.0s): SNOWBALL MELTS AT MOUNTAIN BASE & HEROES CRAWL OUT! =====
      const p = THREE.MathUtils.clamp(t / 4.0, 0, 1);
      const meltP = THREE.MathUtils.smoothstep(p, 0.15, 0.78);
      const ballScale = Math.max(0.01, (1 - meltP) * 1.75);

      this.cutsceneSnowball.root.visible = meltP < 0.96;
      this.cutsceneSnowball.root.position.set(0, ballScale * 0.85, arenaZ);
      this.cutsceneSnowball.spinGroup.scale.set(ballScale * 1.15, ballScale * (1 - meltP * 0.45), ballScale * 1.15);

      // Puddle expands + rising steam clouds!
      this.finaleRig.meltPuddle.scale.setScalar(0.05 + meltP * 1.45);
      for (let i = 0; i < this.finaleRig.steamPuffs.length; i++) {
        const puff = this.finaleRig.steamPuffs[i];
        puff.visible = meltP > 0.1;
        const ang = (i / this.finaleRig.steamPuffs.length) * Math.PI * 2 + totalTime * 0.7;
        const cycle = (totalTime * 0.8 + i * 0.23) % 1;
        puff.position.set(Math.cos(ang) * 1.4, 0.35 + cycle * 2.6, Math.sin(ang) * 1.4);
        puff.scale.setScalar(0.5 + cycle * 1.1);
        (puff.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.42;
      }
      for (const ring of this.finaleRig.matrixRings) ring.visible = false;

      // Santa & Fox pop out of the melting snow and square off in forward combat guard!
      const emergeP = THREE.MathUtils.smoothstep(p, 0.48, 0.95);
      santa.root.visible = emergeP > 0.02;
      fox.root.visible = emergeP > 0.02;

      santa.root.position.set(THREE.MathUtils.lerp(-0.4, -2.35, emergeP), 0.04, arenaZ);
      santa.root.rotation.set(0, -Math.PI * 0.5, 0);
      this.applyRigPose(santa, finalePoses.santa);

      fox.root.position.set(THREE.MathUtils.lerp(0.4, 2.35, emergeP), 0.04, arenaZ);
      fox.root.rotation.set(0, Math.PI * 0.5, 0);
      this.applyRigPose(fox, finalePoses.fox);

      if (p > 0.55 && !playedCues.has(201)) {
        playedCues.add(201);
        this.callbacks.triggerComicCallout('КОМ РАСТАЯЛ!', 'cyan', 50, 22, -3, 1.5, true);
      }

      camera.up.set(0, 1, 0);
      camera.fov = 48;
      camera.updateProjectionMatrix();
      camera.position.set(0, 2.8 + (1 - emergeP) * 1.2, arenaZ + 8.6 - emergeP * 1.2);
      camera.lookAt(0, 1.35, arenaZ);

      return {
        done: false,
        caption: 'У подножия горы снежный ком тает… Дед Мороз и Лис выбираются и встают в боевую стойку!',
        shotIndex: 0,
        fadeOpacity: fade,
        finaleStyleMode: 'none',
      };
    }

    if (t < 9.8) {
      // ===== ACT 1 (4.0..9.8s): MATRIX BULLET-TIME 360° ORBIT DODGE! =====
      const p = THREE.MathUtils.clamp((t - 4.0) / 5.8, 0, 1);
      this.cutsceneSnowball.root.visible = false;
      for (const puff of this.finaleRig.steamPuffs) puff.visible = false;
      santa.root.visible = true;
      fox.root.visible = true;

      if (!playedCues.has(202)) {
        playedCues.add(202);
        this.audio.playMatrixBulletTime();
        this.callbacks.triggerComicCallout('BULLET-TIME!!', 'cyan', 50, 20, -4, 2.2, true);
      }

      // Super slow-motion progression during bullet-time!
      const slowAction = THREE.MathUtils.smoothstep(p, 0.05, 0.92);

      // Fox frozen mid-air in a dramatic flying horizontal kung-fu kick aimed directly at Santa!
      const foxX = THREE.MathUtils.lerp(2.2, 0.45, slowAction);
      const foxY = 1.65 + Math.sin(slowAction * Math.PI) * 0.55;
      fox.root.position.set(foxX, foxY, arenaZ);
      fox.root.rotation.set(0, Math.PI * 0.5, 0);
      this.applyRigPose(fox, finalePoses.fox);

      // Santa performs the iconic TRUE BACKWARD MATRIX LIMBO DODGE!
      santa.root.position.set(-1.35, 0.04, arenaZ);
      santa.root.rotation.set(0, -Math.PI * 0.5, 0);
      this.applyRigPose(santa, finalePoses.santa);

      // Concentric glowing green Matrix shockwave rings expanding from Fox's flying kick!
      for (let i = 0; i < this.finaleRig.matrixRings.length; i++) {
        const ring = this.finaleRig.matrixRings[i];
        ring.visible = true;
        const rCycle = (p * 1.6 + i * 0.25) % 1;
        ring.position.set(foxX - 0.6, foxY - 0.1, 0);
        ring.rotation.set(0, Math.PI * 0.5, 0);
        ring.scale.setScalar(0.35 + rCycle * 3.1);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - rCycle) * 0.7;
      }

      // Full 360-degree bullet-time camera orbit around the frozen duo!
      const orbitAngle = p * Math.PI * 2.05;
      const radius = 6.2;
      camera.up.set(0, 1, 0);
      camera.fov = 44;
      camera.updateProjectionMatrix();
      camera.position.set(
        -0.3 + Math.sin(orbitAngle) * radius,
        2.15 + Math.sin(p * Math.PI) * 0.85,
        arenaZ + Math.cos(orbitAngle) * radius,
      );
      camera.lookAt(-0.35, 1.4, arenaZ);

      return {
        done: false,
        caption: 'Лис бросается в летучий удар — время замирает! Дед уходит в стиле «Матрицы»!',
        shotIndex: 1,
        fadeOpacity: fade,
        finaleStyleMode: 'matrix',
      };
    }

    // ===== ACT 2 (9.8..17.5s): RETRO JAPANESE COMEDY MARTIAL-ARTS DUEL! =====
    const p = THREE.MathUtils.clamp((t - 9.8) / 7.7, 0, 1);
    for (const ring of this.finaleRig.matrixRings) ring.visible = false;

    // Beat timings for classic comedic retro Japanese kung-fu snap-zooms & rapid slap-chops!
    if (p > 0.04 && !playedCues.has(203)) {
      playedCues.add(203);
      this.audio.playKungFuSlap();
      this.callbacks.triggerComicCallout('КИЯ!! СТОЙКА ЖУРАВЛЯ!', 'gold', 30, 22, -8, 1.4, true);
    }
    if (p > 0.30 && !playedCues.has(204)) {
      playedCues.add(204);
      this.audio.playKungFuSlap();
      this.callbacks.triggerComicCallout('ШЛЁП! ВЖУХ! ХА!', 'red', 70, 24, 7, 1.4, true);
      this.callbacks.emitParticles(18, 0, 1.6, arenaZ, 1.2, 1.0, 1.0, 3, 9, 0.35, 0.8, 0.4, 0.8, 10, 1, 0.95, 0.6);
    }
    if (p > 0.56 && !playedCues.has(205)) {
      playedCues.add(205);
      this.audio.playKungFuSlap();
      this.callbacks.triggerComicCallout('УДАР СНЕЖНОГО ДРАКОНА!!', 'purple', 50, 20, -6, 1.5, true);
      this.callbacks.emitParticles(24, 0, 1.7, arenaZ, 1.4, 1.1, 1.2, 4, 11, 0.4, 0.9, 0.45, 0.85, 10, 0.7, 0.95, 1);
    }
    if (p > 0.82 && !playedCues.has(206)) {
      playedCues.add(206);
      this.audio.playKungFuSlap();
      this.audio.playVictory();
      this.callbacks.triggerComicCallout('ФИНАЛЬНЫЙ СТОП-КАДР!!', 'gold', 50, 22, 0, 1.6, true);
    }

    this.applyRigPose(santa, finalePoses.santa);
    this.applyRigPose(fox, finalePoses.fox);

    if (p < 0.28) {
      // Comedic dramatic crane/tiger stance snap-zoom!
      santa.root.position.set(-1.9, 0.04, arenaZ);
      santa.root.rotation.set(0, -Math.PI * 0.5, 0);

      fox.root.position.set(1.9, 0.04, arenaZ);
      fox.root.rotation.set(0, Math.PI * 0.5, 0);

      // Classic retro 1970s Japanese cinema snap-zoom pulse!
      const snapZoom = p < 0.14 ? THREE.MathUtils.lerp(56, 30, p / 0.14) : THREE.MathUtils.lerp(56, 32, (p - 0.14) / 0.14);
      const focusX = p < 0.14 ? -1.8 : 1.8;
      camera.fov = snapZoom;
      camera.updateProjectionMatrix();
      camera.position.set(focusX * 0.4, 2.0, arenaZ + 6.4);
      camera.lookAt(focusX, 1.55, arenaZ);
    } else if (p < 0.80) {
      // Hilarious lightning-speed karate chop / slap flurry & spinning hops!
      const flurry = Math.sin(totalTime * 36);
      const hop = Math.abs(Math.sin(totalTime * 14)) * 0.55;
      santa.root.position.set(-0.95 + Math.sin(totalTime * 11) * 0.35, 0.04 + hop, arenaZ);
      santa.root.rotation.set(0, -Math.PI * 0.5 + flurry * 0.18, 0);

      fox.root.position.set(0.95 - Math.sin(totalTime * 11) * 0.35, 0.04 + (0.55 - hop), arenaZ);
      fox.root.rotation.set(0, Math.PI * 0.5 - flurry * 0.18, 0);

      camera.fov = 44 + Math.sin(totalTime * 16) * 4.5;
      camera.updateProjectionMatrix();
      camera.position.set(Math.sin(totalTime * 5) * 1.6, 2.25, arenaZ + 6.9);
      camera.lookAt(0, 1.5, arenaZ);
    } else {
      // Dramatic synchronized mid-air clash FREEZE-FRAME before "Продолжение следует..."!
      const leapP = Math.min(1, (p - 0.80) / 0.10);
      const easeLeap = 1 - Math.pow(1 - leapP, 3);
      santa.root.position.set(THREE.MathUtils.lerp(-2.2, -0.82, easeLeap), 0.2 + easeLeap * 0.95, arenaZ);
      santa.root.rotation.set(0, -Math.PI * 0.5, 0);

      fox.root.position.set(THREE.MathUtils.lerp(2.2, 0.82, easeLeap), 0.2 + easeLeap * 0.95, arenaZ);
      fox.root.rotation.set(0, Math.PI * 0.5, 0);

      camera.fov = THREE.MathUtils.lerp(48, 42, easeLeap);
      camera.updateProjectionMatrix();
      camera.position.set(0, 2.35, arenaZ + 8.8);
      camera.lookAt(0, 2.15, arenaZ);
    }

    return {
      done: false,
      caption: 'Классическая кунг-фу схватка в духе старого японского кино! Приготовься к бою!',
      shotIndex: 2,
      fadeOpacity: fade,
      finaleStyleMode: 'retro_jp',
    };
  }

  // ==================== POST-FINALE INTERACTIVE QTE DUEL VISUALS ====================

  /**
   * Renders Santa vs Fox in the interactive QTE duel arena with dynamic per-beat camera cuts,
   * anatomically verified combat poses, and Matrix shockwave rings during Bullet-Time rounds!
   */
  public stepFightQteVisuals(
    qteState: FightQteState,
    dt: number,
    totalTime: number,
    santa: SantaRig,
    fox: FoxRig,
    camera: THREE.PerspectiveCamera,
  ): void {
    const arenaZ = -4.0;
    this.worldGroup.visible = false;
    this.cutsceneSnowball.root.visible = false;
    this.finaleRig.root.visible = true;
    this.finaleRig.root.position.set(0, 0, arenaZ);
    this.finaleRig.meltPuddle.scale.setScalar(1.42);
    for (const puff of this.finaleRig.steamPuffs) puff.visible = false;

    santa.root.visible = true;
    fox.root.visible = true;
    santa.angryFaceGroup.visible = true;
    fox.giftSack.visible = false;

    const scenePose = computeFightQtePoses(qteState, totalTime);
    santa.root.position.set(scenePose.santaX, scenePose.santaY, arenaZ);
    santa.root.rotation.set(0, scenePose.santaYaw, 0);
    this.applyRigPose(santa, scenePose.santaPose);

    fox.root.position.set(scenePose.foxX, scenePose.foxY, arenaZ);
    fox.root.rotation.set(0, scenePose.foxYaw, scenePose.foxRollZ);
    this.applyRigPose(fox, scenePose.foxPose);

    for (let i = 0; i < this.finaleRig.matrixRings.length; i++) {
      const ring = this.finaleRig.matrixRings[i];
      ring.visible = scenePose.matrixGlow;
      if (scenePose.matrixGlow) {
        const rCycle = (totalTime * 0.9 + i * 0.25) % 1;
        ring.position.set(0, 1.45, 0);
        ring.rotation.set(0, Math.PI * 0.5, 0);
        ring.scale.setScalar(0.4 + rCycle * 2.8);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - rCycle) * 0.62;
      }
    }

    const cam = computeFightQteCamera(qteState, totalTime, arenaZ);
    camera.up.set(0, 1, 0);
    if (Math.abs(camera.fov - cam.fov) > 0.1) {
      camera.fov = dampValue(camera.fov, cam.fov, 10, dt);
      camera.updateProjectionMatrix();
    }
    const shake = qteState.phase === 'resolve_hit' || qteState.phase === 'resolve_miss' ? 0.12 : 0;
    const sx = Math.sin(totalTime * 55) * shake;
    const sy = Math.cos(totalTime * 48) * shake;
    camera.position.set(cam.posX + sx, cam.posY + sy, cam.posZ);
    camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);
  }
}
