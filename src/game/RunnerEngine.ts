import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RunnerAudio } from './audio';
import {
  createFoxVillain,
  createHighGate,
  createLogPile,
  createPickupMesh,
  createRoadblockBarrier,
  createSantaHero,
  createWinterBackdrop,
  createWinterTrain,
  createWinterTree,
  type BarrierRig,
  type FoxRig,
  type SantaRig,
} from './models';
import {
  DOUBLE_JUMP_FLIP_DURATION,
  FOX_BROWN_TURBO_DURATION,
  LANE_WIDTH,
  MAX_HEART_PICKUPS_PER_STAGE,
  REWIND_DRAIN_PER_SEC,
  REWIND_MIN_ACTIVATION,
  WALL_RUN_HEIGHT,
  WALL_RUN_MIN_JUMP_Y,
  advanceRunDistance,
  applyCoinPickup,
  applyHeartPickup,
  applyIceGlide,
  applyObstacleHit,
  applyRampLaunch,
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
  exitWallRun,
  generateSegmentPattern,
  getObstacleVerticalBounds,
  getStageConfig,
  laneToX,
  shouldOfferLastLifeRewind,
  stepKnockedObstacle,
  stepPlayerPhysics,
  trackHeightAtWorldDist,
  trackSlopeAtWorldDist,
  tryStartWallRun,
  updateDynamicObstacleMotion,
} from './rules';
import {
  createBrickBuilding,
  createCandyCane,
  createCrackedIcePatch,
  createCrateGifts,
  createCutsceneVillageSet,
  createGiantSnowdriftWall,
  createLamppost,
  createRailwaySpur,
  createRoadCrossing,
  createRoadsideFence,
  createSnowman,
  createStoneTunnel,
  createWallOnlyChasm,
  createWaterfallCliff,
  createWinterBillboard,
  createWinterCabin,
  createWinterCar,
  createWinterSkier,
  createWinterSnowboarder,
  createWoodenRamp,
  type CutsceneVillageRig,
  type RoadCrossingRig,
} from './sceneProps';
import {
  isStage2Unlocked,
  loadStageBestScore,
  saveStageBestScore,
  unlockStage2,
} from './campaignStorage';
import {
  createInitialFightQteState,
  stepFightQte,
  submitFightQteKey,
  toFightQteHudSnapshot,
  type FightQteState,
} from './fightQteRules';
import { SnowballController } from './SnowballController';
import {
  addComicInkOutlinesToCharacter,
  applyComicStyleToHierarchy,
  applyTrackHillAndSparkleShader,
  createCinematicWinterGradeShader,
  createCrackedIceShaderMaterial,
  createRampChevronShaderMaterial,
  createSharedShaderUniforms,
  createSpeedLinesShaderMaterial,
  createWaterfallShaderMaterial,
  type SharedShaderUniforms,
} from './shaders';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import type {
  CoinItem,
  ComicCallout,
  ComicTone,
  CrossingKind,
  CrossingZone,
  CutsceneKind,
  GamePhase,
  HudSnapshot,
  KnockedObstacleState,
  LaneIndex,
  LoadProgress,
  ObstacleBox,
  ObstacleMotionMode,
  PlayerSimState,
  RunSimState,
  SnowballSlot,
  TrackGapZone,
  WallRunZone,
  WallSurfaceKind,
} from './types';

interface ActiveObstacle {
  box: ObstacleBox;
  mesh: THREE.Group;
  barrierRig?: BarrierRig;
  knocked?: KnockedObstacleState;
}

interface ActiveWall {
  zone: WallRunZone;
  mesh: THREE.Group;
}

interface ActiveTunnel {
  id: number;
  z: number;
  mesh: THREE.Group;
}

interface ActiveSpur {
  id: number;
  side: -1 | 1;
  z: number;
  mesh: THREE.Group;
}

interface ActiveCrossing {
  zone: CrossingZone;
  rig: RoadCrossingRig;
}

interface ActiveGap {
  zone: TrackGapZone;
  mesh: THREE.Group;
  announced?: boolean;
}

interface ActiveCoin {
  item: CoinItem;
  mesh: THREE.Group;
  shadow: THREE.Mesh;
}

interface BrownSplat {
  mesh: THREE.Mesh;
  x: number;
  z: number;
}

interface ScenicRecycleProp {
  mesh: THREE.Object3D;
  baseYOffset: number;
  side: -1 | 1;
  kind: 'roadside' | 'tree' | 'forest_tree' | 'cabin' | 'waterfall' | 'mound';
  halfZ: number;
}

interface TimeSnapshot {
  player: PlayerSimState;
  run: RunSimState;
  foxCurrentX: number;
  stridePhase: number;
  foxStridePhase: number;
  distanceUntilNextSegment: number;
  obstacles: Array<{
    id: number;
    z: number;
    currentX: number;
    yaw: number;
    hit: boolean;
    spurAnchorZ: number | undefined;
  }>;
  walls: Array<{ id: number; z: number }>;
  tunnels: Array<{ id: number; z: number }>;
  spurs: Array<{ id: number; z: number }>;
  crossings: Array<{ id: number; z: number }>;
  gaps: Array<{ id: number; z: number; triggered: boolean }>;
  coins: Array<{ id: number; z: number; collected: boolean }>;
  scenicZs: number[];
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

const BEST_SCORE_KEY = 'santa_fox_runner_best_v1';
const TRACK_LENGTH = 260;
const SEGMENT_SPACING = 54;
const PARTICLE_POOL_SIZE = 180;
const TREE_ROWS = 16;
const TREE_ROW_SPACING = 13.5;
const REWIND_SAMPLE_INTERVAL = 0.05;
const REWIND_MAX_SAMPLES = 96;
const PRUNE_BEHIND_Z = 105;

// Pre-allocated math helpers outside render loop (zero GC)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 2.2, -16);
const _headWorldPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectMobileDevice(): boolean {
  try {
    const coarse =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const mobileUa =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent,
      );
    return coarse || mobileUa;
  } catch {
    return false;
  }
}

interface CharacterPoseTarget {
  rootYaw?: number;
  bodyY?: number;
  bodyRotX?: number;
  bodyRotY?: number;
  bodyRotZ?: number;
  bodyScaleX?: number;
  bodyScaleY?: number;
  bodyScaleZ?: number;
  headRotX?: number;
  headRotY?: number;
  headRotZ?: number;
  leftArmX?: number;
  leftArmY?: number;
  leftArmZ?: number;
  rightArmX?: number;
  rightArmY?: number;
  rightArmZ?: number;
  leftLegX?: number;
  rightLegX?: number;
  tailX?: number;
  tailY?: number;
}

export class RunnerEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onLoadProgress?: (progress: LoadProgress) => void;
  private isSoftwareGl: boolean;
  private readonly isMobileDevice: boolean;
  private useComposer = false;
  private initialized = false;
  private contextLost = false;
  private pausedByVisibility = false;

  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTexturePack;
  private audio = new RunnerAudio();

  // Shared GLSL shader uniforms & reusable custom ShaderMaterials
  private shaderUniforms!: SharedShaderUniforms;
  private iceShaderMat!: THREE.ShaderMaterial;
  private waterfallShaderMat!: THREE.ShaderMaterial;
  private rampChevronMat!: THREE.ShaderMaterial;
  private speedLinesMat!: THREE.ShaderMaterial;

  private santa!: SantaRig;
  private fox!: FoxRig;
  private auroraMat!: THREE.ShaderMaterial;
  private skyDomeMat?: THREE.MeshBasicMaterial;
  private mountainMaterials: Array<{ mat: THREE.MeshBasicMaterial; dayHex: number; nightHex: number }> = [];
  private outerSnowMat?: THREE.MeshStandardMaterial;
  private leftOuterSnowBank?: THREE.Mesh;
  private snowTrackMat!: THREE.MeshStandardMaterial;
  private scenicProps: ScenicRecycleProp[] = [];

  private obstacles: ActiveObstacle[] = [];
  private walls: ActiveWall[] = [];
  private tunnels: ActiveTunnel[] = [];
  private spurs: ActiveSpur[] = [];
  private crossings: ActiveCrossing[] = [];
  private gaps: ActiveGap[] = [];
  private coins: ActiveCoin[] = [];
  private brownSplats: BrownSplat[] = [];
  private brownSplatTimer = 0;
  private brownSplatGeo!: THREE.DodecahedronGeometry;
  private brownSplatMat!: THREE.MeshStandardMaterial;
  private brownSplatDarkMat!: THREE.MeshStandardMaterial;
  private obstacleBoxesScratch: ObstacleBox[] = [];
  private wallZonesScratch: WallRunZone[] = [];
  private gapZonesScratch: TrackGapZone[] = [];
  private nextEntityId = 1;
  private nextSegmentIndex = 0;
  private heartsSpawnedThisRun = 0;
  private distanceUntilNextSegment = 0;
  private runRng: () => number = Math.random;

  // Scene Lights (dynamically modulated for Night Stages 3/4 and Act 3 B&W NVG mode!)
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private santaHeadlamp!: THREE.PointLight;

  // Pooled particles (InstancedMesh) + Ambient snowfall (Points)
  private particlePool: ParticleSlot[] = [];
  private particleCursor = 0;
  private particleMesh!: THREE.InstancedMesh;
  private snowfallPoints!: THREE.Points;
  private snowfallPositions!: Float32Array;

  // World & Stage 2 Snowball Controller
  private cityTrackGroup: THREE.Group | null = null;
  private snowballCtrl!: SnowballController;
  private stage2Unlocked = false;
  private cutsceneKind: CutsceneKind = 'opening';
  private finaleStyleMode: 'none' | 'matrix' | 'retro_jp' = 'none';
  private fightQteState: FightQteState | null = null;

  // Game & simulation state
  private phase: GamePhase = 'title';
  private player: PlayerSimState = createInitialPlayerState();
  private run: RunSimState = createInitialRunState(1);
  private bestScore = 0;
  private lastHitTimestamp = 0;
  private defeatDelayTimer = 0;

  // Last-Life Freeze-Frame Rescue state
  private lastLifeFreezeActive = false;
  private lastLifeFreezeTimer = 0;
  private emergencyRewindUsed = false;

  // Slow-motion wall-run, Motion Blur, Night-Vision & Time Rewind superpower state
  private timeScale = 1.0;
  private slowMoVisualBlend = 0;
  private motionBlurBlend = 0;
  private alarmTintBlend = 0;
  private nvgVisualBlend = 0;
  private rewindRequested = false;
  private pointerRewindHeld = false;
  private keyRewindHeld = false;
  private isRewinding = false;
  private rewindSnapshotsPopped = 0;
  private rewindVisualBlend = 0;
  private rewindHistory: TimeSnapshot[] = [];
  private rewindRecordAccum = 0;
  private rewindPlaybackAccum = 0;
  private lastCssFilter = '';

  // Pre-Turbo Fox First-Person Panic Mini-Cutscene state
  private foxPanicCutsceneTimer = 0;
  private foxPanicCaption = '';
  private foxPanicMidCueFired = false;

  // Cinematic cutscenes state
  private cutsceneElapsed = 0;
  private cutsceneShotIndex = 0;
  private cutsceneTotalShots = 7;
  private cutsceneCaption = '';
  private cutsceneFadeOpacity = 0;
  private cutsceneSpyHudActive = false;
  private cutsceneSpyLocked = false;
  private cutsceneAlarmActive = false;
  private cutsceneSnorriActive = false;
  private cutsceneStageTarget = 1;
  private cutsceneGiftPile: THREE.Group | null = null;
  private cutsceneVillage: CutsceneVillageRig | null = null;
  private cutscenePlayedCues = new Set<number>();

  // Comic-Book Action & Emotion Callout state + Wall-Only Canyon Hint
  private comicCallout: ComicCallout | null = null;
  private comicCalloutTimer = 0;
  private nextComicId = 1;
  private requiredWallHint: -1 | 0 | 1 = 0;
  private angryFaceTimer = 0;

  // Animation & kinetic camera juice state
  private totalTime = 0;
  private stridePhase = 0;
  private foxStridePhase = 0;
  private lastFootstepSign = 1;
  private snowPuffTimer = 0;
  private foxPuffTimer = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private cameraRoll = 0;
  private cameraWhipTimer = 0;
  private lastWallRunSide: -1 | 0 | 1 = 0;
  private squashX = 1;
  private squashY = 1;
  private laneTilt = 0;
  private foxCurrentX = 0;
  private foxLaneTimer = 1.4;
  private pointerParallaxX = 0;
  private pointerParallaxY = 0;

  // Input tracking (held + edge-triggered)
  private keysHeld = new Set<string>();
  private queuedJump = false;
  private queuedSlide = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  // Loop & lifecycle
  private disposed = false;
  private frameId = 0;
  private readyTimerId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver | null = null;
  private eventsBound = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart = false,
    onLoadProgress?: (progress: LoadProgress) => void,
    initialStage = 1,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onLoadProgress = onLoadProgress;
    this.isSoftwareGl = detectSoftwareGl();
    this.isMobileDevice = detectMobileDevice();

    this.stage2Unlocked = isStage2Unlocked();
    this.bestScore = loadStageBestScore(initialStage >= 2 ? 2 : 1);

    void this.initialize(autostart, initialStage);
  }

  private reportLoad(percent: number, label: string, ready = false): void {
    if (this.disposed) return;
    this.onLoadProgress?.({ percent, label, ready });
  }

  private yieldFrame(): Promise<void> {
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  }

  private async initialize(autostart: boolean, initialStage: number): Promise<void> {
    this.reportLoad(14, 'Настройка 3D-графики и освещения...');
    await this.yieldFrame();
    if (this.disposed) return;

    // 1. Renderer setup with software-WebGL + mobile GPU performance optimization
    this.useComposer = !this.isSoftwareGl && !this.isMobileDevice;
    const enableHeavyEffects = this.useComposer;
    this.renderer = new THREE.WebGLRenderer({
      antialias: enableHeavyEffects,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, this.isMobileDevice ? 1.35 : 2),
    );
    this.renderer.shadowMap.enabled = enableHeavyEffects;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'runner-canvas');
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Studio Environment Reflection
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x13338e);
    this.scene.fog = new THREE.Fog(0x557ae0, 56, 168);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.44;
    pmrem.dispose();

    // 3. Camera & Post-Processing Pipeline (desktop GPU uses Bloom + Filmic Grade + Green NVG; mobile renders direct 1-pass for 60 FPS!)
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.computeResponsiveFov(w, h), w / h, 0.1, 340);
    this.renderer.setSize(w, h, false);

    if (this.useComposer) {
      const hdrTarget = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, hdrTarget);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      // Ultra-crisp subtle bloom: only the brightest pinpoint light fixtures (> 1.35) get a delicate halo
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.085, 0.16, 1.35);
      this.composer.addPass(this.bloomPass);

      this.gradePass = new ShaderPass(createCinematicWinterGradeShader());
      this.composer.addPass(this.gradePass);

      this.composer.addPass(new OutputPass());
    }

    // Balanced Warm/Cool Arctic Studio Lighting Rig (modulated for Night Stages 3/4 & Act 3 Green NVG)
    this.hemiLight = new THREE.HemisphereLight(0x7ca6ff, 0x26397d, 0.74);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe9c7, 1.38);
    this.keyLight.position.set(14, 28, 18);
    this.keyLight.castShadow = enableHeavyEffects;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x36ebff, 0.62);
    this.rimLight.position.set(-16, 14, -26);
    this.scene.add(this.rimLight);

    // Santa's forward night-chase lantern/headlamp (illuminates road ahead during Night Stages 3 & 4!)
    this.santaHeadlamp = new THREE.PointLight(0xfff1c9, 0, 44, 1.2);
    this.santaHeadlamp.position.set(0, 2.5, -5.0);
    this.scene.add(this.santaHeadlamp);

    this.reportLoad(42, 'Рисуем зимние текстуры и снег...');
    await this.yieldFrame();
    if (this.disposed) return;

    // 4. Procedural Textures & Shared Custom GLSL Shaders
    this.textures = createProceduralTextures(this.renderer);
    this.shaderUniforms = createSharedShaderUniforms();
    this.iceShaderMat = createCrackedIceShaderMaterial(this.shaderUniforms);
    this.waterfallShaderMat = createWaterfallShaderMaterial(this.shaderUniforms);
    this.rampChevronMat = createRampChevronShaderMaterial(this.shaderUniforms);
    this.speedLinesMat = createSpeedLinesShaderMaterial(this.shaderUniforms);

    const speedLinesQuad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.35),
      this.speedLinesMat,
    );
    speedLinesQuad.position.set(0, 0, -0.52);
    speedLinesQuad.renderOrder = 999;
    speedLinesQuad.frustumCulled = false;
    this.camera.add(speedLinesQuad);
    this.scene.add(this.camera);

    this.reportLoad(72, 'Строим трассу, дома и героев...');
    await this.yieldFrame();
    if (this.disposed) return;

    // 5. Backdrop (Starry Cobalt Sky Dome, Shimmering Aurora, Moon w/ Santa Sleigh, Mountains)
    const backdrop = createWinterBackdrop(this.textures);
    this.auroraMat = backdrop.auroraMaterial;
    this.skyDomeMat = backdrop.skyDomeMaterial;
    this.mountainMaterials = backdrop.mountainMaterials;
    this.scene.add(backdrop.group);

    // 6. Rolling Non-Flat 3-Lane Snowy Track (GPU Hill & Sparkle Shader!) + Winter Village Flanks
    this.snowTrackMat = this.buildTrackEnvironment();

    // 7. Hero Santa "ОХРАНА" & Clever Fox Villain (Comic-Book Cel-Shading + Crisp Dark Ink Outlines!)
    this.santa = createSantaHero(this.textures);
    applyComicStyleToHierarchy(this.santa.root, 0.78);
    addComicInkOutlinesToCharacter(this.santa.root, 1.052);
    this.scene.add(this.santa.root);

    this.fox = createFoxVillain(this.textures);
    applyComicStyleToHierarchy(this.fox.root, 0.78);
    addComicInkOutlinesToCharacter(this.fox.root, 1.052);
    this.scene.add(this.fox.root);

    // Apply graphic-novel cel-shading + halftone + ink contour rim across the static city/backdrop world
    applyComicStyleToHierarchy(this.scene, 0.7);

    // 7b. Stage 2 Giant Snowball Downhill World & Finale Cutscene Rigs
    this.snowballCtrl = new SnowballController(this.textures, this.audio, {
      emitParticles: (...args) => this.emitParticles(...args),
      triggerComicCallout: (...args) => this.triggerComicCallout(...args),
      onTriggerLastLifeFreeze: () => {
        this.lastLifeFreezeActive = true;
        this.lastLifeFreezeTimer = 7.0;
        this.audio.playFreezeImpact();
        this.emitHud(true);
      },
      onDefeatComplete: () => {
        this.run.outcome = 'defeat';
        this.audio.playDefeat();
        this.setPhase('gameover');
      },
      onVictoryReachedBase: () => {
        this.run.outcome = 'victory';
        this.run.score = this.snowballCtrl.sim.score;
        this.bestScore = saveStageBestScore(2, this.run.score);
        this.playFinaleFightCutscene();
      },
    });
    this.scene.add(this.snowballCtrl.worldGroup);
    this.scene.add(this.snowballCtrl.finaleRig.root);
    this.scene.add(this.snowballCtrl.cutsceneSnowball.root);

    // 8. Zero-GC Pooled Particle System & Falling Snow
    const pGeo = new THREE.SphereGeometry(0.18, 7, 6);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.05,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particlePool.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0,
        gravity: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    const snowCount = this.isMobileDevice ? 90 : 170;
    this.snowfallPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowfallPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.snowfallPositions[i * 3 + 1] = Math.random() * 22 + 0.5;
      this.snowfallPositions[i * 3 + 2] = -Math.random() * 75 - 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.snowfallPositions, 3),
    );
    const snowMat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.textures.snowParticle,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.snowfallPoints = new THREE.Points(snowGeo, snowMat);
    this.scene.add(this.snowfallPoints);

    // Persistent Brown Turbo splat trail geometry & materials (never disappear on the snowy path!)
    this.brownSplatGeo = new THREE.DodecahedronGeometry(0.46, 0);
    this.brownSplatMat = new THREE.MeshStandardMaterial({
      color: 0x6b3b17,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.brownSplatDarkMat = new THREE.MeshStandardMaterial({
      color: 0x4d280d,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.reportLoad(92, 'Компиляция шейдеров и зимней сцены...');
    await this.yieldFrame();
    if (this.disposed) return;

    // 9. Pre-populate rich winter chase vista matching reference photo!
    this.setupTitleVista();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 10. Bind Listeners & ResizeObserver
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.initialized = true;

    const searchParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const cutsceneParam = searchParams?.get('cutscene') ?? null;
    const cutsceneOffsetSec = Math.max(0, Number(searchParams?.get('t') ?? '0') || 0);

    if (cutsceneParam === 'opening') {
      this.playOpeningCutscene(1);
      if (cutsceneOffsetSec > 0) {
        this.cutsceneElapsed = cutsceneOffsetSec;
        this.updateCutsceneScene(0.016);
      }
    } else if (cutsceneParam === 'catch') {
      this.playCatchSnowballCutscene(cutsceneOffsetSec);
    } else if (cutsceneParam === 'finale') {
      this.playFinaleFightCutscene(cutsceneOffsetSec);
    } else if (cutsceneParam === 'fight_qte') {
      this.startFinaleQteFight();
    } else if (autostart) {
      this.startRun(initialStage);
      const distParam = Number(searchParams?.get('dist') ?? '0') || 0;
      if (initialStage === 2 && distParam > 0) {
        this.snowballCtrl.jumpToDistanceForTester(distParam, 0, 4, this.camera);
      }
    } else {
      this.setPhase('title');
      this.camera.position.set(3.4, 3.1, 5.9);
      _camCurrentLook.set(-0.2, 1.75, -3.5);
      this.camera.lookAt(_camCurrentLook);
    }

    // Immediate first frame render so canvas is richly painted behind the fading loading screen!
    this.renderFrame();

    // 11. Start Render Loop
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();

    // Show crisp 100% completion moment before fading loading overlay smoothly out
    this.reportLoad(100, 'Готово к погоне!', false);
    this.readyTimerId = window.setTimeout(() => {
      if (!this.disposed) {
        this.reportLoad(100, 'Готово к погоне!', true);
      }
    }, autostart ? 120 : 320);
  }

  private renderFrame(): void {
    if (this.composer && this.useComposer) {
      if (this.gradePass) {
        this.gradePass.uniforms.uTime.value = this.totalTime;
        this.gradePass.uniforms.uRewindBlend.value = this.rewindVisualBlend;
        this.gradePass.uniforms.uSlowMoBlend.value = this.slowMoVisualBlend;
        this.gradePass.uniforms.uMotionBlur.value = this.motionBlurBlend;
        this.gradePass.uniforms.uAlarmTint.value = this.alarmTintBlend;
        this.gradePass.uniforms.uNvgBlend.value = this.nvgVisualBlend;
      }
      this.composer.render();
    } else {
      // Mobile / Software WebGL fast 1-pass render: authentic phosphor-green NVG, Sepia Rewind, Last-Life Freeze & warm grade
      const nextFilter =
        this.nvgVisualBlend > 0.05
          ? 'grayscale(1) sepia(1) hue-rotate(68deg) saturate(3.6) contrast(1.22) brightness(0.92)'
          : this.rewindVisualBlend > 0.04
            ? `sepia(${(0.85 * this.rewindVisualBlend).toFixed(2)}) saturate(${(1 - 0.56 * this.rewindVisualBlend).toFixed(2)}) contrast(0.95) brightness(0.96)`
            : this.lastLifeFreezeActive
              ? 'saturate(0.42) contrast(1.12) brightness(0.86)'
              : 'sepia(0.08) saturate(1.06) contrast(1.02)';
      if (nextFilter !== this.lastCssFilter) {
        this.lastCssFilter = nextFilter;
        this.renderer.domElement.style.filter = nextFilter;
      }
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    if (!this.disposed && this.initialized) {
      this.lastTimestamp = performance.now();
      this.renderFrame();
      this.scheduleNextFrame();
    }
  };

  private hillSign(): number {
    if (
      this.phase === 'fight_qte' ||
      (this.phase === 'cutscene' &&
        (this.cutsceneKind === 'opening' || this.cutsceneKind === 'finale_fight'))
    ) {
      return 0;
    }
    return this.run.isReversed ? -1 : 1;
  }

  private groundYAtZ(z: number): number {
    return trackHeightAtWorldDist(this.run.distance - z, this.hillSign());
  }

  private pitchAtZ(z: number): number {
    const slope = trackSlopeAtWorldDist(this.run.distance - z, this.hillSign());
    return THREE.MathUtils.clamp(Math.atan(slope), -0.32, 0.32);
  }

  private syncGapShaderUniforms(): void {
    if (!this.shaderUniforms) return;
    this.shaderUniforms.uHillSign.value = this.hillSign();
    this.shaderUniforms.uGap0.value.set(9999, -9999);
    this.shaderUniforms.uGap1.value.set(9999, -9999);
    let slot = 0;
    for (let i = 0; i < this.gaps.length && slot < 2; i++) {
      const g = this.gaps[i];
      if (!g.mesh.visible) continue;
      const minZ = g.zone.z - g.zone.halfLength + 0.32;
      const maxZ = g.zone.z + g.zone.halfLength - 0.32;
      if (maxZ < -165 || minZ > 36) continue;
      if (slot === 0) {
        this.shaderUniforms.uGap0.value.set(minZ, maxZ);
      } else {
        this.shaderUniforms.uGap1.value.set(minZ, maxZ);
      }
      slot += 1;
    }
  }

  private computeResponsiveFov(w: number, h: number): number {
    const aspect = w / Math.max(1, h);
    if (aspect < 0.65) return 74;
    if (aspect < 0.82) return 66;
    if (aspect < 1.05) return 58;
    return 48;
  }

  private getViewportAspect(): number {
    const rect = this.container.getBoundingClientRect();
    return (rect.width || window.innerWidth || 1280) / Math.max(1, rect.height || window.innerHeight || 720);
  }

  private blendFoxPose(target: CharacterPoseTarget, dt: number, rate = 14): void {
    if (target.rootYaw !== undefined) {
      this.fox.root.rotation.y = dampAngle(this.fox.root.rotation.y, target.rootYaw, rate, dt);
    }
    if (target.bodyY !== undefined) {
      this.fox.body.position.y = dampValue(this.fox.body.position.y, target.bodyY, rate, dt);
    }
    if (target.bodyRotX !== undefined) {
      this.fox.body.rotation.x = dampValue(this.fox.body.rotation.x, target.bodyRotX, rate, dt);
    }
    if (target.bodyRotY !== undefined) {
      this.fox.body.rotation.y = dampValue(this.fox.body.rotation.y, target.bodyRotY, rate, dt);
    }
    if (target.bodyRotZ !== undefined) {
      this.fox.body.rotation.z = dampValue(this.fox.body.rotation.z, target.bodyRotZ, rate, dt);
    }
    if (target.headRotX !== undefined) {
      this.fox.head.rotation.x = dampValue(this.fox.head.rotation.x, target.headRotX, rate, dt);
    }
    if (target.headRotY !== undefined) {
      this.fox.head.rotation.y = dampValue(this.fox.head.rotation.y, target.headRotY, rate, dt);
    }
    if (target.headRotZ !== undefined) {
      this.fox.head.rotation.z = dampValue(this.fox.head.rotation.z, target.headRotZ, rate, dt);
    }
    if (target.leftArmX !== undefined) {
      this.fox.leftArm.rotation.x = dampValue(this.fox.leftArm.rotation.x, target.leftArmX, rate, dt);
    }
    if (target.leftArmY !== undefined) {
      this.fox.leftArm.rotation.y = dampValue(this.fox.leftArm.rotation.y, target.leftArmY, rate, dt);
    }
    if (target.leftArmZ !== undefined) {
      this.fox.leftArm.rotation.z = dampValue(this.fox.leftArm.rotation.z, target.leftArmZ, rate, dt);
    }
    if (target.rightArmX !== undefined) {
      this.fox.rightArm.rotation.x = dampValue(this.fox.rightArm.rotation.x, target.rightArmX, rate, dt);
    }
    if (target.rightArmY !== undefined) {
      this.fox.rightArm.rotation.y = dampValue(this.fox.rightArm.rotation.y, target.rightArmY, rate, dt);
    }
    if (target.rightArmZ !== undefined) {
      this.fox.rightArm.rotation.z = dampValue(this.fox.rightArm.rotation.z, target.rightArmZ, rate, dt);
    }
    if (target.leftLegX !== undefined) {
      this.fox.leftLeg.rotation.x = dampValue(this.fox.leftLeg.rotation.x, target.leftLegX, rate, dt);
    }
    if (target.rightLegX !== undefined) {
      this.fox.rightLeg.rotation.x = dampValue(this.fox.rightLeg.rotation.x, target.rightLegX, rate, dt);
    }
    if (target.tailX !== undefined) {
      this.fox.tail.rotation.x = dampValue(this.fox.tail.rotation.x, target.tailX, rate, dt);
    }
    if (target.tailY !== undefined) {
      this.fox.tail.rotation.y = dampValue(this.fox.tail.rotation.y, target.tailY, rate, dt);
    }
  }

  private blendSantaPose(target: CharacterPoseTarget, dt: number, rate = 16): void {
    if (target.rootYaw !== undefined) {
      this.santa.root.rotation.y = dampAngle(this.santa.root.rotation.y, target.rootYaw, rate, dt);
    }
    if (target.bodyY !== undefined) {
      this.santa.body.position.y = dampValue(this.santa.body.position.y, target.bodyY, rate, dt);
    }
    if (target.bodyRotX !== undefined) {
      this.santa.body.rotation.x = dampValue(this.santa.body.rotation.x, target.bodyRotX, rate, dt);
    }
    if (target.bodyRotY !== undefined) {
      this.santa.body.rotation.y = dampValue(this.santa.body.rotation.y, target.bodyRotY, rate, dt);
    }
    if (target.bodyRotZ !== undefined) {
      this.santa.body.rotation.z = dampValue(this.santa.body.rotation.z, target.bodyRotZ, rate, dt);
    }
    if (target.bodyScaleX !== undefined) {
      this.santa.body.scale.x = dampValue(this.santa.body.scale.x, target.bodyScaleX, rate, dt);
    }
    if (target.bodyScaleY !== undefined) {
      this.santa.body.scale.y = dampValue(this.santa.body.scale.y, target.bodyScaleY, rate, dt);
    }
    if (target.bodyScaleZ !== undefined) {
      this.santa.body.scale.z = dampValue(this.santa.body.scale.z, target.bodyScaleZ, rate, dt);
    }
    if (target.headRotX !== undefined) {
      this.santa.head.rotation.x = dampValue(this.santa.head.rotation.x, target.headRotX, rate, dt);
    }
    if (target.headRotY !== undefined) {
      this.santa.head.rotation.y = dampValue(this.santa.head.rotation.y, target.headRotY, rate, dt);
    }
    if (target.headRotZ !== undefined) {
      this.santa.head.rotation.z = dampValue(this.santa.head.rotation.z, target.headRotZ, rate, dt);
    }
    if (target.leftArmX !== undefined) {
      this.santa.leftArm.rotation.x = dampValue(this.santa.leftArm.rotation.x, target.leftArmX, rate, dt);
    }
    if (target.leftArmZ !== undefined) {
      this.santa.leftArm.rotation.z = dampValue(this.santa.leftArm.rotation.z, target.leftArmZ, rate, dt);
    }
    if (target.rightArmX !== undefined) {
      this.santa.rightArm.rotation.x = dampValue(this.santa.rightArm.rotation.x, target.rightArmX, rate, dt);
    }
    if (target.rightArmZ !== undefined) {
      this.santa.rightArm.rotation.z = dampValue(this.santa.rightArm.rotation.z, target.rightArmZ, rate, dt);
    }
    if (target.leftLegX !== undefined) {
      this.santa.leftLeg.rotation.x = dampValue(this.santa.leftLeg.rotation.x, target.leftLegX, rate, dt);
    }
    if (target.rightLegX !== undefined) {
      this.santa.rightLeg.rotation.x = dampValue(this.santa.rightLeg.rotation.x, target.rightLegX, rate, dt);
    }
  }

  private buildTrackEnvironment(): THREE.MeshStandardMaterial {
    const trackGroup = new THREE.Group();
    this.cityTrackGroup = trackGroup;
    this.scene.add(trackGroup);

    // Subdivided Snowy Icy Track Bed with GPU Hill Displacement + Crystalline Snow Sparkle Shader!
    const snowTrackMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.snowTrackMap,
      bumpMap: this.textures.snowBumpMap,
      bumpScale: 0.04,
      roughness: 0.62,
      metalness: 0.05,
    });
    applyTrackHillAndSparkleShader(snowTrackMat, this.shaderUniforms, true, true, true);

    // Widened 3-Lane Layout: 3 distinct snowy road ribbons separated by crisp snow median gaps!
    const laneStripWidth = 3.16;
    const medianGapWidth = LANE_WIDTH - laneStripWidth; // 0.89m physical separator gap between lanes!
    for (const laneIdx of [-1, 0, 1] as const) {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(laneStripWidth, TRACK_LENGTH, 4, 128),
        snowTrackMat,
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(laneIdx * LANE_WIDTH, 0, -TRACK_LENGTH * 0.42);
      strip.receiveShadow = true;
      trackGroup.add(strip);
    }

    // Raised/textured snowy median gap strips nestled cleanly between Left-Center and Center-Right lanes!
    const medianMat = new THREE.MeshStandardMaterial({
      color: 0xbfd5ff,
      roughness: 0.84,
      metalness: 0.03,
    });
    applyTrackHillAndSparkleShader(medianMat, this.shaderUniforms, true, true, true);

    for (const mx of [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5]) {
      const median = new THREE.Mesh(
        new THREE.BoxGeometry(medianGapWidth - 0.14, 0.1, TRACK_LENGTH, 1, 1, 128),
        medianMat,
      );
      median.position.set(mx, 0.02, -TRACK_LENGTH * 0.42);
      median.receiveShadow = true;
      trackGroup.add(median);
    }

    // Outer rolling snow plains extending to horizon (same hill wave + sparkle, no chasm cutout!)
    const outerSnowMat = new THREE.MeshStandardMaterial({
      color: 0x8ea7f2,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.outerSnowMat = outerSnowMat;
    applyTrackHillAndSparkleShader(outerSnowMat, this.shaderUniforms, true, true, false);

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xcfe0ff,
      roughness: 0.86,
    });
    applyTrackHillAndSparkleShader(curbMat, this.shaderUniforms, false, false, false);

    const outerRoadHalf = LANE_WIDTH + laneStripWidth * 0.5;
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(
        new THREE.PlaneGeometry(130, TRACK_LENGTH, 4, 128),
        outerSnowMat,
      );
      bank.rotation.x = -Math.PI / 2;
      // Keep outer snow plains cleanly below y=0 so perpendicular highways & extended railway spurs NEVER clip!
      bank.position.set(side * (outerRoadHalf + 65.5), -0.08, -TRACK_LENGTH * 0.42);
      bank.receiveShadow = true;
      if (side === -1) {
        this.leftOuterSnowBank = bank;
      }
      trackGroup.add(bank);

      const curb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, TRACK_LENGTH, 8, 128),
        curbMat,
      );
      curb.rotation.x = Math.PI / 2;
      curb.position.set(side * (outerRoadHalf + 0.36), -0.07, -TRACK_LENGTH * 0.42);
      trackGroup.add(curb);
    }

    // Bright Crisp Raised White Edge Rails outlining ALL 3 individual lanes & both median gaps (cut cleanly at chasms!)
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      emissive: new THREE.Color(0x9ec0ff),
      emissiveIntensity: 0.36,
      roughness: 0.28,
      metalness: 0.12,
    });
    applyTrackHillAndSparkleShader(railMat, this.shaderUniforms, false, false, true);

    for (const laneIdx of [-1, 0, 1] as const) {
      const cx = laneIdx * LANE_WIDTH;
      for (const edge of [-laneStripWidth * 0.5, laneStripWidth * 0.5]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.08, TRACK_LENGTH, 1, 1, 128),
          railMat,
        );
        rail.position.set(cx + edge, 0.04, -TRACK_LENGTH * 0.42);
        trackGroup.add(rail);
      }
    }

    // Flanking Scenic Winter Village Props with Strict Zero-Overlap Spatial Bands:
    // - Roadside accents (fences, lampposts, candy canes): |x| = outerRoadHalf + 1.05
    // - Brick buildings/billboards occupy |x| ∈ [7.2, 13.1]
    // - Inner evergreen pines occupy |x| ∈ [15.4, 16.6] (ONLY on non-cabin / non-waterfall rows!)
    // - Cozy timber cabins & waterfall cliffs occupy |x| ≈ 18.8 on dedicated cleared rows
    // - Outer deep alpine forest occupies |x| ∈ [24.6, 28.5] (well clear of cabins!)
    const moundMat = new THREE.MeshStandardMaterial({
      color: 0xedf4ff,
      roughness: 0.85,
    });
    const moundGeo = new THREE.SphereGeometry(0.9, 10, 8);

    const registerScenic = (
      mesh: THREE.Object3D,
      baseYOffset: number,
      side: -1 | 1,
      kind: ScenicRecycleProp['kind'],
      halfZ: number,
    ) => {
      this.scene.add(mesh);
      this.scenicProps.push({ mesh, baseYOffset, side, kind, halfZ });
    };

    for (let i = 0; i < TREE_ROWS; i++) {
      const z = 20 - i * TREE_ROW_SPACING;
      for (const side of [-1, 1] as const) {
        const hasLeftCabin = side === -1 && i % 5 === 2;
        const hasRightCabin = side === 1 && i % 6 === 4;
        const hasWaterfall = side === 1 && i % 8 === 1;
        const nearWaterfall = side === 1 && (i % 8 === 0 || i % 8 === 2);

        if (hasLeftCabin || hasRightCabin) {
          const cabin = createWinterCabin(this.textures);
          cabin.position.set(side * (LANE_WIDTH * 1.5 + 12.6), 0, z);
          cabin.rotation.y = side === -1 ? 0.42 : -0.45;
          registerScenic(cabin, -0.2, side, 'cabin', 4.0);
        } else if (hasWaterfall) {
          const waterfall = createWaterfallCliff(this.waterfallShaderMat);
          waterfall.position.set(LANE_WIDTH * 1.5 + 12.4, 0, z);
          registerScenic(waterfall, -0.15, side, 'waterfall', 11.5);
        } else if (!nearWaterfall) {
          // Inner forest pine placed cleanly OUTSIDE brick buildings/billboards and never inside cabins!
          const innerScale = 0.94 + ((i * 37 + (side > 0 ? 11 : 3)) % 10) * 0.032;
          const tree = createWinterTree(innerScale, i % 2 === 0);
          const xJitter = ((i * 19) % 5) * 0.25;
          tree.position.set(side * (LANE_WIDTH * 1.5 + 9.4 + xJitter), 0, z);
          tree.rotation.y = (i * 1.3 + side) % (Math.PI * 2);
          registerScenic(tree, -0.15, side, 'tree', 2.6);
        }

        // Far background forest belt strictly outside cabin & waterfall envelopes
        if (!hasWaterfall) {
          const backScale = 1.18 + ((i * 23 + (side > 0 ? 7 : 2)) % 8) * 0.04;
          const backTree = createWinterTree(backScale, i % 3 === 0);
          backTree.position.set(
            side * (LANE_WIDTH * 1.5 + 18.8 + ((i * 13) % 5) * 0.8),
            0,
            z - TREE_ROW_SPACING * 0.46,
          );
          backTree.rotation.y = (i * 2.1) % (Math.PI * 2);
          registerScenic(backTree, -0.15, side, 'tree', 2.8);
        }

        // Rustic snow-topped post & rope fences lining outer curb
        if (i % 2 === 1) {
          const fence = createRoadsideFence(this.textures);
          fence.position.set(side * (outerRoadHalf + 0.95), 0, z);
          registerScenic(fence, -0.05, side, 'roadside', 2.7);
        }

        // Giant Red-and-White Striped Candy Canes & Warm Vintage Lampposts alternating along roadside!
        if (i % 3 === 1) {
          const candy = createCandyCane(this.textures);
          candy.position.set(side * (outerRoadHalf + 0.88), 0, z + 2.4);
          candy.rotation.y = side === -1 ? 0.35 : Math.PI - 0.35;
          candy.scale.setScalar(0.86);
          registerScenic(candy, -0.05, side, 'roadside', 1.2);
        } else if (i % 3 === 2) {
          const lamp = createLamppost(this.textures);
          lamp.position.set(side * (outerRoadHalf + 0.92), 0, z + 1.6);
          registerScenic(lamp, -0.05, side, 'roadside', 1.2);
        }

        // Occasional rounded snow drift mound near outer edge
        if (i % 2 === 0) {
          const mound = new THREE.Mesh(moundGeo, moundMat);
          mound.scale.set(1.25, 0.48, 1.0);
          mound.position.set(side * (outerRoadHalf + 1.95), 0, z + 3.4);
          registerScenic(mound, 0.08, side, 'mound', 1.4);
        }

        // Extra dense alpine pine forest lining the road in Stage 2 Forest Biome!
        const forestTree = createWinterTree(0.92 + ((i * 29 + (side > 0 ? 5 : 1)) % 7) * 0.055, i % 3 !== 0);
        forestTree.position.set(
          side * (outerRoadHalf + 2.55 + ((i * 11) % 4) * 0.85),
          0,
          z + (i % 2 === 0 ? 1.8 : -2.2),
        );
        forestTree.rotation.y = (i * 1.7 + side) % (Math.PI * 2);
        forestTree.visible = false;
        registerScenic(forestTree, -0.18, side, 'forest_tree', 2.4);
      }
    }

    this.syncScenicPropHeights();
    return snowTrackMat;
  }

  private applyBiomeAtmosphere(): void {
    const isForest = this.run.biome === 'forest';
    const isNight = this.run.isNight;
    if (this.scene) {
      const bgHex = isNight
        ? isForest
          ? 0x030c18
          : 0x04091b
        : isForest
          ? 0x0b254f
          : 0x13338e;
      const fogHex = isNight
        ? isForest
          ? 0x091c34
          : 0x0c173a
        : isForest
          ? 0x3b6cb5
          : 0x557ae0;
      this.scene.background = new THREE.Color(bgHex);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(fogHex);
      }
      this.scene.environmentIntensity = isNight ? 0.18 : 0.55;
    }
    if (this.skyDomeMat) {
      this.skyDomeMat.color.setHex(isNight ? (isForest ? 0x1a2846 : 0x1e254a) : 0xffffff);
    }
    for (const m of this.mountainMaterials) {
      m.mat.color.setHex(isNight ? m.nightHex : m.dayHex);
    }
    if (this.outerSnowMat) {
      this.outerSnowMat.color.setHex(isNight ? (isForest ? 0x2d4166 : 0x34436e) : 0x8ea7f2);
    }
    if (this.snowTrackMat) {
      this.snowTrackMat.color.setHex(isNight ? 0x8da0cc : 0xffffff);
    }
    if (this.hemiLight && this.keyLight && this.rimLight) {
      this.hemiLight.color.setHex(0x7ca6ff);
      if (isNight) {
        this.hemiLight.intensity = isForest ? 0.24 : 0.26;
        this.keyLight.intensity = isForest ? 0.36 : 0.4;
        this.rimLight.intensity = isForest ? 0.48 : 0.46;
      } else {
        this.hemiLight.intensity = isForest ? 0.72 : 0.74;
        this.keyLight.intensity = isForest ? 1.32 : 1.38;
        this.rimLight.intensity = isForest ? 0.64 : 0.62;
      }
    }
    if (this.santaHeadlamp) {
      this.santaHeadlamp.intensity = isNight && this.phase === 'playing' ? 18.0 : 0;
    }
  }

  private syncScenicPropHeights(): void {
    for (const p of this.scenicProps) {
      p.mesh.position.y = this.groundYAtZ(p.mesh.position.z) + p.baseYOffset;
    }
    this.updateScenicVisibility();
  }

  /**
   * Dynamically hides any roadside prop, tree, or cabin whose bounding Z overlaps
   * an active brick building/billboard/snowdrift, perpendicular crossing,
   * curved railway siding spur, or stone tunnel portal -> ZERO visual intersections!
   * Also switches Stage 1 City vs Stage 2 Alpine Forest props cleanly!
   */
  private updateScenicVisibility(): void {
    const isForest = this.run.biome === 'forest';
    for (let i = 0; i < this.scenicProps.length; i++) {
      const p = this.scenicProps[i];

      if (isForest && (p.kind === 'cabin' || p.kind === 'roadside')) {
        p.mesh.visible = false;
        continue;
      }
      if (!isForest && p.kind === 'forest_tree') {
        p.mesh.visible = false;
        continue;
      }

      const pz = p.mesh.position.z;
      let blocked = false;

      // Clear BOTH sides generously around perpendicular highway, rail & ski crossings!
      for (let c = 0; c < this.crossings.length; c++) {
        const cz = this.crossings[c].zone.z;
        if (Math.abs(pz - cz) < 12.2 + p.halfZ) {
          blocked = true;
          break;
        }
      }

      // Clear same-side corridor around curved railway siding spurs so curving trains never clip trees!
      if (!blocked) {
        for (let s = 0; s < this.spurs.length; s++) {
          const spur = this.spurs[s];
          if (spur.side === p.side && Math.abs(pz - spur.z) < 19.5 + p.halfZ) {
            blocked = true;
            break;
          }
        }
      }

      // Clear roadside props & inner trees right alongside brick buildings, billboards & giant snowdrifts!
      if (
        !blocked &&
        (p.kind === 'roadside' || p.kind === 'mound' || p.kind === 'tree' || p.kind === 'forest_tree')
      ) {
        for (let w = 0; w < this.walls.length; w++) {
          const wz = this.walls[w].zone;
          if (wz.side === p.side && Math.abs(pz - wz.z) < wz.halfLength + p.halfZ + 3.0) {
            blocked = true;
            break;
          }
        }
      }

      // Clear roadside accents inside stone tunnel portals & wall-only chasms
      if (!blocked && (p.kind === 'roadside' || p.kind === 'mound' || p.kind === 'forest_tree')) {
        for (let t = 0; t < this.tunnels.length; t++) {
          if (Math.abs(pz - this.tunnels[t].z) < 9.5 + p.halfZ) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked && (p.kind === 'roadside' || p.kind === 'mound' || p.kind === 'forest_tree')) {
        for (let g = 0; g < this.gaps.length; g++) {
          if (Math.abs(pz - this.gaps[g].zone.z) < this.gaps[g].zone.halfLength + p.halfZ + 2.8) {
            blocked = true;
            break;
          }
        }
      }

      p.mesh.visible = !blocked;
    }
  }

  /**
   * Populates the full spacious Reference Image winter diorama on the live Title Screen
   * (widened 3-lane track with median gaps, LEGO-claw Santa & Fox, cracked ice, pine log,
   * crates+gifts, red SUV, snowman, red train, wooden ramp, brick apartment wall, billboard & tunnel!).
   */
  private setupTitleVista(): void {
    this.clearDynamicEntities();
    this.player = createInitialPlayerState();
    this.run = createInitialRunState(1);
    this.applyBiomeAtmosphere();
    this.timeScale = 1.0;
    this.slowMoVisualBlend = 0;
    this.isRewinding = false;
    this.rewindRequested = false;
    this.rewindVisualBlend = 0;
    this.rewindHistory = [];
    this.audio.stopRewindAudio();

    this.shaderUniforms.uScrollDist.value = 0;
    this.shaderUniforms.uSpeedIntensity.value = 0;

    // Santa stands heroically at center track (3/4 front showcase showing sunglasses, empty LEGO claws & ОХРАНА!)
    this.santa.root.position.set(0, this.groundYAtZ(0), 0);
    this.santa.root.rotation.set(0, Math.PI * 0.88, 0);
    this.santa.body.scale.set(1, 1, 1);
    this.santa.body.rotation.set(0, 0, 0);
    this.santa.leftLeg.rotation.set(0, 0, 0);
    this.santa.rightLeg.rotation.set(0, 0, 0);

    // Clever Fox ahead down the center lane clutching his stolen festive gift sack over his shoulders!
    this.foxCurrentX = 0;
    const foxZ = -13.0;
    this.fox.root.position.set(0, this.groundYAtZ(foxZ), foxZ);
    this.fox.root.rotation.set(0, 0.25, 0);
    this.fox.body.rotation.set(0, 0, 0);
    this.fox.leftLeg.rotation.set(0, 0, 0);
    this.fox.rightLeg.rotation.set(0, 0, 0);
    this.fox.giftSack.visible = true;
    this.fox.leftArm.rotation.set(1.75, 0, 0.36);
    this.fox.rightArm.rotation.set(1.75, 0, -0.36);
    this.santa.angryFaceGroup.visible = false;
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    this.comicCallout = null;
    this.comicCalloutTimer = 0;
    this.requiredWallHint = 0;
    this.motionBlurBlend = 0;
    this.alarmTintBlend = 0;

    // Spacious reference composition across the widened 3-lane winter road
    this.spawnObstacleEntity('ice_patch', -1, -7.2, 4.6, 0);
    this.spawnObstacleEntity('log_pile', 1, -8.5, 1.6, 0);
    this.spawnObstacleEntity('crate_gifts', -1, -16.5, 2.2, 0);
    this.spawnObstacleEntity('barrier', 1, -15.5, 1.3, 0);
    this.spawnObstacleEntity('red_suv', 1, -24.5, 4.8, 0);
    this.spawnObstacleEntity('train', -1, -34.0, 17.5, 0);
    this.spawnObstacleEntity('snowman', 1, -34.5, 1.6, 0);
    this.spawnObstacleEntity('ramp', 1, -44.0, 6.4, 0);

    // Flanking Multi-Story Brick Apartment Building (left) & Glowing Parkour Billboard (right)!
    this.spawnWallEntity(-1, 'brick_building', -30, 24);
    this.spawnWallEntity(1, 'billboard', -29, 18);

    // Grand Stone Arched Tunnel with Wreath & Overhead Truss Bridge crowning the rolling hill!
    this.spawnTunnelEntity(-56);

    // Golden snowflake coins down center + foreground flanking coins
    for (let i = 0; i < 5; i++) {
      this.spawnCoinEntity(0, -19.5 - i * 4.4, 1.05, false);
    }
    this.spawnCoinEntity(-1, -4.0, 1.05, false);
    this.spawnCoinEntity(1, -4.0, 1.05, false);

    this.syncScenicPropHeights();
  }

  private clearDynamicEntities(): void {
    for (const obs of this.obstacles) {
      this.scene.remove(obs.mesh);
    }
    this.obstacles = [];

    for (const w of this.walls) {
      this.scene.remove(w.mesh);
    }
    this.walls = [];

    for (const t of this.tunnels) {
      this.scene.remove(t.mesh);
    }
    this.tunnels = [];

    for (const s of this.spurs) {
      this.scene.remove(s.mesh);
    }
    this.spurs = [];

    for (const cr of this.crossings) {
      this.scene.remove(cr.rig.root);
    }
    this.crossings = [];

    for (const g of this.gaps) {
      this.scene.remove(g.mesh);
    }
    this.gaps = [];

    for (const c of this.coins) {
      this.scene.remove(c.mesh);
      this.scene.remove(c.shadow);
    }
    this.coins = [];

    for (const sp of this.brownSplats) {
      this.scene.remove(sp.mesh);
    }
    this.brownSplats = [];
    this.brownSplatTimer = 0;
  }

  private spawnObstacleEntity(
    kind: ObstacleBox['kind'],
    lane: LaneIndex,
    z: number,
    length: number,
    extraSpeed: number,
    motion?: {
      motionMode?: ObstacleMotionMode;
      lateralSide?: -1 | 1;
      crossSpeed?: number;
      initialX?: number;
    },
  ): void {
    const bounds = getObstacleVerticalBounds(kind);
    const id = this.nextEntityId++;
    const motionMode: ObstacleMotionMode = motion?.motionMode ?? 'straight';
    const lateralSide: -1 | 1 = motion?.lateralSide ?? (lane < 0 ? -1 : 1);

    let startX = laneToX(lane);
    let yaw = 0;
    let halfWidthX: number | undefined;
    let spurAnchorZ: number | undefined;
    let spawnZ = z;

    if (motionMode === 'rail_enter' || motionMode === 'rail_exit') {
      // Place curved railway spur cleanly on the track and start train entering or exiting along it!
      spurAnchorZ = z;
      this.spawnSpurEntity(lateralSide, motionMode, z);
      spawnZ = motionMode === 'rail_enter' ? z - 16 : z - 14;
      startX =
        motionMode === 'rail_enter'
          ? lateralSide * (LANE_WIDTH + 13.5)
          : laneToX(lane);
    } else if (motionMode === 'cross_traffic') {
      startX = motion?.initialX ?? -14;
      const cs = motion?.crossSpeed ?? 12;
      yaw = cs >= 0 ? Math.PI / 2 : -Math.PI / 2;
      halfWidthX =
        kind === 'moving_train'
          ? 8.6
          : kind === 'skier' || kind === 'snowboarder'
            ? 0.95
            : 2.35;
    }

    const box: ObstacleBox = {
      id,
      kind,
      lane,
      z: spawnZ,
      halfLength: length / 2,
      minY: bounds.minY,
      maxY: bounds.maxY,
      extraSpeed,
      hit: false,
      telegraphed: false,
      motionMode,
      lateralSide,
      currentX: startX,
      yaw,
      halfWidthX,
      crossSpeed: motion?.crossSpeed,
      crossHalfSpan: 64,
      spurAnchorZ,
    };

    let mesh: THREE.Group;
    let barrierRig: BarrierRig | undefined;
    switch (kind) {
      case 'train':
      case 'moving_train':
        mesh = createWinterTrain(this.textures, kind === 'moving_train');
        break;
      case 'barrier':
        barrierRig = createRoadblockBarrier(this.textures);
        mesh = barrierRig.root;
        break;
      case 'high_gate':
        mesh = createHighGate(this.textures);
        break;
      case 'log_pile':
        mesh = createLogPile(this.textures);
        break;
      case 'crate_gifts':
        mesh = createCrateGifts(this.textures);
        break;
      case 'snowman':
        mesh = createSnowman(this.textures);
        break;
      case 'red_suv':
      case 'yellow_jeep':
      case 'blue_car':
      case 'gift_van':
        mesh = createWinterCar(this.textures, kind);
        break;
      case 'skier':
        mesh = createWinterSkier(this.textures);
        break;
      case 'snowboarder':
        mesh = createWinterSnowboarder(this.textures);
        break;
      case 'ramp':
        mesh = createWoodenRamp(this.textures, this.rampChevronMat);
        break;
      case 'ice_patch':
        mesh = createCrackedIcePatch(this.textures, this.iceShaderMat);
        break;
    }

    const chord = computeChordSupport(this.run.distance, spawnZ, length / 2, this.hillSign());
    if (motionMode === 'cross_traffic') {
      const deckLift = kind === 'moving_train' ? 0.25 : 0.2;
      mesh.position.set(startX, chord.y + deckLift, spawnZ);
      mesh.rotation.y = yaw;
      mesh.rotation.x = 0;
      mesh.rotation.z = -Math.sign(motion?.crossSpeed ?? 1) * chord.pitch;
    } else {
      mesh.position.set(startX, chord.y, spawnZ);
      mesh.rotation.y = yaw;
      mesh.rotation.x = chord.pitch;
      mesh.rotation.z = 0;
    }
    applyComicStyleToHierarchy(mesh, 0.74);
    this.scene.add(mesh);
    this.obstacles.push({ box, mesh, barrierRig });
  }

  private spawnSpurEntity(
    side: -1 | 1,
    mode: 'rail_enter' | 'rail_exit',
    z: number,
  ): void {
    const id = this.nextEntityId++;
    // GPU hill-bending keeps the 130m curved railway spur 100% flush with every hill/valley (never poking upward!)
    const mesh = createRailwaySpur(this.textures, side, mode, this.shaderUniforms);
    mesh.position.set(0, 0, z);
    mesh.rotation.x = 0;
    this.scene.add(mesh);
    this.spurs.push({ id, side, z, mesh });
  }

  private spawnCrossingEntity(kind: CrossingKind, z: number): void {
    const id = this.nextEntityId++;
    const halfLength = kind === 'highway_crossing' ? 5.6 : kind === 'ski_crossing' ? 5.0 : 3.4;
    // GPU hill-bending keeps all perpendicular highways, railways & ski crossings flush with hills!
    const rig = createRoadCrossing(this.textures, kind, this.shaderUniforms);
    rig.root.position.set(0, 0, z);
    rig.root.rotation.x = 0;
    this.scene.add(rig.root);
    this.crossings.push({
      zone: { id, kind, z, halfLength },
      rig,
    });
  }

  private spawnWallEntity(
    side: -1 | 1,
    kind: WallSurfaceKind,
    z: number,
    length: number,
  ): void {
    const id = this.nextEntityId++;
    const zone: WallRunZone = {
      id,
      side,
      kind,
      z,
      halfLength: length / 2,
      runHeight: WALL_RUN_HEIGHT,
    };
    const mesh =
      kind === 'brick_building'
        ? createBrickBuilding(this.textures, side, length)
        : kind === 'snowdrift_wall'
          ? createGiantSnowdriftWall(this.textures, side, length)
          : createWinterBillboard(this.textures, side, length);
    // Anchor buildings, billboards & snowdrifts upright with slight foundation sink into hill slope
    mesh.position.set(0, this.groundYAtZ(z) - 0.5, z);
    applyComicStyleToHierarchy(mesh, 0.72);
    this.scene.add(mesh);
    this.walls.push({ zone, mesh });
  }

  private spawnTunnelEntity(z: number): void {
    const id = this.nextEntityId++;
    const mesh = createStoneTunnel(this.textures);
    mesh.position.set(0, this.groundYAtZ(z) - 0.45, z);
    applyComicStyleToHierarchy(mesh, 0.72);
    this.scene.add(mesh);
    this.tunnels.push({ id, z, mesh });
  }

  private spawnCoinEntity(
    lane: LaneIndex,
    z: number,
    y: number,
    isFrostCrystal: boolean,
    customX?: number,
    isHeartPickup = false,
  ): void {
    const id = this.nextEntityId++;
    const item: CoinItem = {
      id,
      lane,
      customX,
      z,
      y,
      collected: false,
      isFrostCrystal,
      isHeartPickup,
    };
    const xPos = customX !== undefined ? customX : laneToX(lane);
    const groundY = this.groundYAtZ(z);
    const mesh = createPickupMesh(this.textures, isFrostCrystal, isHeartPickup);
    mesh.position.set(xPos, groundY + y, z);
    applyComicStyleToHierarchy(mesh, 0.68);
    this.scene.add(mesh);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.05),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: customX !== undefined ? 0.16 : 0.42,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(xPos, groundY + 0.024, z);
    this.scene.add(shadow);

    this.coins.push({ item, mesh, shadow });
  }

  private spawnGapEntity(z: number, length: number, requiredWallSide: -1 | 1): void {
    const id = this.nextEntityId++;
    const zone: TrackGapZone = {
      id,
      z,
      halfLength: length / 2,
      requiredWallSide,
      triggered: false,
    };
    const mesh = createWallOnlyChasm(this.textures, length, requiredWallSide, this.iceShaderMat);
    const chord = computeChordSupport(this.run.distance, z, length / 2, this.hillSign());
    mesh.position.set(0, chord.y, z);
    mesh.rotation.x = chord.pitch;
    this.scene.add(mesh);
    this.gaps.push({ zone, mesh, announced: false });
  }

  private spawnNextTrackSegment(baseZ: number): void {
    const spec = generateSegmentPattern(this.nextSegmentIndex, this.run.stage, this.runRng);
    this.nextSegmentIndex += 1;

    for (const cr of spec.crossings) {
      this.spawnCrossingEntity(cr.kind, baseZ + cr.zOffset);
    }
    for (const gap of spec.gaps) {
      this.spawnGapEntity(baseZ + gap.zOffset, gap.length, gap.requiredWallSide);
    }
    for (const o of spec.obstacles) {
      this.spawnObstacleEntity(o.kind, o.lane, baseZ + o.zOffset, o.length, o.extraSpeed, {
        motionMode: o.motionMode,
        lateralSide: o.lateralSide,
        crossSpeed: o.crossSpeed,
        initialX: o.initialX,
      });
    }
    for (const w of spec.walls) {
      this.spawnWallEntity(w.side, w.kind, baseZ + w.zOffset, w.length);
    }
    if (spec.hasTunnel) {
      this.spawnTunnelEntity(baseZ + spec.tunnelZOffset);
    }
    for (const c of spec.coins) {
      if (c.isHeartPickup) {
        if (this.heartsSpawnedThisRun >= MAX_HEART_PICKUPS_PER_STAGE) continue;
        this.heartsSpawnedThisRun += 1;
      }
      this.spawnCoinEntity(
        c.lane,
        baseZ + c.zOffset,
        c.y,
        Boolean(c.isFrostCrystal),
        c.customX,
        Boolean(c.isHeartPickup),
      );
    }
  }

  private emitParticles(
    count: number,
    x: number,
    y: number,
    z: number,
    spreadX: number,
    spreadY: number,
    spreadZ: number,
    vyMin: number,
    vyMax: number,
    sizeMin: number,
    sizeMax: number,
    lifeMin: number,
    lifeMax: number,
    gravity: number,
    r: number,
    g: number,
    b: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      slot.active = true;
      slot.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      slot.life = slot.maxLife;
      slot.x = x + (Math.random() - 0.5) * spreadX;
      slot.y = y + Math.random() * spreadY;
      slot.z = z + (Math.random() - 0.5) * spreadZ;
      slot.vx = (Math.random() - 0.5) * spreadX * 5.2;
      slot.vy = vyMin + Math.random() * (vyMax - vyMin);
      slot.vz = (Math.random() - 0.5) * spreadZ * 5.2 + 2.5;
      slot.size = sizeMin + Math.random() * (sizeMax - sizeMin);
      slot.gravity = gravity;
      slot.r = r;
      slot.g = g;
      slot.b = b;
    }
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    this.emitHud(true);
  }

  private triggerComicCallout(
    text: string,
    tone: ComicTone,
    xPct: number,
    yPct: number,
    rotateDeg: number,
    duration = 1.2,
    playSfx = true,
  ): void {
    this.comicCallout = {
      id: this.nextComicId++,
      text,
      tone,
      xPct,
      yPct,
      rotateDeg,
    };
    this.comicCalloutTimer =
      this.phase === 'playing' ? Math.min(duration, 0.85) : duration;
    if (playSfx) {
      this.audio.playComicPop();
    }
    this.emitHud(true);
  }

  private removeCutsceneGiftPile(): void {
    if (this.cutsceneGiftPile) {
      this.scene.remove(this.cutsceneGiftPile);
      this.cutsceneGiftPile = null;
    }
  }

  private removeCutsceneVillage(): void {
    if (this.cutsceneVillage) {
      this.scene.remove(this.cutsceneVillage.root);
      this.cutsceneVillage = null;
    }
  }

  public playOpeningCutscene(stage = 1, startOffset = 0): void {
    if (!this.initialized || this.disposed) return;
    this.audio.unlock();
    this.clearDynamicEntities();
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.keysHeld.clear();
    this.queuedJump = false;
    this.queuedSlide = false;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.cameraRoll = 0;
    this.timeScale = 1.0;
    this.slowMoVisualBlend = 0;
    this.motionBlurBlend = 0;
    this.alarmTintBlend = 0;
    this.nvgVisualBlend = 0;
    this.foxPanicCutsceneTimer = 0;
    this.foxPanicCaption = '';
    this.foxPanicMidCueFired = false;
    this.isRewinding = false;
    this.rewindRequested = false;
    this.rewindVisualBlend = 0;
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    this.comicCallout = null;
    this.comicCalloutTimer = 0;
    this.requiredWallHint = 0;
    this.audio.stopRewindAudio();

    this.player = createInitialPlayerState();
    this.run = createInitialRunState(stage >= 2 ? 2 : 1);
    this.setCityWorldVisible(true);
    this.snowballCtrl.hideWorld();
    this.applyBiomeAtmosphere();
    this.shaderUniforms.uScrollDist.value = 0;
    this.shaderUniforms.uSpeedIntensity.value = 0;
    // Flatten outer track snowbanks during warehouse cutscene so ZERO snow pokes up through the indoor timber floor!
    this.shaderUniforms.uHillSign.value = 0;
    this.syncGapShaderUniforms();

    this.cutsceneKind = 'opening';
    this.finaleStyleMode = 'none';
    this.cutsceneElapsed = Math.max(0, startOffset);
    this.cutsceneShotIndex = 0;
    this.cutsceneTotalShots = 7;
    this.cutsceneStageTarget = 1;
    this.cutsceneCaption = 'Тихая ночь на складе подарков Деда Мороза…';
    this.cutsceneFadeOpacity = startOffset > 0 ? 0 : 1;
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.cutscenePlayedCues.clear();

    // Build full 4-Wall Spacious Gift Warehouse OFF TO THE LEFT OF THE ROAD + Paved Courtyard + Security Fence + "ОХРАНА" Booth!
    const village = createCutsceneVillageSet(this.textures);
    village.root.position.set(0, 0, 0);
    applyComicStyleToHierarchy(village.root, 0.72);
    this.scene.add(village.root);
    this.cutsceneVillage = village;

    // Distant snowy avenue landmarks for the final Act 6 chase transition (hidden during cozy Village Acts 0-5!)
    if (this.run.biome === 'forest') {
      this.spawnWallEntity(-1, 'snowdrift_wall', -38, 22);
      this.spawnWallEntity(1, 'snowdrift_wall', -38, 22);
    } else {
      this.spawnWallEntity(-1, 'brick_building', -38, 24);
      this.spawnWallEntity(1, 'billboard', -38, 18);
      this.spawnTunnelEntity(-62);
    }
    for (const w of this.walls) w.mesh.visible = false;
    for (const tn of this.tunnels) tn.mesh.visible = false;
    this.syncScenicPropHeights();

    // Clear left-side scenic props across the dedicated warehouse courtyard & fence compound so zero trees poke into walls/fence!
    for (const p of this.scenicProps) {
      if (p.side === -1 && p.mesh.position.z > -34 && p.mesh.position.z < 8) {
        p.mesh.visible = false;
      }
    }

    const baseY = village.root.position.y;
    // Initial Act 0 poses: Santa standing outside the warehouse double doors on the paved courtyard pad
    this.santa.angryFaceGroup.visible = false;
    this.santa.root.position.set(village.workshopPos.x + 0.5, baseY + 0.24, village.workshopPos.z + 8.8);
    this.santa.root.rotation.set(0, Math.PI * 0.45, 0);
    this.santa.body.scale.set(1, 1, 1);
    this.santa.body.position.set(0, 0, 0);
    this.santa.body.rotation.set(0, 0, 0);
    this.santa.head.rotation.set(0, 0, 0);

    this.fox.giftSack.visible = false;
    this.fox.root.position.set(village.chimneyTopPos.x + 4.0, baseY + 8.6, village.chimneyTopPos.z + 2.4);
    this.fox.root.rotation.set(0, -Math.PI * 0.5, 0);
    this.fox.body.position.set(0, 0, 0);
    this.fox.body.rotation.set(-0.2, 0, 0);
    this.fox.leftArm.rotation.set(0.62, 0, 0.18);
    this.fox.rightArm.rotation.set(0.62, 0, -0.18);

    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(2.4, baseY + 7.2, 7.2);
    _camCurrentLook.set(-14.2, baseY + 2.8, -12.5);
    this.camera.lookAt(_camCurrentLook);

    this.setPhase('cutscene');
    if (startOffset > 0) {
      this.updateCutsceneScene(0.016);
      this.emitHud(true);
    }
    this.syncGapShaderUniforms();
    if (!this.contextLost) this.renderFrame();
  }

  public playPreTurboPreview(): void {
    if (!this.initialized || this.disposed) return;
    this.startRun(1, false);
    this.run.foxBrownTurboUsed = true;
    this.run.foxBrownTurboTimer = 0;
    this.foxPanicCutsceneTimer = 2.45;
    this.foxPanicMidCueFired = false;
    this.foxPanicCaption = 'ДЕД МОРОЗ УЖЕ НА ПЯТКАХ!!';
    this.audio.playCutsceneSting();
    this.emitHud(true);
    if (!this.contextLost) this.renderFrame();
  }

  public showCreditsScreen(): void {
    if (!this.initialized || this.disposed) return;
    this.keysHeld.clear();
    this.clearAllRewindInput();
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.snowballCtrl.finaleRig.root.visible = false;
    this.snowballCtrl.cutsceneSnowball.root.visible = false;
    this.cutsceneFadeOpacity = 0;
    this.cutsceneCaption = '';
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.finaleStyleMode = 'none';
    this.fightQteState = null;
    this.foxPanicCutsceneTimer = 0;
    this.lastLifeFreezeActive = false;
    this.setPhase('credits');
  }

  public setTesterStageUnlock(unlocked: boolean): void {
    this.stage2Unlocked = unlocked;
    this.emitHud(true);
  }

  public jumpStage2ToDistance(
    targetDist: number,
    targetSlot: SnowballSlot = 0,
    demoAttachedCount = 0,
  ): void {
    if (!this.initialized || this.disposed) return;
    if (this.phase !== 'playing' || getStageConfig(this.run.stage).mode !== 'snowball') {
      this.startRun(2, false);
    }
    this.snowballCtrl.jumpToDistanceForTester(targetDist, targetSlot, demoAttachedCount, this.camera);
    this.emitHud(true);
    if (!this.contextLost) this.renderFrame();
  }

  public startFinaleQteFight(): void {
    if (!this.initialized || this.disposed) return;
    this.audio.unlock();
    this.clearDynamicEntities();
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.keysHeld.clear();
    this.clearAllRewindInput();
    this.lastLifeFreezeActive = false;
    this.foxPanicCutsceneTimer = 0;
    this.comicCallout = null;
    this.requiredWallHint = 0;
    this.cutsceneFadeOpacity = 0;
    this.cutsceneCaption = '';
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.finaleStyleMode = 'none';
    this.alarmTintBlend = 0;
    this.motionBlurBlend = 0;
    this.nvgVisualBlend = 0;

    this.run = createInitialRunState(2);
    this.setCityWorldVisible(false);
    this.shaderUniforms.uHillSign.value = 0;
    this.shaderUniforms.uScrollDist.value = 0;
    this.snowballCtrl.hideWorld();
    this.snowballCtrl.prepareFinaleArena();
    this.applyBiomeAtmosphere();
    this.snowfallPoints.visible = true;

    this.fightQteState = createInitialFightQteState();
    this.snowballCtrl.stepFightQteVisuals(
      this.fightQteState,
      0.016,
      this.totalTime,
      this.santa,
      this.fox,
      this.camera,
    );
    this.audio.playCutsceneSting();
    this.triggerComicCallout('В БОЙ!! ОТБИВАЙ УДАРЫ!', 'gold', 50, 20, -4, 1.35, true);
    this.setPhase('fight_qte');
    if (!this.contextLost) this.renderFrame();
  }

  public retryFightQte(): void {
    if (!this.initialized || this.disposed) return;
    this.startFinaleQteFight();
  }

  public triggerFightQteInput(keyCode: string): void {
    if (!this.initialized || this.disposed || this.phase !== 'fight_qte' || !this.fightQteState) {
      return;
    }
    this.audio.unlock();
    const res = submitFightQteKey(this.fightQteState, keyCode);
    if (!res.handled) return;

    if (res.success) {
      if (res.action === 'parry') {
        this.audio.playMatrixBulletTime();
      } else {
        this.audio.playKungFuSlap();
      }
      if (res.koTriggered) {
        this.audio.playVictory();
      }
      this.snowballCtrl.sim.score += res.action === 'strike' ? 300 : 200;
      this.emitParticles(
        res.koTriggered ? 34 : 20,
        0,
        1.55,
        -4.0,
        1.2,
        1.0,
        1.0,
        4.0,
        11.0,
        0.35,
        0.85,
        0.38,
        0.78,
        12,
        res.action === 'parry' ? 0.35 : 1.0,
        res.action === 'parry' ? 0.95 : 0.85,
        res.action === 'parry' ? 1.0 : 0.3,
      );
      this.triggerComicCallout(
        res.calloutText,
        res.action === 'parry' ? 'cyan' : 'gold',
        50,
        22,
        res.action === 'parry' ? -6 : 6,
        1.0,
        true,
      );
    } else {
      this.audio.playHit();
      this.emitParticles(
        14,
        -1.2,
        1.45,
        -4.0,
        0.9,
        0.8,
        0.9,
        3.0,
        7.5,
        0.3,
        0.7,
        0.35,
        0.65,
        14,
        1.0,
        0.28,
        0.25,
      );
      this.triggerComicCallout(res.calloutText, 'red', 50, 22, -5, 1.0, true);
      if (res.defeatTriggered) {
        this.audio.playDefeat();
      }
    }
    this.emitHud(true);
  }

  private setCityWorldVisible(visible: boolean): void {
    if (this.cityTrackGroup) {
      this.cityTrackGroup.visible = visible;
    }
    for (const p of this.scenicProps) {
      if (!visible) p.mesh.visible = false;
    }
    if (visible) {
      this.updateScenicVisibility();
    }
  }

  public playCatchSnowballCutscene(startOffset = 0): void {
    if (!this.initialized || this.disposed) return;
    this.audio.unlock();
    this.clearDynamicEntities();
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.keysHeld.clear();
    this.clearAllRewindInput();
    this.lastLifeFreezeActive = false;
    this.foxPanicCutsceneTimer = 0;
    this.comicCallout = null;
    this.requiredWallHint = 0;

    this.stage2Unlocked = true;
    unlockStage2();

    this.run = createInitialRunState(2);
    this.setCityWorldVisible(false);
    this.applyBiomeAtmosphere();
    this.snowballCtrl.startNewDescent(Date.now() & 0xfffffff, this.santa, this.fox);
    this.snowballCtrl.snowballRig.root.visible = false;

    this.cutsceneKind = 'catch_snowball';
    this.finaleStyleMode = 'none';
    this.cutsceneElapsed = Math.max(0, startOffset);
    this.cutsceneShotIndex = 0;
    this.cutsceneTotalShots = 3;
    this.cutsceneStageTarget = 2;
    this.cutsceneCaption = 'Дед Мороз хватает хитрого лиса — и оба срываются кубарем со снежного гребня!';
    this.cutsceneFadeOpacity = 0;
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.cutscenePlayedCues.clear();
    this.snowfallPoints.visible = true;

    const initial = this.snowballCtrl.stepCatchSnowballCutscene(
      this.cutsceneElapsed,
      this.totalTime,
      this.santa,
      this.fox,
      this.camera,
      this.cutscenePlayedCues,
    );
    this.cutsceneCaption = initial.caption;
    this.cutsceneShotIndex = initial.shotIndex;
    this.cutsceneFadeOpacity = initial.fadeOpacity;

    this.setPhase('cutscene');
    if (!this.contextLost) this.renderFrame();
  }

  public playFinaleFightCutscene(startOffset = 0): void {
    if (!this.initialized || this.disposed) return;
    this.audio.unlock();
    this.clearDynamicEntities();
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.keysHeld.clear();
    this.clearAllRewindInput();
    this.lastLifeFreezeActive = false;
    this.comicCallout = null;
    this.requiredWallHint = 0;

    this.setCityWorldVisible(false);
    this.shaderUniforms.uHillSign.value = 0;
    this.shaderUniforms.uScrollDist.value = 0;
    this.snowballCtrl.hideWorld();
    this.snowballCtrl.prepareFinaleArena();
    this.applyBiomeAtmosphere();

    this.cutsceneKind = 'finale_fight';
    this.finaleStyleMode = 'none';
    this.cutsceneElapsed = Math.max(0, startOffset);
    this.cutsceneShotIndex = 0;
    this.cutsceneTotalShots = 4;
    this.cutsceneStageTarget = 2;
    this.cutsceneCaption = '';
    this.cutsceneFadeOpacity = 0;
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.cutscenePlayedCues.clear();
    this.snowfallPoints.visible = true;

    const initial = this.snowballCtrl.stepFinaleFightCutscene(
      this.cutsceneElapsed,
      this.totalTime,
      this.santa,
      this.fox,
      this.camera,
      this.cutscenePlayedCues,
    );
    this.cutsceneCaption = initial.caption;
    this.cutsceneShotIndex = initial.shotIndex;
    this.cutsceneFadeOpacity = initial.fadeOpacity;
    this.finaleStyleMode = initial.finaleStyleMode;

    this.setPhase('cutscene');
    if (!this.contextLost) this.renderFrame();
  }

  public skipCutscene(seamless = false): void {
    if (!this.initialized || this.disposed || this.phase !== 'cutscene') return;
    const finishedKind = this.cutsceneKind;
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.snowballCtrl.finaleRig.root.visible = false;
    this.snowballCtrl.cutsceneSnowball.root.visible = false;
    this.cutsceneFadeOpacity = 0;
    this.cutsceneCaption = '';
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.finaleStyleMode = 'none';
    this.alarmTintBlend = 0;
    this.motionBlurBlend = 0;
    this.nvgVisualBlend = 0;
    this.santa.angryFaceGroup.visible = false;
    this.snowfallPoints.visible = true;
    if (this.leftOuterSnowBank) this.leftOuterSnowBank.visible = true;
    this.shaderUniforms.uHillSign.value = 1;
    const rect = this.container.getBoundingClientRect();
    this.camera.fov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
    this.camera.updateProjectionMatrix();

    if (finishedKind === 'finale_fight') {
      this.startFinaleQteFight();
      return;
    }
    if (finishedKind === 'catch_snowball') {
      this.startRun(2, false);
      return;
    }
    this.startRun(1, seamless);
  }

  public startRun(stage = 1, preserveRunningMomentum = false): void {
    if (!this.initialized || this.disposed) return;
    this.audio.unlock();
    const prevStride = preserveRunningMomentum ? this.stridePhase : 0;
    const prevFoxStride = preserveRunningMomentum ? this.foxStridePhase : 0;

    this.clearDynamicEntities();
    this.removeCutsceneGiftPile();
    this.removeCutsceneVillage();
    this.cutsceneFadeOpacity = 0;
    this.cutsceneCaption = '';
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.cutsceneSnorriActive = false;
    this.keysHeld.clear();
    this.queuedJump = false;
    this.queuedSlide = false;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.cameraRoll = 0;
    this.cameraWhipTimer = 0;
    this.lastWallRunSide = 0;
    this.defeatDelayTimer = 0;
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    this.emergencyRewindUsed = false;
    this.comicCallout = null;
    this.comicCalloutTimer = 0;
    this.requiredWallHint = 0;
    this.angryFaceTimer = preserveRunningMomentum ? 1.8 : 0;
    this.squashX = 1;
    this.squashY = 1;
    this.laneTilt = 0;

    // Reset Slow-Mo, Motion Blur, NVG, Fox Panic Mini-Cutscene & Time Rewind buffers cleanly
    this.timeScale = 1.0;
    this.slowMoVisualBlend = 0;
    this.motionBlurBlend = 0;
    this.alarmTintBlend = 0;
    this.nvgVisualBlend = 0;
    this.foxPanicCutsceneTimer = 0;
    this.foxPanicCaption = '';
    this.foxPanicMidCueFired = false;
    this.rewindRequested = false;
    this.pointerRewindHeld = false;
    this.keyRewindHeld = false;
    this.isRewinding = false;
    this.rewindSnapshotsPopped = 0;
    this.rewindVisualBlend = 0;
    this.rewindHistory = [];
    this.rewindRecordAccum = 0;
    this.rewindPlaybackAccum = 0;
    this.audio.stopRewindAudio();

    // Fresh procedural seed on EVERY run so every generated track is always unique!
    const safeStage: 1 | 2 = stage >= 2 ? 2 : 1;
    const freshSeed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
    this.player = createInitialPlayerState();
    this.run = createInitialRunState(safeStage, freshSeed);
    this.bestScore = loadStageBestScore(safeStage);
    this.runRng = createSeededRng(this.run.runSeed);
    this.phase = 'playing';
    this.finaleStyleMode = 'none';
    this.snowfallPoints.visible = true;
    if (this.leftOuterSnowBank) this.leftOuterSnowBank.visible = true;
    this.shaderUniforms.uHillSign.value = 1;
    this.applyBiomeAtmosphere();

    if (getStageConfig(safeStage).mode === 'snowball') {
      // ===== STAGE 2: GIANT SNOWBALL DOWNHILL DESCENT =====
      this.setCityWorldVisible(false);
      this.player.hearts = 1;
      this.player.maxHearts = 1;
      this.snowballCtrl.finaleRig.root.visible = false;
      this.snowballCtrl.cutsceneSnowball.root.visible = false;
      this.snowballCtrl.startNewDescent(freshSeed, this.santa, this.fox);
      const rect = this.container.getBoundingClientRect();
      this.camera.fov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
      this.camera.updateProjectionMatrix();
      this.snowballCtrl.applyCameraImmediate(this.camera);
      this.setPhase('playing');
      this.triggerComicCallout('СНЕЖНЫЙ КОМ!', 'cyan', 50, 22, -4, 1.3, true);
      if (!this.contextLost) this.renderFrame();
      return;
    }

    // ===== STAGE 1: TWILIGHT CITY CHASE =====
    this.snowballCtrl.hideWorld();
    this.setCityWorldVisible(true);
    this.santa.root.visible = true;
    this.fox.root.visible = true;
    this.stridePhase = prevStride;
    this.foxStridePhase = prevFoxStride;
    this.shaderUniforms.uScrollDist.value = 0;
    this.shaderUniforms.uSpeedIntensity.value = 0;
    this.foxCurrentX = 0;
    this.foxLaneTimer = 1.6;

    // Face Santa forward down the hilly winter tracks (showing "ОХРАНА" back!)
    this.santa.angryFaceGroup.visible = this.angryFaceTimer > 0;
    this.santa.root.position.set(0, 0, 0);
    this.santa.root.rotation.set(0, 0, 0);
    this.santa.body.rotation.set(0, 0, 0);
    this.santa.body.scale.set(1, 1, 1);
    this.fox.root.position.set(0, this.groundYAtZ(-15.0), -15.0);
    this.fox.root.rotation.set(0, 0, 0);
    this.fox.giftSack.visible = true;
    this.fox.giftSack.scale.setScalar(1);
    this.fox.leftArm.rotation.set(1.75, 0, 0.36);
    this.fox.rightArm.rotation.set(1.75, 0, -0.36);

    // Pre-spawn spacious segments
    this.nextSegmentIndex = 2;
    this.heartsSpawnedThisRun = 0;
    this.spawnNextTrackSegment(-32);
    for (let i = 1; i < 4; i++) {
      this.spawnNextTrackSegment(-32 - i * SEGMENT_SPACING);
    }
    this.distanceUntilNextSegment = SEGMENT_SPACING;
    this.syncScenicPropHeights();
    this.syncGapShaderUniforms();
    this.recordTimeSnapshot();

    const rect = this.container.getBoundingClientRect();
    const w = rect.width || window.innerWidth || 1280;
    const h = rect.height || window.innerHeight || 720;
    const portraitPullback = w / Math.max(1, h) < 0.78 ? 3.35 : 0;
    this.camera.fov = this.computeResponsiveFov(w, h);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 4.75 + portraitPullback * 0.37, 8.45 + portraitPullback);
    _camCurrentLook.set(0, 1.62, -14.5);
    this.camera.lookAt(_camCurrentLook);

    this.setPhase('playing');
    if (preserveRunningMomentum) {
      this.triggerComicCallout('ДОГОНИ ЛИСА!', 'gold', 50, 24, -4, 1.35, true);
    }
    if (!this.contextLost) this.renderFrame();
  }

  public nextStage(): void {
    if (!this.initialized || this.disposed) return;
    if (this.run.stage === 1) {
      this.playCatchSnowballCutscene();
    } else {
      this.returnToTitle();
    }
  }

  public restartRun(): void {
    if (!this.initialized || this.disposed) return;
    this.startRun(this.run.stage);
  }

  public giveUpLastLife(): void {
    if (!this.initialized || this.disposed || !this.lastLifeFreezeActive) return;
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    if (getStageConfig(this.run.stage).mode === 'snowball') {
      this.snowballCtrl.forceCrashDefeat(this.santa, this.fox);
      this.emitHud(true);
      return;
    }
    this.beginDefeatFoxEscape(1.35);
  }

  public returnToTitle(): void {
    if (!this.initialized || this.disposed) return;
    this.keysHeld.clear();
    this.clearAllRewindInput();
    this.snowballCtrl.hideWorld();
    this.setCityWorldVisible(true);
    this.santa.root.visible = true;
    this.fox.root.visible = true;
    this.snowfallPoints.visible = true;
    if (this.leftOuterSnowBank) this.leftOuterSnowBank.visible = true;
    this.shaderUniforms.uHillSign.value = 1;
    this.cutsceneFadeOpacity = 0;
    this.cutsceneCaption = '';
    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneAlarmActive = false;
    this.fightQteState = null;
    this.cutsceneSnorriActive = false;
    this.finaleStyleMode = 'none';
    this.nvgVisualBlend = 0;
    this.foxPanicCutsceneTimer = 0;
    this.foxPanicCaption = '';
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    this.run = createInitialRunState(1);
    this.bestScore = loadStageBestScore(1);
    this.phase = 'title';
    this.applyBiomeAtmosphere();
    const rect = this.container.getBoundingClientRect();
    this.camera.fov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
    this.camera.updateProjectionMatrix();
    this.setupTitleVista();
    this.syncGapShaderUniforms();
    this.setPhase('title');
    if (!this.contextLost) this.renderFrame();
  }

  public togglePause(): void {
    if (!this.initialized || this.disposed) return;
    if (this.phase === 'playing') {
      this.keysHeld.clear();
      this.clearAllRewindInput();
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.audio.unlock();
      this.lastTimestamp = performance.now();
      this.setPhase('playing');
    }
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    if (this.initialized && !this.disposed) {
      this.emitHud(true);
    }
    return muted;
  }

  private clearAllRewindInput(): void {
    this.pointerRewindHeld = false;
    this.keyRewindHeld = false;
    this.rewindRequested = false;
    if (this.isRewinding) {
      this.stopRewind();
    }
  }

  public setRewindInput(active: boolean, source: 'pointer' | 'key' = 'pointer'): void {
    if (source === 'key') {
      this.keyRewindHeld = active;
    } else {
      this.pointerRewindHeld = active;
    }
    this.rewindRequested = this.pointerRewindHeld || this.keyRewindHeld;
    if (!this.rewindRequested) {
      if (this.isRewinding) {
        this.stopRewind();
      }
    } else if (this.initialized && this.phase === 'playing') {
      this.audio.unlock();
      this.tryBeginRewind();
    }
  }

  private tryBeginRewind(): boolean {
    if (this.isRewinding) return true;
    if (this.phase !== 'playing') return false;
    if (this.run.outcome === 'victory') return false;
    if (this.run.outcome === 'defeat' && !this.lastLifeFreezeActive) return false;

    const isSnowball = getStageConfig(this.run.stage).mode === 'snowball';
    const energy = isSnowball ? this.snowballCtrl.sim.rewindEnergy : this.run.rewindEnergy;
    const hasHist = isSnowball ? this.snowballCtrl.hasRewindHistory() : this.rewindHistory.length >= 2;
    if (energy < REWIND_MIN_ACTIVATION || !hasHist) return false;

    const savedFromFreeze = this.lastLifeFreezeActive;
    this.isRewinding = true;
    this.emergencyRewindUsed = true;
    this.rewindSnapshotsPopped = 0;
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    this.run.outcome = 'none';
    this.rewindPlaybackAccum = 0;
    this.defeatDelayTimer = 0;
    this.hitstopTimer = 0;
    this.audio.startRewindAudio();
    this.triggerComicCallout(
      savedFromFreeze ? 'ВТОРОЙ ШАНС!' : 'РЕВЕРС!',
      'purple',
      16,
      20,
      -4,
      0.85,
      false,
    );
    this.emitHud(true);
    return true;
  }

  private stopRewind(): void {
    if (!this.isRewinding) return;
    this.isRewinding = false;
    this.audio.stopRewindAudio();
    if (getStageConfig(this.run.stage).mode === 'snowball') {
      this.snowballCtrl.sim.hearts = 1;
      this.snowballCtrl.sim.crashed = false;
      this.snowballCtrl.sim.fallingOffCliff = false;
      this.emitHud(true);
      return;
    }
    if (this.rewindSnapshotsPopped > 0) {
      this.player.hearts = Math.max(1, this.player.hearts);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.15);
      this.run.outcome = 'none';
      this.emitHud(true);
    } else if (this.player.hearts <= 0) {
      if (this.run.rewindEnergy >= REWIND_MIN_ACTIVATION && this.rewindHistory.length >= 2) {
        this.lastLifeFreezeActive = true;
        this.lastLifeFreezeTimer = Math.max(2.5, this.lastLifeFreezeTimer);
        this.emitHud(true);
      } else {
        this.beginDefeatFoxEscape(1.45);
      }
    } else {
      this.emitHud(true);
    }
  }

  private recordTimeSnapshot(): void {
    const snapshot: TimeSnapshot = {
      player: { ...this.player },
      run: { ...this.run },
      foxCurrentX: this.foxCurrentX,
      stridePhase: this.stridePhase,
      foxStridePhase: this.foxStridePhase,
      distanceUntilNextSegment: this.distanceUntilNextSegment,
      obstacles: this.obstacles.map((o) => ({
        id: o.box.id,
        z: o.box.z,
        currentX: o.box.currentX ?? laneToX(o.box.lane),
        yaw: o.box.yaw ?? 0,
        hit: o.box.hit,
        spurAnchorZ: o.box.spurAnchorZ,
      })),
      walls: this.walls.map((w) => ({ id: w.zone.id, z: w.zone.z })),
      tunnels: this.tunnels.map((t) => ({ id: t.id, z: t.z })),
      spurs: this.spurs.map((s) => ({ id: s.id, z: s.z })),
      crossings: this.crossings.map((c) => ({ id: c.zone.id, z: c.zone.z })),
      gaps: this.gaps.map((g) => ({
        id: g.zone.id,
        z: g.zone.z,
        triggered: Boolean(g.zone.triggered),
      })),
      coins: this.coins.map((c) => ({
        id: c.item.id,
        z: c.item.z,
        collected: c.item.collected,
      })),
      scenicZs: this.scenicProps.map((p) => p.mesh.position.z),
    };
    this.rewindHistory.push(snapshot);
    if (this.rewindHistory.length > REWIND_MAX_SAMPLES) {
      this.rewindHistory.shift();
    }
  }

  private applyTimeSnapshot(snap: TimeSnapshot, preservedEnergy: number): void {
    const prevDist = this.run.distance;
    this.player = { ...snap.player };
    this.run = { ...snap.run, rewindEnergy: preservedEnergy, outcome: 'none' };
    this.foxCurrentX = snap.foxCurrentX;
    this.stridePhase = snap.stridePhase;
    this.foxStridePhase = snap.foxStridePhase;
    this.distanceUntilNextSegment = snap.distanceUntilNextSegment;

    const deltaDist = this.run.distance - prevDist;
    if (this.snowTrackMat.map) this.snowTrackMat.map.offset.y += deltaDist * 0.1;
    if (this.snowTrackMat.bumpMap) this.snowTrackMat.bumpMap.offset.y += deltaDist * 0.1;
    this.shaderUniforms.uScrollDist.value = this.run.distance;

    const obsMap = new Map(snap.obstacles.map((o) => [o.id, o]));
    for (const obs of this.obstacles) {
      const rec = obsMap.get(obs.box.id);
      if (!rec) continue;
      obs.box.z = rec.z;
      obs.box.currentX = rec.currentX;
      obs.box.yaw = rec.yaw;
      obs.box.hit = rec.hit;
      obs.box.spurAnchorZ = rec.spurAnchorZ;
      obs.knocked = undefined;
      const chord = computeChordSupport(this.run.distance, rec.z, obs.box.halfLength, this.hillSign());
      if (obs.box.motionMode === 'cross_traffic') {
        const deckLift = obs.box.kind === 'moving_train' ? 0.25 : 0.2;
        obs.mesh.position.set(rec.currentX, chord.y + deckLift, rec.z);
        obs.mesh.rotation.y = rec.yaw;
        obs.mesh.rotation.x = 0;
        obs.mesh.rotation.z = -Math.sign(obs.box.crossSpeed ?? 1) * chord.pitch;
      } else {
        obs.mesh.position.set(rec.currentX, chord.y, rec.z);
        obs.mesh.rotation.y = rec.yaw;
        obs.mesh.rotation.x = chord.pitch;
        obs.mesh.rotation.z = 0;
      }
      obs.mesh.visible = !obs.box.hit && obs.box.z - obs.box.halfLength <= 30;
    }

    const wallMap = new Map(snap.walls.map((w) => [w.id, w.z]));
    for (const w of this.walls) {
      const wz = wallMap.get(w.zone.id);
      if (wz !== undefined) {
        w.zone.z = wz;
        w.mesh.position.z = wz;
        w.mesh.position.y = this.groundYAtZ(wz) - 0.5;
        w.mesh.visible = wz - w.zone.halfLength <= 32;
      }
    }

    const tunnelMap = new Map(snap.tunnels.map((t) => [t.id, t.z]));
    for (const t of this.tunnels) {
      const tz = tunnelMap.get(t.id);
      if (tz !== undefined) {
        t.z = tz;
        t.mesh.position.z = tz;
        t.mesh.position.y = this.groundYAtZ(tz) - 0.45;
        t.mesh.visible = tz <= 32;
      }
    }

    const spurMap = new Map(snap.spurs.map((s) => [s.id, s.z]));
    for (const s of this.spurs) {
      const sz = spurMap.get(s.id);
      if (sz !== undefined) {
        s.z = sz;
        s.mesh.position.set(0, 0, sz);
        s.mesh.rotation.x = 0;
        s.mesh.visible = sz <= 46;
      }
    }

    const crossMap = new Map(snap.crossings.map((c) => [c.id, c.z]));
    for (const cr of this.crossings) {
      const cz = crossMap.get(cr.zone.id);
      if (cz !== undefined) {
        cr.zone.z = cz;
        cr.rig.root.position.set(0, 0, cz);
        cr.rig.root.rotation.x = 0;
        cr.rig.root.visible = cz <= 36;
      }
    }

    const gapMap = new Map(snap.gaps.map((g) => [g.id, g]));
    for (const g of this.gaps) {
      const rec = gapMap.get(g.zone.id);
      if (!rec) continue;
      g.zone.z = rec.z;
      g.zone.triggered = rec.triggered;
      const chord = computeChordSupport(this.run.distance, rec.z, g.zone.halfLength, this.hillSign());
      g.mesh.position.z = rec.z;
      g.mesh.position.y = chord.y;
      g.mesh.rotation.x = chord.pitch;
      g.mesh.visible = rec.z - g.zone.halfLength <= 34;
    }

    const coinMap = new Map(snap.coins.map((c) => [c.id, c]));
    for (const c of this.coins) {
      const rec = coinMap.get(c.item.id);
      if (!rec) continue;
      c.item.z = rec.z;
      c.item.collected = rec.collected;
      const coinX = c.item.customX !== undefined ? c.item.customX : laneToX(c.item.lane);
      const gy = this.groundYAtZ(rec.z);
      c.mesh.position.set(coinX, gy + c.item.y, rec.z);
      c.shadow.position.set(coinX, gy + 0.024, rec.z);
      const show = !c.item.collected && rec.z <= 22;
      c.mesh.visible = show;
      c.shadow.visible = show;
    }

    // Rewind persistent brown turbo splats along with world scroll
    if (!this.run.foxBrownTurboUsed && this.brownSplats.length > 0) {
      for (const sp of this.brownSplats) {
        this.scene.remove(sp.mesh);
      }
      this.brownSplats = [];
    } else {
      for (const sp of this.brownSplats) {
        sp.z += deltaDist;
        sp.mesh.position.set(sp.x, this.groundYAtZ(sp.z) + 0.04, sp.z);
        sp.mesh.rotation.x = this.pitchAtZ(sp.z);
        sp.mesh.visible = sp.z <= 26 && sp.z >= this.run.foxZ - 1;
      }
    }

    for (let i = 0; i < this.scenicProps.length && i < snap.scenicZs.length; i++) {
      const p = this.scenicProps[i];
      p.mesh.position.z = snap.scenicZs[i];
      p.mesh.position.y = this.groundYAtZ(p.mesh.position.z) + p.baseYOffset;
    }
    this.updateScenicVisibility();
  }

  private getActiveWallZones(): WallRunZone[] {
    this.wallZonesScratch.length = 0;
    for (let i = 0; i < this.walls.length; i++) {
      this.wallZonesScratch.push(this.walls[i].zone);
    }
    return this.wallZonesScratch;
  }

  private getActiveObstacleBoxes(): ObstacleBox[] {
    this.obstacleBoxesScratch.length = 0;
    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacleBoxesScratch.push(this.obstacles[i].box);
    }
    return this.obstacleBoxesScratch;
  }

  public shiftLane(delta: -1 | 1): void {
    if (!this.initialized || this.phase !== 'playing' || this.run.outcome !== 'none') return;
    if (getStageConfig(this.run.stage).mode === 'snowball') {
      this.snowballCtrl.steer(delta);
      return;
    }

    // If currently wall-running, pressing AWAY from the wall vaults cleanly back to center lane!
    if (this.player.wallRunSide !== 0) {
      if (delta === -this.player.wallRunSide) {
        this.player.lane = 0;
        exitWallRun(this.player, true);
        this.laneTilt = -delta * 0.22;
        this.audio.playJump();
        this.emitHud(true);
      }
      return;
    }

    // Already on outer lane pressing outward? Wall-running REQUIRES jumping onto the wall first!
    if (this.player.lane === delta) {
      if (!this.player.grounded && this.player.y >= WALL_RUN_MIN_JUMP_Y) {
        const latched = tryStartWallRun(this.player, delta, this.getActiveWallZones());
        if (latched) {
          this.onWallRunLatched(delta);
        }
      }
      return;
    }

    const nextLane = clampLane(this.player.lane + delta);
    if (nextLane !== this.player.lane) {
      this.player.lane = nextLane;
      this.laneTilt = -delta * 0.24;
      this.audio.playLaneShift();
      const gy = this.groundYAtZ(0);
      this.emitParticles(
        5,
        this.player.x,
        gy + 0.16,
        0.35,
        0.5,
        0.2,
        0.4,
        1.2,
        3.2,
        0.5,
        1.0,
        0.22,
        0.42,
        9.0,
        0.92,
        0.96,
        1.0,
      );
    }
  }

  private onWallRunLatched(side: -1 | 1): void {
    const gy = this.groundYAtZ(0);
    this.audio.playWallRunStart();
    this.cameraWhipTimer = 0.28;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
    this.squashX = 0.88;
    this.squashY = 1.18;
    this.triggerComicCallout(
      side < 0 ? 'ПАРКУР СЛЕВА!' : 'ПАРКУР СПРАВА!',
      'cyan',
      side < 0 ? 28 : 72,
      28,
      side < 0 ? -9 : 9,
      1.1,
      true,
    );
    this.emitParticles(
      14,
      this.player.x + side * 0.6,
      gy + WALL_RUN_HEIGHT * 0.7,
      0.1,
      0.7,
      1.1,
      0.9,
      1.5,
      4.5,
      0.45,
      0.85,
      0.25,
      0.5,
      6.0,
      0.24,
      0.95,
      1.0,
    );
    this.emitHud(true);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || this.run.outcome !== 'none') return;
    if (getStageConfig(this.run.stage).mode === 'snowball') return;
    // If already jumping in an outer lane beside a wall, pressing Jump again latches onto that wall!
    if (
      this.player.wallRunSide === 0 &&
      !this.player.grounded &&
      this.player.y >= WALL_RUN_MIN_JUMP_Y &&
      (this.player.lane === -1 || this.player.lane === 1)
    ) {
      const side = this.player.lane as -1 | 1;
      if (tryStartWallRun(this.player, side, this.getActiveWallZones())) {
        this.onWallRunLatched(side);
        return;
      }
    }
    this.queuedJump = true;
  }

  public triggerSlide(): void {
    if (this.phase !== 'playing' || this.run.outcome !== 'none') return;
    if (getStageConfig(this.run.stage).mode === 'snowball') return;
    this.queuedSlide = true;
  }

  private bindEvents(): void {
    if (this.eventsBound) return;
    this.eventsBound = true;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pointerup', this.handleGlobalPointerRelease);
    window.addEventListener('pointercancel', this.handleGlobalPointerRelease);
    window.addEventListener('touchend', this.handleGlobalPointerRelease);
    window.addEventListener('touchcancel', this.handleGlobalPointerRelease);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePointerUp);
  }

  private handleGlobalPointerRelease = (): void => {
    if (this.pointerRewindHeld) {
      this.setRewindInput(false, 'pointer');
    }
  };

  private handleBlur = (): void => {
    this.keysHeld.clear();
    this.touchActive = false;
    this.clearAllRewindInput();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.touchActive = false;
      this.clearAllRewindInput();
      this.pausedByVisibility = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    } else if (this.pausedByVisibility && !this.disposed && !this.contextLost && this.initialized) {
      this.pausedByVisibility = false;
      this.lastTimestamp = performance.now();
      this.scheduleNextFrame();
    }
  };

  private isRewindKey(code: string): boolean {
    return (
      code === 'KeyE' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'KeyR'
    );
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (this.phase === 'credits') {
      if (code === 'Enter' || code === 'Space' || code === 'Escape') {
        e.preventDefault();
        this.returnToTitle();
      }
      return;
    }

    if (this.phase === 'cutscene') {
      if (code === 'Space' || code === 'Enter' || code === 'Escape') {
        e.preventDefault();
        this.skipCutscene();
      }
      return;
    }

    if (this.phase === 'fight_qte') {
      if (e.repeat) return;
      if (code === 'KeyM') {
        e.preventDefault();
        this.toggleMute();
        return;
      }
      if (this.fightQteState?.phase === 'defeat') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          this.retryFightQte();
        }
        return;
      }
      if (this.fightQteState?.phase === 'prompt') {
        if (
          code === 'Space' ||
          code.startsWith('Key') ||
          code.startsWith('Arrow')
        ) {
          e.preventDefault();
          this.triggerFightQteInput(code);
        }
      }
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.playOpeningCutscene(1);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      e.preventDefault();
      this.toggleMute();
      return;
    }

    if (this.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        if (this.run.outcome === 'victory') {
          this.nextStage();
        } else {
          this.restartRun();
        }
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.isRewindKey(code)) {
      e.preventDefault();
      this.keysHeld.add(code);
      this.setRewindInput(true, 'key');
      return;
    }

    const alreadyHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (alreadyHeld) return;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      this.shiftLane(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      this.shiftLane(1);
    } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault();
      this.triggerSlide();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (this.isRewindKey(e.code)) {
      const stillHoldingRewind =
        this.keysHeld.has('KeyE') ||
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.keysHeld.has('KeyR');
      if (!stillHoldingRewind) {
        this.setRewindInput(false, 'key');
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    this.touchActive = true;
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerParallaxX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerParallaxY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }

    if (!this.touchActive || this.phase !== 'playing') return;
    const dx = e.clientX - this.touchStartX;
    const dy = e.clientY - this.touchStartY;
    const threshold = 34;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.shiftLane(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        this.triggerJump();
      } else {
        this.triggerSlide();
      }
      this.touchActive = false;
    }
  };

  private handlePointerUp = (): void => {
    this.touchActive = false;
  };

  private handleResize(): void {
    if (this.disposed || !this.initialized) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(1, Math.floor(rect.height || window.innerHeight));
    this.camera.aspect = w / h;
    this.camera.fov = this.computeResponsiveFov(w, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer && this.useComposer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }
    if (!this.contextLost) {
      this.renderFrame();
    }
  }

  private emitHud(force = false): void {
    const stageCfg = getStageConfig(this.run.stage);
    const isSnowball = stageCfg.mode === 'snowball' && this.snowballCtrl;
    const activeScore = isSnowball ? Math.round(this.snowballCtrl.sim.score) : Math.round(this.run.score);

    if (activeScore > this.bestScore) {
      this.bestScore = saveStageBestScore(stageCfg.stage, activeScore);
    }

    const emitInterval =
      this.phase === 'cutscene' || this.phase === 'fight_qte' ? 0.025 : 0.08;
    if (!force && this.hudEmitAccum < emitInterval) return;
    this.hudEmitAccum = 0;

    this.onHudUpdate({
      phase: this.phase,
      outcome: isSnowball ? this.snowballCtrl.sim.outcome : this.run.outcome,
      stage: stageCfg.stage,
      stageMode: stageCfg.mode,
      stage2Unlocked: this.stage2Unlocked,
      cutsceneKind: this.cutsceneKind,
      biome: stageCfg.biome,
      isNight: false,
      isReversed: false,
      hearts: isSnowball ? this.snowballCtrl.sim.hearts : this.player.hearts,
      maxHearts: isSnowball ? 1 : this.player.maxHearts,
      coins: isSnowball ? this.snowballCtrl.sim.stuckTotal : this.run.coins,
      score: activeScore,
      bestScore: this.bestScore,
      chaseProgress: isSnowball ? this.snowballCtrl.getProgress() : computeChaseProgress(this.run),
      distance: isSnowball ? Math.round(this.snowballCtrl.sim.distance) : Math.round(this.run.distance),
      elapsed: isSnowball ? this.snowballCtrl.sim.elapsed : this.run.elapsed,
      combo: isSnowball ? this.snowballCtrl.sim.stuckTotal : this.run.combo,
      boostActive: isSnowball ? false : this.player.boostTimer > 0,
      wallRunKind: isSnowball ? null : this.player.wallRunKind,
      iceGlideActive: isSnowball ? false : this.player.iceGlideTimer > 0,
      rewindEnergy: isSnowball ? this.snowballCtrl.sim.rewindEnergy : this.run.rewindEnergy,
      rewindReady: isSnowball
        ? this.snowballCtrl.isRewindReady()
        : this.run.rewindEnergy >= REWIND_MIN_ACTIVATION,
      isRewinding: this.isRewinding,
      slowMoActive: false,
      foxBrownTurboActive: isSnowball ? false : this.run.foxBrownTurboTimer > 0,
      foxPanicCutsceneActive: isSnowball ? false : this.foxPanicCutsceneTimer > 0,
      foxPanicCaption: isSnowball ? '' : this.foxPanicCaption,
      damageTaken: this.run.damageTaken,
      muted: this.audio.isMuted(),
      lastHitTimestamp: this.lastHitTimestamp,
      cutsceneCaption: this.cutsceneCaption,
      cutsceneShotIndex: this.cutsceneShotIndex,
      cutsceneTotalShots: this.cutsceneTotalShots,
      cutsceneFadeOpacity: this.cutsceneFadeOpacity,
      cutsceneSpyHudActive: this.cutsceneSpyHudActive,
      cutsceneSpyLocked: this.cutsceneSpyLocked,
      cutsceneAlarmActive: this.cutsceneAlarmActive,
      cutsceneSnorriActive: this.cutsceneSnorriActive,
      finaleStyleMode: this.finaleStyleMode,
      fightQte:
        this.phase === 'fight_qte' && this.fightQteState
          ? toFightQteHudSnapshot(this.fightQteState)
          : null,
      lastLifeFreezeActive: this.lastLifeFreezeActive,
      lastLifeFreezeRemaining: Math.max(0, this.lastLifeFreezeTimer),
      comicCallout: this.comicCallout,
      requiredWallHint: isSnowball ? 0 : this.requiredWallHint,
      snowballSpeedKmh: isSnowball ? this.snowballCtrl.getSpeedKmh() : 0,
      snowballSurface: isSnowball ? this.snowballCtrl.sim.surface : 'floor',
      snowballAttachedCount: isSnowball ? this.snowballCtrl.sim.stuckTotal : 0,
      snowballSurfaceHint: isSnowball ? this.snowballCtrl.upcomingHint : '',
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const maxDt =
      this.phase === 'cutscene' || this.phase === 'fight_qte'
        ? this.isSoftwareGl
          ? 0.35
          : 0.1
        : 0.05;
    const dt = Math.min(Math.max(rawDt, 0.001), maxDt);

    this.totalTime += dt;
    this.auroraMat.uniforms.uTime.value = this.totalTime;
    this.shaderUniforms.uTime.value = this.totalTime;
    this.shaderUniforms.uScrollDist.value = this.run.distance;

    // Update comic pop-up lifetime across cutscene & gameplay
    if (this.comicCalloutTimer > 0) {
      this.comicCalloutTimer = Math.max(0, this.comicCalloutTimer - dt);
      if (this.comicCalloutTimer <= 0 && this.comicCallout !== null) {
        this.comicCallout = null;
        this.emitHud(true);
      }
    }

    // Smooth visual blends for Sepia Rewind, Slow-Mo, Freeze-Frame, Alarm Strobe & Radial Motion Blur
    const targetRewindBlend = this.phase === 'playing' && this.isRewinding ? 1 : 0;
    this.rewindVisualBlend +=
      (targetRewindBlend - this.rewindVisualBlend) * (1 - Math.exp(-11 * dt));

    const targetSlowMoBlend =
      this.phase === 'playing' && this.lastLifeFreezeActive ? 1 : 0;
    this.slowMoVisualBlend +=
      (targetSlowMoBlend - this.slowMoVisualBlend) * (1 - Math.exp(-8 * dt));

    const targetMotionBlur =
      this.phase === 'cutscene'
        ? this.cutsceneSnorriActive
          ? 0.78
          : 0
        : this.phase === 'playing' && !this.lastLifeFreezeActive && !this.isRewinding
          ? this.player.wallRunSide !== 0
            ? 0.36
            : this.player.vy > 11
              ? 0.38
              : this.player.boostTimer > 0
                ? 0.24
                : 0
          : 0;
    this.motionBlurBlend +=
      (targetMotionBlur - this.motionBlurBlend) * (1 - Math.exp(-9 * dt));

    const targetAlarmTint =
      this.phase === 'cutscene' && this.cutsceneAlarmActive
        ? 0.45 + 0.55 * (Math.sin(this.totalTime * 14) * 0.5 + 0.5)
        : 0;
    this.alarmTintBlend +=
      (targetAlarmTint - this.alarmTintBlend) * (1 - Math.exp(-14 * dt));

    const targetNvgBlend = this.phase === 'cutscene' && this.cutsceneSpyHudActive ? 1 : 0;
    this.nvgVisualBlend += (targetNvgBlend - this.nvgVisualBlend) * (1 - Math.exp(-16 * dt));

    if (this.phase === 'title') {
      this.updateTitleScene(dt);
    } else if (this.phase === 'cutscene') {
      this.updateCutsceneScene(dt);
    } else if (this.phase === 'playing') {
      this.updatePlayingScene(dt);
    } else if (this.phase === 'fight_qte') {
      this.updateFightQteScene(dt);
    } else if (this.phase === 'gameover') {
      this.updateGameOverScene(dt);
    }

    if (this.phase !== 'paused') {
      const fxDt =
        this.phase === 'playing'
          ? this.lastLifeFreezeActive || this.foxPanicCutsceneTimer > 0
            ? 0
            : dt * this.timeScale
          : dt;
      this.updateParticles(fxDt);
      this.updateSnowfall(this.isRewinding ? -dt * 1.4 : fxDt);
      this.updateBeacons();
    }

    this.syncGapShaderUniforms();
    this.renderFrame();
    this.scheduleNextFrame();
  };

  private updateFightQteScene(dt: number): void {
    if (!this.fightQteState) return;
    const stepRes = stepFightQte(this.fightQteState, dt);
    if (stepRes.promptActivated) {
      this.audio.playTargetLock();
    }
    if (stepRes.timedOutMiss) {
      this.audio.playHit();
      this.triggerComicCallout('ПРОПУСТИЛ УДАР!', 'red', 50, 22, -6, 0.9, true);
      if (stepRes.defeatTriggered) {
        this.audio.playDefeat();
      }
    }
    this.snowballCtrl.stepFightQteVisuals(
      this.fightQteState,
      dt,
      this.totalTime,
      this.santa,
      this.fox,
      this.camera,
    );
    this.hudEmitAccum += dt;
    this.emitHud(stepRes.promptActivated || stepRes.timedOutMiss || stepRes.defeatTriggered);
    if (stepRes.victoryCompleted) {
      this.showCreditsScreen();
    }
  }

  /**
   * 7-Act Cinematic Spy-Heist Opening Cutscene in Santa's Full-Scale Gift Warehouse (33.4s):
   * Smooth damped pose transitions across every beat (zero snapping!), interactive Fox paw animations,
   * rope-tying at chimney rim, authentic green-phosphor Night Vision Goggles, and collision-free roof slide & fence leap!
   */
  private updateCutsceneScene(dt: number): void {
    this.cutsceneElapsed += dt;
    const t = this.cutsceneElapsed;

    if (this.cutsceneKind === 'catch_snowball') {
      const res = this.snowballCtrl.stepCatchSnowballCutscene(
        t,
        this.totalTime,
        this.santa,
        this.fox,
        this.camera,
        this.cutscenePlayedCues,
      );
      this.cutsceneCaption = res.caption;
      this.cutsceneShotIndex = res.shotIndex;
      this.cutsceneFadeOpacity = res.fadeOpacity;
      this.hudEmitAccum += dt;
      this.emitHud(false);
      if (res.done) {
        this.skipCutscene(false);
      }
      return;
    }

    if (this.cutsceneKind === 'finale_fight') {
      const res = this.snowballCtrl.stepFinaleFightCutscene(
        t,
        this.totalTime,
        this.santa,
        this.fox,
        this.camera,
        this.cutscenePlayedCues,
      );
      this.cutsceneCaption = res.caption;
      this.cutsceneShotIndex = res.shotIndex;
      this.cutsceneFadeOpacity = res.fadeOpacity;
      this.finaleStyleMode = res.finaleStyleMode;
      this.hudEmitAccum += dt;
      this.emitHud(false);
      if (res.done) {
        this.skipCutscene(false);
      }
      return;
    }

    const ACT_1 = 4.6;
    const ACT_2 = 10.6;
    const ACT_3 = 15.2;
    const ACT_4 = 19.8;
    const ACT_5 = 25.4;
    const ACT_6 = 29.4;
    const TOTAL = 33.4;

    if (t >= TOTAL) {
      this.skipCutscene(true);
      return;
    }

    // Hide exterior falling snowfall & outer left snow bank completely while the camera is inside the enclosed Gift Warehouse!
    const cameraInsideWarehouse = t >= ACT_2 && t < ACT_4 + 1.2;
    this.snowfallPoints.visible = !cameraInsideWarehouse;
    if (this.leftOuterSnowBank) {
      this.leftOuterSnowBank.visible = !cameraInsideWarehouse;
    }

    // Smooth cinematic cross-fades between acts (zero harsh flashes)
    let fade = 0;
    if (t < 0.55) {
      fade = 1 - t / 0.55;
    }
    for (const cut of [ACT_1, ACT_2, ACT_3, ACT_4, ACT_5]) {
      const dist = Math.abs(t - cut);
      if (dist < 0.24) {
        const bell = Math.cos((dist / 0.24) * (Math.PI * 0.5));
        fade = Math.max(fade, bell * bell * 0.92);
      }
    }
    this.cutsceneFadeOpacity = THREE.MathUtils.clamp(fade, 0, 1);

    const village = this.cutsceneVillage;
    if (!village) return;
    const baseY = village.root.position.y;
    const portraitFovBoost = this.getViewportAspect() < 0.78 ? 14 : 0;

    this.cutsceneSpyHudActive = false;
    this.cutsceneSpyLocked = false;
    this.cutsceneSnorriActive = false;

    if (this.cutsceneAlarmActive) {
      const strobe = Math.sin(t * 14) * 0.5 + 0.5;
      village.alarmBeaconMat.emissiveIntensity = 0.6 + strobe * 2.4;
      village.alarmLight.intensity = 1.6 + strobe * 11.5;
    } else {
      village.alarmBeaconMat.emissiveIntensity = 0.2;
      village.alarmLight.intensity = 0;
    }

    village.fireGlowMat.emissiveIntensity = 1.45 + Math.sin(t * 10) * 0.28;

    // Restore warm studio/warehouse lighting outside Act 3 Green Phosphor Night-Vision Spy HUD
    const inNvgAct = t >= ACT_3 && t < ACT_4;
    if (!inNvgAct) {
      this.applyBiomeAtmosphere();
      village.workshopLight.color.setHex(0xffbc68);
      village.workshopLight.intensity = 6.8;
      village.porchLight.intensity = 7.5;
      village.tableSpotLight.color.setHex(0xffd282);
      village.tableSpotLight.intensity = 5.4;
      village.sackMat.emissiveIntensity = 0.55;
    }

    if (t < ACT_1) {
      // ===== ACT 0 (4.6s): Warehouse Off to Left of Main Road w/ Courtyard, Security Fence & Guard Booth =====
      this.cutsceneShotIndex = 0;
      this.cutsceneCaption = 'Тихая зимняя ночь на складе подарков у дороги… Дед Мороз заступает на пост охраны.';
      const p = THREE.MathUtils.clamp(t / ACT_1, 0, 1);
      const camEase = THREE.MathUtils.smoothstep(p, 0, 1);

      if (!this.cutscenePlayedCues.has(0)) {
        this.cutscenePlayedCues.add(0);
        this.triggerComicCallout('ТИШИНА...', 'cyan', 22, 22, -5, 2.2, false);
      }

      village.spyRope.visible = false;
      village.chimneyRopeKnot.visible = false;
      village.tableSack.visible = true;
      village.sleepZzzGroup.visible = false;
      this.santa.angryFaceGroup.visible = false;
      this.fox.giftSack.visible = false;
      this.fox.root.visible = false;

      // Santa walks smoothly across the paved courtyard pad from Warehouse doors to the "ОХРАНА" Guard Booth!
      const walkP = THREE.MathUtils.smoothstep(p, 0.22, 0.84);
      const sx = THREE.MathUtils.lerp(village.workshopPos.x + 0.5, village.guardBoothPos.x - 0.1, walkP);
      const sz = THREE.MathUtils.lerp(village.workshopPos.z + 8.8, village.guardBoothPos.z + 0.15, walkP);
      this.santa.root.position.set(sx, baseY + 0.26, sz);
      const isWalking = p > 0.22 && p < 0.84;
      const step = isWalking ? Math.sin(t * 8.5) : 0;
      this.blendSantaPose(
        {
          rootYaw: THREE.MathUtils.lerp(Math.PI * 0.42, Math.PI, THREE.MathUtils.smoothstep(p, 0.72, 0.94)),
          bodyY: Math.abs(step) * 0.07,
          bodyRotX: isWalking ? -0.06 : 0,
          bodyRotZ: isWalking ? step * 0.03 : 0,
          headRotX: 0,
          headRotY: isWalking ? Math.sin(t * 2.1) * 0.14 : 0,
          headRotZ: 0,
          leftLegX: step * 0.5,
          rightLegX: -step * 0.5,
          leftArmX: -step * 0.4 + 0.12,
          leftArmZ: -0.05,
          rightArmX: step * 0.4 + 0.12,
          rightArmZ: 0.05,
        },
        dt,
        12,
      );

      this.camera.fov = 47 + portraitFovBoost;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        THREE.MathUtils.lerp(2.6, -2.2, camEase),
        baseY + THREE.MathUtils.lerp(7.4, 5.2, camEase),
        THREE.MathUtils.lerp(7.6, 4.2, camEase),
      );
      _camCurrentLook.set(
        THREE.MathUtils.lerp(-14.6, -11.5, camEase),
        baseY + THREE.MathUtils.lerp(3.0, 2.4, camEase),
        THREE.MathUtils.lerp(-13.2, -8.5, camEase),
      );
      this.camera.lookAt(_camCurrentLook);
    } else if (t < ACT_2) {
      // ===== ACT 1 (6.0s): Roof Creep -> Tie Rope Around Chimney Rim -> Climb Onto Edge & Jump Holding Rope -> Rappel! =====
      this.cutsceneShotIndex = 1;
      const p = THREE.MathUtils.clamp((t - ACT_1) / (ACT_2 - ACT_1), 0, 1);
      const camEase = THREE.MathUtils.smoothstep(p, 0, 1);

      if (p < 0.24) {
        this.cutsceneCaption = 'Под покровом темноты Лис подкрадывается по снежной крыше к трубе…';
      } else if (p < 0.56) {
        this.cutsceneCaption = 'Лис ловко привязывает шпионский трос за край кирпичной трубы…';
      } else if (p < 0.72) {
        this.cutsceneCaption = 'Забирается на край трубы и крепко хватается за верёвку…';
      } else {
        this.cutsceneCaption = 'Прыжок в дымоход! Лис спускается внутрь, держась за трос…';
      }

      if (!this.cutscenePlayedCues.has(1)) {
        this.cutscenePlayedCues.add(1);
        this.audio.playSpyTick();
        this.triggerComicCallout('Ш-Ш-Ш!', 'gold', 76, 22, 6, 1.8, true);
      }

      village.chimneyRopeKnot.visible = p >= 0.28;
      if (village.chimneyRopeKnot.visible) {
        const knotGrow = THREE.MathUtils.smoothstep(p, 0.28, 0.52);
        village.chimneyRopeKnot.scale.setScalar(0.18 + knotGrow * 0.82);
      }
      village.spyRope.visible = p >= 0.44;
      village.tableSack.visible = true;
      village.sleepZzzGroup.visible = true;
      this.fox.root.visible = true;
      this.fox.giftSack.visible = false;

      // Santa dozing smoothly inside Guard Booth
      this.santa.root.position.set(village.guardBoothPos.x, baseY + 0.22, village.guardBoothPos.z + 0.15);
      this.blendSantaPose(
        {
          rootYaw: Math.PI,
          bodyY: Math.sin(t * 2.4) * 0.025,
          bodyRotX: -0.14,
          bodyRotZ: 0.12,
          headRotX: -0.24,
          headRotZ: 0.12,
          leftArmX: 0.2,
          rightArmX: 0.2,
          leftLegX: 0,
          rightLegX: 0,
        },
        dt,
        10,
      );

      // Collision-free rooftop chimney approach, rope-tying, high rim vault, and hollow flue rappel!
      const chimneySample = evaluateFoxChimneyApproachArc(
        p,
        village.workshopPos.x,
        village.workshopPos.z,
      );

      if (chimneySample.phase === 'sneak') {
        // Phase 1a: Sneak cleanly up the sloped snowy roof, stopping safely OUTSIDE the chimney rim!
        this.fox.root.position.set(chimneySample.x, baseY + chimneySample.y, chimneySample.z);
        const sneak = Math.sin(t * 10.5);
        this.blendFoxPose(
          {
            rootYaw: chimneySample.yaw,
            bodyY: Math.abs(sneak) * 0.06,
            bodyRotX: -0.24,
            bodyRotZ: sneak * 0.05,
            headRotX: 0.14,
            headRotY: Math.sin(t * 4.2) * 0.34,
            leftLegX: sneak * 0.54,
            rightLegX: -sneak * 0.54,
            leftArmX: 0.62 - sneak * 0.25,
            leftArmY: 0,
            leftArmZ: 0.18,
            rightArmX: 0.62 + sneak * 0.25,
            rightArmY: 0,
            rightArmZ: -0.18,
            tailX: -0.1,
            tailY: Math.sin(t * 6.5) * 0.34,
          },
          dt,
          14,
        );
      } else if (chimneySample.phase === 'tie') {
        // Phase 1b: Stand cleanly OUTSIDE the chimney brickwork & tie the rope around the rim with both paws!
        const tieP = THREE.MathUtils.clamp((p - 0.24) / 0.32, 0, 1);
        const tieWave = Math.sin(tieP * Math.PI * 5.0);
        const pullTug = tieP > 0.7 ? Math.sin(((tieP - 0.7) / 0.3) * Math.PI) : 0;
        this.fox.root.position.set(
          chimneySample.x + pullTug * 0.14,
          baseY + chimneySample.y,
          chimneySample.z,
        );

        if (tieP > 0.15 && !this.cutscenePlayedCues.has(10)) {
          this.cutscenePlayedCues.add(10);
          this.audio.playSpyTick();
          this.triggerComicCallout('УЗЕЛ ГОТОВ!', 'cyan', 26, 24, -6, 1.4, true);
        }

        this.blendFoxPose(
          {
            rootYaw: chimneySample.yaw,
            bodyY: -0.04 - pullTug * 0.05,
            bodyRotX: -0.24 + pullTug * 0.18,
            bodyRotZ: tieWave * 0.05,
            headRotX: -0.16 + pullTug * 0.14,
            headRotY: tieWave * 0.14,
            leftLegX: 0.22,
            rightLegX: -0.18,
            // Alternating looping paw motion reaching forward to tie the knot around the rim (torso stays clear!)
            leftArmX: 1.45 + tieWave * 0.3 - pullTug * 0.3,
            leftArmY: -0.22 + tieWave * 0.2,
            leftArmZ: 0.2 + Math.cos(tieP * Math.PI * 5.0) * 0.16,
            rightArmX: 1.45 - tieWave * 0.3 - pullTug * 0.3,
            rightArmY: 0.22 - tieWave * 0.2,
            rightArmZ: -0.2 - Math.cos(tieP * Math.PI * 5.0) * 0.16,
            tailX: 0.05,
            tailY: Math.sin(t * 8.5) * 0.28,
          },
          dt,
          16,
        );
      } else if (chimneySample.phase === 'vault') {
        // Phase 1c: High vertical vault strictly ABOVE the snowy rim before entering the hollow center!
        const hopP = THREE.MathUtils.clamp((p - 0.56) / 0.16, 0, 1);
        const hopEase = hopP * hopP * (3 - 2 * hopP);
        this.fox.root.position.set(chimneySample.x, baseY + chimneySample.y, chimneySample.z);

        this.blendFoxPose(
          {
            rootYaw: chimneySample.yaw,
            bodyY: 0,
            bodyRotX: -0.14 * (1 - hopEase) - 0.06 * hopEase,
            bodyRotZ: 0,
            headRotX: -0.12,
            headRotY: 0,
            leftArmX: 2.52,
            leftArmY: 0,
            leftArmZ: 0.26,
            rightArmX: 2.52,
            rightArmY: 0,
            rightArmZ: -0.26,
            leftLegX: 0.68 * Math.sin(hopP * Math.PI) + 0.34 * hopEase,
            rightLegX: -0.52 * Math.sin(hopP * Math.PI) - 0.28 * hopEase,
            tailX: 0.28,
            tailY: Math.sin(t * 9) * 0.22,
          },
          dt,
          18,
        );
      } else {
        // Phase 1d: Smooth rappel straight down inside the hollow chimney while gripping & braking on the rope!
        if (!this.cutscenePlayedCues.has(11)) {
          this.cutscenePlayedCues.add(11);
          this.audio.playCutsceneSwoosh();
          this.triggerComicCallout('СПУСК!', 'cyan', 26, 26, -7, 1.5, true);
        }
        this.fox.root.position.set(chimneySample.x, baseY + chimneySample.y, chimneySample.z);
        const handOverHand = Math.sin(t * 14);
        this.blendFoxPose(
          {
            rootYaw: chimneySample.yaw,
            bodyY: 0,
            bodyRotX: -0.06,
            bodyRotZ: handOverHand * 0.04,
            headRotX: 0.14,
            headRotY: 0,
            leftArmX: 2.55 + handOverHand * 0.22,
            leftArmY: 0,
            leftArmZ: 0.26,
            rightArmX: 2.55 - handOverHand * 0.22,
            rightArmY: 0,
            rightArmZ: -0.26,
            leftLegX: 0.42 + handOverHand * 0.14,
            rightLegX: -0.34 - handOverHand * 0.14,
            tailX: 0.12,
            tailY: Math.sin(t * 8) * 0.26,
          },
          dt,
          16,
        );
      }

      // High angled rooftop crane clearly showcasing rope tying on the rim AND Fox dropping into the hollow flue!
      this.camera.fov = 42 + portraitFovBoost;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        village.chimneyTopPos.x + THREE.MathUtils.lerp(6.4, 3.3, camEase),
        baseY + THREE.MathUtils.lerp(13.4, 13.6, camEase),
        village.chimneyTopPos.z + THREE.MathUtils.lerp(5.8, 3.6, camEase),
      );
      _camCurrentLook.set(
        village.chimneyTopPos.x + THREE.MathUtils.lerp(0.8, 0.1, camEase),
        baseY + THREE.MathUtils.lerp(10.1, 9.9, camEase),
        village.chimneyTopPos.z,
      );
      this.camera.lookAt(_camCurrentLook);
    } else if (t < ACT_3) {
      // ===== ACT 2 (4.6s): Spacious Warehouse Interior -> Fox Walks Cleanly Around Crates -> Braces Paw on Crate Corner & Peeks! =====
      this.cutsceneShotIndex = 2;
      this.cutsceneCaption = 'Внутри склада Лис осторожно обходит ящики и выглядывает из-за угла…';
      const p = THREE.MathUtils.clamp((t - ACT_2) / (ACT_3 - ACT_2), 0, 1);
      const camEase = THREE.MathUtils.smoothstep(p, 0, 1);

      if (!this.cutscenePlayedCues.has(2)) {
        this.cutscenePlayedCues.add(2);
        this.audio.playSpyTick();
        this.triggerComicCallout('КРАДЁТСЯ!', 'gold', 74, 22, 6, 1.8, true);
      }

      village.spyRope.visible = true;
      village.chimneyRopeKnot.visible = true;
      village.tableSack.visible = true;
      this.fox.root.visible = true;
      this.fox.giftSack.visible = false;

      const wps = village.crateWaypoints;
      const moveP = THREE.MathUtils.smoothstep(p, 0.1, 0.7);
      const peekLean = THREE.MathUtils.smoothstep(p, 0.7, 0.94);
      const segTotal = wps.length - 1;
      const scaled = moveP * segTotal;
      const segIdx = Math.min(segTotal - 1, Math.floor(scaled));
      const localT = scaled - segIdx;
      const wpA = wps[segIdx];
      const wpB = wps[segIdx + 1];

      const fx = THREE.MathUtils.lerp(wpA.x, wpB.x, localT) + peekLean * 0.42;
      const fz = THREE.MathUtils.lerp(wpA.z, wpB.z, localT) - peekLean * 0.18;
      const dirX = wpB.x - wpA.x;
      const dirZ = wpB.z - wpA.z;
      const walkYaw = Math.atan2(-dirX, -dirZ);
      const peekYaw = Math.atan2(
        -(village.tableSackPos.x - fx),
        -(village.tableSackPos.z - fz),
      );

      this.fox.root.position.set(fx, baseY + 0.36, fz);
      const isSneaking = p > 0.1 && p < 0.7;
      const sneak = isSneaking ? Math.sin(t * 9.5) : 0;
      const targetYaw = peekLean > 0.05 ? peekYaw : walkYaw;
      this.blendFoxPose(
        {
          rootYaw: targetYaw,
          bodyY: Math.abs(sneak) * 0.05,
          bodyRotX: -0.22 + peekLean * 0.06,
          bodyRotZ: -peekLean * 0.24,
          headRotX: 0.14,
          headRotY: peekLean > 0.1 ? -0.12 : Math.sin(t * 3.8) * 0.34,
          leftLegX: sneak * 0.46,
          rightLegX: -sneak * 0.46,
          // Left paw held ready in front; right paw reaches forward to brace against the wooden crate corner during peek!
          leftArmX: 0.74 - sneak * 0.24,
          leftArmY: 0,
          leftArmZ: 0.18,
          rightArmX: THREE.MathUtils.lerp(0.74 + sneak * 0.24, 1.38, peekLean),
          rightArmY: peekLean * 0.22,
          rightArmZ: THREE.MathUtils.lerp(-0.18, 0.38, peekLean),
          tailX: -0.1,
          tailY: Math.sin(t * 6.5) * 0.32,
        },
        dt,
        13,
      );

      this.camera.fov = 46 + portraitFovBoost;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        village.workshopPos.x + THREE.MathUtils.lerp(0.8, 1.9, camEase),
        baseY + THREE.MathUtils.lerp(2.75, 2.3, camEase),
        village.workshopPos.z + THREE.MathUtils.lerp(4.9, 3.8, camEase),
      );
      _camCurrentLook.set(
        THREE.MathUtils.lerp(fx + 0.6, village.workshopPos.x + 1.2, camEase * 0.68),
        baseY + 1.65,
        THREE.MathUtils.lerp(fz, village.tableSackPos.z, camEase * 0.55),
      );
      this.camera.lookAt(_camCurrentLook);
    } else if (t < ACT_4) {
      // ===== ACT 3 (4.6s): AUTHENTIC GREEN MILITARY NIGHT-VISION GOGGLES (ПНВ) — GREEN-PHOSPHOR SCAN & TARGET LOCK! =====
      this.cutsceneShotIndex = 3;
      this.cutsceneSpyHudActive = true;
      const p = THREE.MathUtils.clamp((t - ACT_3) / (ACT_4 - ACT_3), 0, 1);
      const locked = p >= 0.56;
      this.cutsceneSpyLocked = locked;
      this.cutsceneCaption = locked
        ? 'ПНВ: ЦЕЛЬ ВЫБРАНА — МЕШОК С ПОДАРКАМИ!'
        : 'ПНВ АКТИВЕН… СКАНИРОВАНИЕ ТЕМНОТЫ СКЛАДА…';

      if (!this.cutscenePlayedCues.has(3)) {
        this.cutscenePlayedCues.add(3);
        this.audio.playSpyTick();
        this.comicCallout = null;
        this.comicCalloutTimer = 0;
      }
      if (locked && !this.cutscenePlayedCues.has(31)) {
        this.cutscenePlayedCues.add(31);
        this.audio.playTargetLock();
      }

      // Authentic green-phosphor Night Vision illumination: dim green ambient silhouette + bright glowing Gift Sack!
      this.hemiLight.color.setHex(0x28ff60);
      this.hemiLight.intensity = 0.28;
      this.keyLight.intensity = 0.04;
      this.rimLight.intensity = 0.06;
      this.scene.environmentIntensity = 0.05;
      village.workshopLight.color.setHex(0x22e854);
      village.workshopLight.intensity = 2.4;
      village.porchLight.intensity = 0.08;
      village.tableSpotLight.color.setHex(0x9cffb2);
      village.tableSpotLight.intensity = 15.5;
      village.sackMat.emissiveIntensity = 1.65;

      village.tableSack.visible = true;
      this.fox.root.visible = false;

      const zoomEase = THREE.MathUtils.smoothstep(p, 0.08, 0.78);
      this.camera.fov = THREE.MathUtils.lerp(44 + portraitFovBoost * 0.6, 26 + portraitFovBoost * 0.4, zoomEase);
      this.camera.updateProjectionMatrix();
      const scanJitterX = locked ? 0 : Math.sin(t * 3.0) * 0.14;
      const scanJitterY = locked ? 0 : Math.cos(t * 2.5) * 0.07;
      this.camera.position.set(
        village.workshopPos.x - 0.35 + zoomEase * 1.2,
        baseY + 2.02,
        village.workshopPos.z + 0.55 - zoomEase * 0.78,
      );
      _camCurrentLook.set(
        village.tableSackPos.x + scanJitterX,
        baseY + village.tableSackPos.y + 0.12 + scanJitterY,
        village.tableSackPos.z,
      );
      this.camera.lookAt(_camCurrentLook);
    } else if (t < ACT_5) {
      // ===== ACT 4 (5.6s): Climbs Out Chimney -> Hops Over Ridge -> Slides Down Snowy Roof -> High Leap Over Fence -> Road! =====
      this.cutsceneShotIndex = 4;
      const p = THREE.MathUtils.clamp((t - ACT_4) / (ACT_5 - ACT_4), 0, 1);
      const camEase = THREE.MathUtils.smoothstep(p, 0, 1);
      this.cutsceneAlarmActive = p >= 0.70;

      const roadLandZ = village.workshopPos.z + 3.6;
      const sample = evaluateFoxRoofEscapeArc(
        p,
        village.workshopPos.x,
        village.workshopPos.z,
        -4.8,
        -4.8,
        this.groundYAtZ(roadLandZ) - baseY,
      );

      if (sample.phase === 'chimney_exit') {
        this.cutsceneCaption = 'Добыча в лапах! Лис выбирается обратно по тросу из трубы…';
      } else if (sample.phase === 'roof_hop' || sample.phase === 'roof_slide') {
        this.cutsceneCaption = 'Лис катится вниз по заснеженной крыше склада!';
      } else {
        this.cutsceneCaption = 'СРАБОТАЛА СИГНАЛИЗАЦИЯ! Лис перепрыгивает забор на дорогу!';
      }

      if (!this.cutscenePlayedCues.has(4)) {
        this.cutscenePlayedCues.add(4);
        this.audio.playGiftGrab();
      }
      if (sample.phase === 'roof_slide' && !this.cutscenePlayedCues.has(40)) {
        this.cutscenePlayedCues.add(40);
        this.audio.playSlide();
      }
      if (this.cutsceneAlarmActive && !this.cutscenePlayedCues.has(41)) {
        this.cutscenePlayedCues.add(41);
        this.audio.playAlarmSiren();
        this.triggerComicCallout('ТРЕВОГА!!', 'red', 76, 23, 8, 2.0, false);
      }

      village.tableSack.visible = false;
      village.spyRope.visible = p < 0.6;
      village.chimneyRopeKnot.visible = true;
      this.fox.root.visible = true;
      this.fox.giftSack.visible = true;
      this.fox.giftSack.scale.setScalar(1);

      const worldY =
        sample.phase === 'road_sprint'
          ? this.groundYAtZ(sample.z)
          : Math.max(this.groundYAtZ(sample.z), baseY + sample.y);
      this.fox.root.position.set(sample.x, worldY, sample.z);

      if (sample.phase === 'chimney_exit') {
        const climbWave = Math.sin(t * 15);
        this.blendFoxPose(
          {
            rootYaw: sample.yaw,
            bodyY: 0,
            bodyRotX: -0.12,
            bodyRotZ: climbWave * 0.05,
            headRotX: 0.14,
            headRotY: 0,
            leftArmX: 1.95 + climbWave * 0.25,
            leftArmY: 0,
            leftArmZ: 0.32,
            rightArmX: 1.95 - climbWave * 0.25,
            rightArmY: 0,
            rightArmZ: -0.32,
            leftLegX: climbWave * 0.5,
            rightLegX: -climbWave * 0.5,
            tailX: 0.1,
            tailY: Math.sin(t * 11) * 0.35,
          },
          dt,
          16,
        );
      } else if (sample.phase === 'roof_hop') {
        this.blendFoxPose(
          {
            rootYaw: sample.yaw,
            bodyY: 0,
            bodyRotX: -0.2,
            bodyRotZ: 0.06,
            headRotX: 0.06,
            headRotY: 0,
            leftArmX: 1.78,
            leftArmY: 0,
            leftArmZ: 0.36,
            rightArmX: 1.78,
            rightArmY: 0,
            rightArmZ: -0.36,
            leftLegX: 0.72,
            rightLegX: -0.55,
            tailX: 0.32,
            tailY: Math.sin(t * 12) * 0.25,
          },
          dt,
          16,
        );
      } else if (sample.phase === 'roof_slide') {
        // Dynamic snowy roof-slide leaning back along the pitched roof with snowy boot spray!
        this.blendFoxPose(
          {
            rootYaw: sample.yaw,
            bodyY: -0.06,
            bodyRotX: 0.24,
            bodyRotZ: 0.16,
            headRotX: -0.18,
            headRotY: -0.12,
            // Left paw grips gift sack shoulder strap while right paw sweeps out for roof-slide balance!
            leftArmX: 1.75,
            leftArmY: 0,
            leftArmZ: 0.36,
            rightArmX: 1.15,
            rightArmY: 0,
            rightArmZ: 0.62,
            leftLegX: 0.68,
            rightLegX: -0.32,
            tailX: 0.36,
            tailY: Math.sin(t * 14) * 0.32,
          },
          dt,
          15,
        );
        if (Math.random() < 0.65) {
          this.emitParticles(
            2,
            sample.x,
            worldY + 0.12,
            sample.z,
            0.45,
            0.18,
            0.35,
            0.9,
            2.6,
            0.45,
            0.9,
            0.22,
            0.45,
            6.5,
            0.94,
            0.97,
            1.0,
          );
        }
      } else if (sample.phase === 'fence_leap') {
        // High soaring parkour jump OVER the East security fence onto the main highway!
        this.blendFoxPose(
          {
            rootYaw: sample.yaw,
            bodyY: 0,
            bodyRotX: -0.24,
            bodyRotZ: -0.06,
            headRotX: 0.1,
            headRotY: 0,
            leftArmX: 1.8,
            leftArmY: 0,
            leftArmZ: 0.36,
            rightArmX: 1.8,
            rightArmY: 0,
            rightArmZ: -0.36,
            leftLegX: 0.85,
            rightLegX: -0.62,
            tailX: 0.42,
            tailY: Math.sin(t * 15) * 0.2,
          },
          dt,
          15,
        );
      } else {
        // Cushioned road landing smoothly blending into full sprint down the highway!
        const fs = Math.sin(t * 19);
        this.blendFoxPose(
          {
            rootYaw: sample.yaw,
            bodyY: Math.abs(Math.cos(t * 19)) * 0.14,
            bodyRotX: -0.18,
            bodyRotZ: 0,
            headRotX: 0.08,
            headRotY: 0,
            leftArmX: 1.75 + fs * 0.08,
            leftArmY: 0,
            leftArmZ: 0.36,
            rightArmX: 1.75 - fs * 0.08,
            rightArmY: 0,
            rightArmZ: -0.36,
            leftLegX: fs * 1.05,
            rightLegX: -fs * 1.05,
            tailX: -0.12,
            tailY: Math.sin(t * 13) * 0.45,
          },
          dt,
          16,
        );
      }

      // Exterior tracking pan keeping Fox clearly framed across chimney exit -> snowy roof slide -> high leap over fence -> highway!
      this.camera.fov = 47 + portraitFovBoost;
      this.camera.updateProjectionMatrix();
      const alarmShake = this.cutsceneAlarmActive ? (Math.random() - 0.5) * 0.08 : 0;
      this.camera.position.set(
        THREE.MathUtils.lerp(-9.6, 2.2, camEase) + alarmShake,
        baseY + THREE.MathUtils.lerp(11.6, 5.6, camEase) + alarmShake,
        THREE.MathUtils.lerp(-4.2, 4.8, camEase),
      );
      _camCurrentLook.set(
        THREE.MathUtils.lerp(sample.x, sample.x * 0.85, 0.5),
        worldY + 1.05,
        sample.z,
      );
      this.camera.lookAt(_camCurrentLook);
    } else if (t < ACT_6) {
      // ===== ACT 5 (4.0s): Sleeping Santa Jolts Awake -> Pause -> Whip-Zoom EXTREME CLOSE-UP Angry Grimace! =====
      this.cutsceneShotIndex = 5;
      this.cutsceneAlarmActive = true;
      const p = THREE.MathUtils.clamp((t - ACT_5) / (ACT_6 - ACT_5), 0, 1);
      const wokeUp = p >= 0.38;
      this.cutsceneCaption = wokeUp
        ? 'Дед Мороз в ярости! «Ах ты хитрый Лис — ПОДАРКИ НЕ ОТДАМ!»'
        : 'Вой сирены будит Деда Мороза в кабинке охраны…';

      if (wokeUp && !this.cutscenePlayedCues.has(5)) {
        this.cutscenePlayedCues.add(5);
        this.audio.playCutsceneSting();
        this.triggerComicCallout('ГРРР!!', 'red', 24, 24, -10, 1.8, true);
      }

      village.sleepZzzGroup.visible = !wokeUp;
      village.sleepZzzGroup.position.y = 2.42 + Math.sin(t * 4) * 0.12;
      this.santa.angryFaceGroup.visible = wokeUp;

      const bx = village.guardBoothPos.x;
      const bz = village.guardBoothPos.z + 0.15;
      this.santa.root.position.set(bx, baseY + 0.22, bz);

      if (!wokeUp) {
        this.blendSantaPose(
          {
            rootYaw: Math.PI,
            bodyY: Math.sin(t * 2.4) * 0.03,
            bodyRotX: -0.14,
            bodyRotZ: 0.12,
            headRotX: -0.24,
            headRotY: 0,
            headRotZ: 0.12,
            leftArmX: 0.2,
            leftArmZ: -0.05,
            rightArmX: 0.2,
            rightArmZ: 0.05,
            leftLegX: 0,
            rightLegX: 0,
          },
          dt,
          12,
        );
      } else {
        const jolt = THREE.MathUtils.smoothstep(p, 0.38, 0.56);
        this.blendSantaPose(
          {
            rootYaw: Math.PI,
            bodyY: Math.sin(jolt * Math.PI) * 0.24,
            bodyRotX: 0.04 * jolt,
            bodyRotZ: 0,
            headRotX: 0.04,
            headRotY: Math.sin(t * 24) * 0.035,
            headRotZ: 0,
            leftArmX: 1.35 * jolt,
            leftArmZ: -0.18,
            rightArmX: 1.35 * jolt,
            rightArmZ: 0.18,
            leftLegX: 0,
            rightLegX: 0,
          },
          dt,
          16,
        );
      }

      const zoomP = THREE.MathUtils.smoothstep(p, 0.38, 0.68);
      const rageShakeX = wokeUp ? (Math.random() - 0.5) * 0.07 : 0;
      const rageShakeY = wokeUp ? (Math.random() - 0.5) * 0.055 : 0;
      this.camera.fov = THREE.MathUtils.lerp(44 + portraitFovBoost * 0.5, 32 + portraitFovBoost * 0.35, zoomP);
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        bx + THREE.MathUtils.lerp(1.5, 0.0, zoomP) + rageShakeX,
        baseY + THREE.MathUtils.lerp(2.28, 2.24, zoomP) + rageShakeY,
        bz + THREE.MathUtils.lerp(4.8, 1.76, zoomP),
      );
      _camCurrentLook.set(bx, baseY + 2.22, bz);
      this.camera.lookAt(_camCurrentLook);
    } else {
      // ===== ACT 6 (4.0s): SNORRICAM FACE-LOCKED SPRINT -> SEAMLESS WHIP BEHIND SANTA INTO LIVE CHASE! =====
      this.cutsceneShotIndex = 6;
      this.cutsceneAlarmActive = false;
      const p = THREE.MathUtils.clamp((t - ACT_6) / (TOTAL - ACT_6), 0, 1);
      const isSnorriPhase = p < 0.48;
      this.cutsceneSnorriActive = isSnorriPhase;
      this.cutsceneCaption = isSnorriPhase
        ? 'ДЕД МОРОЗ СРЫВАЕТСЯ В ПОГОНЮ!'
        : 'ВПЕРЁД! ДОГОНИ ЛИСА И ВЕРНИ ПОДАРКИ!';

      if (!this.cutscenePlayedCues.has(6)) {
        this.cutscenePlayedCues.add(6);
        this.audio.playCutsceneSwoosh();
        this.triggerComicCallout('В ПОГОНЮ!!', 'gold', 50, 22, -6, 1.6, true);
      }

      if (p >= 0.42) {
        village.root.visible = false;
        for (const w of this.walls) w.mesh.visible = true;
        for (const tn of this.tunnels) tn.mesh.visible = true;
      }

      const sprintSpeed = 20.5;
      if (this.snowTrackMat.map) this.snowTrackMat.map.offset.y += sprintSpeed * dt * 0.1;
      if (this.snowTrackMat.bumpMap) this.snowTrackMat.bumpMap.offset.y += sprintSpeed * dt * 0.1;

      this.stridePhase += (sprintSpeed * dt) / 1.35;
      this.foxStridePhase += (sprintSpeed * dt) / 1.1;
      const s = Math.sin(this.stridePhase);
      const gySanta = this.groundYAtZ(0);

      this.santa.angryFaceGroup.visible = true;
      this.santa.root.position.set(0, gySanta, 0);
      this.blendSantaPose(
        {
          rootYaw: 0,
          bodyY: Math.abs(Math.cos(this.stridePhase)) * 0.16,
          bodyRotX: -0.18,
          bodyRotZ: s * 0.08,
          headRotX: 0.08,
          headRotY: 0,
          headRotZ: -s * 0.05,
          leftLegX: s * 1.05,
          rightLegX: -s * 1.05,
          leftArmX: -s * 0.92 + 0.24,
          leftArmZ: -0.05,
          rightArmX: s * 0.92 + 0.24,
          rightArmZ: 0.05,
        },
        dt,
        18,
      );
      this.santa.hatPom.position.y = 0.13 + Math.abs(s) * 0.08;

      const foxZ = THREE.MathUtils.lerp(-12.5, -15.0, p);
      const foxGy = this.groundYAtZ(foxZ);
      this.fox.root.visible = true;
      this.fox.giftSack.visible = true;
      this.fox.root.position.set(0, foxGy, foxZ);
      const fs = Math.sin(this.foxStridePhase);
      this.blendFoxPose(
        {
          rootYaw: 0,
          bodyY: Math.abs(Math.cos(this.foxStridePhase)) * 0.16,
          bodyRotX: -0.18,
          bodyRotZ: 0,
          headRotX: 0.08,
          headRotY: 0,
          leftLegX: fs * 1.05,
          rightLegX: -fs * 1.05,
          leftArmX: 1.75 + fs * 0.08,
          leftArmY: 0,
          leftArmZ: 0.36,
          rightArmX: 1.75 - fs * 0.08,
          rightArmY: 0,
          rightArmZ: -0.36,
          tailX: -0.14,
          tailY: Math.sin(this.foxStridePhase * 0.9) * 0.48,
        },
        dt,
        18,
      );

      this.santa.root.updateMatrixWorld(true);
      this.santa.head.getWorldPosition(_headWorldPos);

      if (isSnorriPhase) {
        const shakeX = (Math.random() - 0.5) * 0.085;
        const shakeY = (Math.random() - 0.5) * 0.075;
        this.camera.fov = 52 + portraitFovBoost * 0.5;
        this.camera.updateProjectionMatrix();
        this.camera.position.set(
          _headWorldPos.x + shakeX,
          _headWorldPos.y + 0.24 + shakeY,
          _headWorldPos.z - 1.58,
        );
        _camCurrentLook.set(_headWorldPos.x, _headWorldPos.y + 0.25, _headWorldPos.z);
        this.camera.lookAt(_camCurrentLook);
        this.camera.rotation.z += Math.sin(this.stridePhase) * 0.065;
      } else {
        const whipP = THREE.MathUtils.clamp((p - 0.48) / 0.52, 0, 1);
        const ease = whipP * whipP * (3 - 2 * whipP);
        const arcAngle = THREE.MathUtils.lerp(Math.PI, 0, ease);
        const portraitPullback = this.getViewportAspect() < 0.78 ? 3.35 : 0;
        const radius = THREE.MathUtils.lerp(2.2, 8.45 + portraitPullback, ease);

        const rect = this.container.getBoundingClientRect();
        const gameplayFov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
        this.camera.fov = THREE.MathUtils.lerp(56 + portraitFovBoost * 0.4, gameplayFov, ease);
        this.camera.updateProjectionMatrix();

        this.camera.position.set(
          Math.sin(arcAngle) * radius * 0.72,
          gySanta + THREE.MathUtils.lerp(2.15, 4.75 + portraitPullback * 0.37, ease),
          Math.cos(arcAngle) * radius,
        );
        _camCurrentLook.set(
          0,
          gySanta + THREE.MathUtils.lerp(1.75, 1.62, ease),
          THREE.MathUtils.lerp(-0.5, -14.5, ease),
        );
        this.camera.lookAt(_camCurrentLook);
      }
    }

    this.hudEmitAccum += dt;
    this.emitHud(false);
  }

  private updateTitleScene(dt: number): void {
    this.santa.body.position.y = Math.sin(this.totalTime * 2.4) * 0.035;
    this.santa.body.rotation.set(0, 0, 0);
    this.santa.head.rotation.set(0, 0, 0);
    this.santa.leftArm.rotation.set(0.12 + Math.sin(this.totalTime * 2.0) * 0.08, 0, -0.06);
    this.santa.rightArm.rotation.set(0.12 - Math.sin(this.totalTime * 2.0) * 0.08, 0, 0.06);
    this.santa.leftLeg.rotation.set(0, 0, 0);
    this.santa.rightLeg.rotation.set(0, 0, 0);
    this.santa.hatPom.position.y = 0.13 + Math.sin(this.totalTime * 3.1) * 0.025;

    this.fox.body.position.y = Math.abs(Math.sin(this.totalTime * 5.2)) * 0.14;
    this.fox.body.rotation.set(0, 0, 0);
    this.fox.tail.rotation.y = Math.sin(this.totalTime * 7.5) * 0.42;
    this.fox.head.rotation.set(0, Math.sin(this.totalTime * 1.9) * 0.35, 0);
    this.fox.scarfTail.rotation.y = Math.sin(this.totalTime * 6.0) * 0.28;
    this.fox.leftArm.rotation.set(1.75, 0, 0.36);
    this.fox.rightArm.rotation.set(1.75, 0, -0.36);
    this.fox.leftLeg.rotation.set(0, 0, 0);
    this.fox.rightLeg.rotation.set(0, 0, 0);
    this.fox.giftSack.position.y = 0.42 + Math.abs(Math.sin(this.totalTime * 5.2)) * 0.035;

    for (const c of this.coins) {
      const gy = this.groundYAtZ(c.item.z);
      c.mesh.rotation.y += dt * 2.5;
      c.mesh.position.y = gy + c.item.y + Math.sin(this.totalTime * 3.5 + c.item.id) * 0.1;
    }

    const isPortrait = this.getViewportAspect() < 0.78;
    const swayX = Math.sin(this.totalTime * 0.45) * 0.75 + this.pointerParallaxX * 0.55;
    const swayY = Math.cos(this.totalTime * 0.35) * 0.16 - this.pointerParallaxY * 0.25;
    _camTargetPos.set(
      (isPortrait ? 4.3 : 3.4) + swayX,
      (isPortrait ? 3.85 : 3.3) + swayY,
      isPortrait ? 9.4 : 6.4,
    );
    _camTargetLook.set(-0.25, 1.75, -3.8);

    const alpha = 1 - Math.exp(-4.5 * dt);
    this.camera.position.lerp(_camTargetPos, alpha);
    _camCurrentLook.lerp(_camTargetLook, alpha);
    this.camera.lookAt(_camCurrentLook);
  }

  private stepTimeRewind(rawDt: number): void {
    // Drain superpower gauge continuously while reversing time
    this.run.rewindEnergy = Math.max(0, this.run.rewindEnergy - REWIND_DRAIN_PER_SEC * rawDt);

    if (this.run.rewindEnergy <= 0.002 || this.rewindHistory.length <= 1) {
      this.stopRewind();
      return;
    }

    // Play recorded history smoothly backward at ~1.35x speed!
    this.rewindPlaybackAccum += rawDt * 1.35;
    while (
      this.rewindPlaybackAccum >= REWIND_SAMPLE_INTERVAL &&
      this.rewindHistory.length > 1
    ) {
      this.rewindPlaybackAccum -= REWIND_SAMPLE_INTERVAL;
      const snap = this.rewindHistory.pop();
      if (snap) {
        this.rewindSnapshotsPopped += 1;
        this.applyTimeSnapshot(snap, this.run.rewindEnergy);
      }
    }

    // Visually pose Santa & Fox running in reverse during rewind!
    const gy = this.groundYAtZ(0);
    this.santa.root.position.set(this.player.x, gy, 0);
    this.santa.root.rotation.set(this.pitchAtZ(0), 0, 0);
    const s = Math.sin(this.stridePhase);
    this.santa.body.position.y = this.player.y + Math.abs(Math.cos(this.stridePhase)) * 0.12;
    this.santa.body.rotation.set(-0.14, 0, this.player.wallRunSide * 1.15);
    this.santa.leftLeg.rotation.x = s * 0.9;
    this.santa.rightLeg.rotation.x = -s * 0.9;
    this.santa.leftArm.rotation.set(-s * 0.78 + 0.18, 0, -0.06);
    this.santa.rightArm.rotation.set(s * 0.78 + 0.18, 0, 0.06);

    const foxGy = this.groundYAtZ(this.run.foxZ);
    this.fox.root.position.set(this.foxCurrentX, foxGy, this.run.foxZ);
    this.fox.root.rotation.set(this.pitchAtZ(this.run.foxZ), 0, 0);
    const fs = Math.sin(this.foxStridePhase);
    this.fox.leftLeg.rotation.x = fs * 1.0;
    this.fox.rightLeg.rotation.x = -fs * 1.0;
    this.fox.leftArm.rotation.set(1.75 + fs * 0.08, 0, 0.36);
    this.fox.rightArm.rotation.set(1.75 - fs * 0.08, 0, -0.36);
    this.fox.giftSack.position.y = 0.42 + Math.abs(fs) * 0.05;
    this.fox.giftSack.rotation.z = fs * 0.05;
    this.fox.tail.rotation.y = Math.sin(this.foxStridePhase * 0.9) * 0.45;

    this.shaderUniforms.uSpeedIntensity.value *= 1 - Math.min(1, rawDt * 8);
    this.updateCameraRig(rawDt);

    this.hudEmitAccum += rawDt;
    this.emitHud(false);
  }

  private beginDefeatFoxEscape(delaySeconds = 1.45): void {
    this.lastLifeFreezeActive = false;
    this.lastLifeFreezeTimer = 0;
    this.clearAllRewindInput();
    this.run.outcome = 'defeat';
    this.defeatDelayTimer = delaySeconds;
    this.player.fallingIntoAbyss = false;
    this.player.wallRunSide = 0;
    this.player.wallRunKind = null;
    this.fox.root.visible = true;
    this.audio.playDefeat();
    this.triggerComicCallout('ЛИС УБЕГАЕТ!', 'red', 16, 20, -4, 1.1, true);
    this.emitHud(true);
  }

  private animateDefeatFoxEscape(dt: number): void {
    // Santa slumps forward defeated on the snowy road
    const santaGy = this.groundYAtZ(0);
    this.santa.angryFaceGroup.visible = false;
    this.santa.root.position.set(this.player.x, santaGy, 0);
    this.santa.root.rotation.set(this.pitchAtZ(0), 0, 0);
    this.blendSantaPose(
      {
        bodyY: Math.max(0, this.player.y * 0.5) - 0.14,
        bodyRotX: -0.36,
        bodyRotZ: 0.04,
        headRotX: -0.26,
        leftLegX: -0.25,
        rightLegX: 0.28,
        leftArmX: 0.35,
        leftArmZ: -0.14,
        rightArmX: 0.35,
        rightArmZ: 0.14,
      },
      dt,
      9,
    );

    // Fox visibly accelerates and sprints away down the snowy road with the stolen gift sack!
    this.run.foxZ -= dt * 19.5;
    this.foxCurrentX = dampValue(this.foxCurrentX, 0, 4.5, dt);
    this.foxStridePhase += dt * 16.5;
    const foxGy = this.groundYAtZ(this.run.foxZ);
    const gapArcY = computeFoxGapArcY(this.run.foxZ, this.gapZonesScratch);
    const fs = Math.sin(this.foxStridePhase);
    this.fox.root.visible = true;
    this.fox.root.position.set(this.foxCurrentX, foxGy, this.run.foxZ);
    this.fox.root.rotation.set(this.pitchAtZ(this.run.foxZ), 0, 0);
    this.blendFoxPose(
      {
        bodyY: gapArcY + Math.abs(Math.cos(this.foxStridePhase)) * 0.22,
        bodyRotX: -0.22,
        bodyRotY: 0,
        headRotX: 0.08,
        headRotY: Math.sin(this.totalTime * 6) * 0.16,
        leftLegX: fs * 1.18,
        rightLegX: -fs * 1.18,
        leftArmX: 1.75 + fs * 0.08,
        leftArmZ: 0.36,
        rightArmX: 1.75 - fs * 0.08,
        rightArmZ: -0.36,
        tailY: Math.sin(this.foxStridePhase * 1.1) * 0.55,
      },
      dt,
      18,
    );
    this.fox.giftSack.visible = true;
    this.fox.giftSack.position.y = 0.42 + Math.abs(fs) * 0.06;

    // Kick up snowy escape puffs behind fleeing Fox
    this.foxPuffTimer -= dt;
    if (this.foxPuffTimer <= 0 && this.run.foxZ > -95) {
      this.foxPuffTimer = 0.055;
      this.emitParticles(
        3,
        this.foxCurrentX,
        foxGy + 0.16,
        this.run.foxZ + 0.65,
        0.35,
        0.12,
        0.25,
        0.7,
        1.9,
        0.65,
        1.1,
        0.24,
        0.46,
        3.8,
        0.94,
        0.97,
        1.0,
      );
    }

    // Camera watches defeated Santa in the foreground while Fox rockets away down the track!
    const alpha = 1 - Math.exp(-5.0 * dt);
    _camTargetPos.set(this.player.x * 0.65, santaGy + 3.65, 7.2);
    _camTargetLook.set(
      this.foxCurrentX * 0.5 + this.player.x * 0.5,
      Math.max(santaGy, foxGy) + 1.45,
      Math.max(-42, this.run.foxZ),
    );
    this.camera.position.lerp(_camTargetPos, alpha);
    _camCurrentLook.lerp(_camTargetLook, alpha);
    this.camera.lookAt(_camCurrentLook);
  }

  private handleFatalHitWithFreeze(): void {
    const canOffer = shouldOfferLastLifeRewind(
      this.run.rewindEnergy,
      this.emergencyRewindUsed,
      this.rewindHistory.length,
    );

    if (!canOffer) {
      // Rewind is exhausted & no emergency charge remains -> immediate defeat and Fox escapes!
      this.beginDefeatFoxEscape(1.45);
      return;
    }

    // One-time emergency Time Rewind charge ONLY if player has never used rewind on this run
    if (!this.emergencyRewindUsed && this.run.rewindEnergy < REWIND_MIN_ACTIVATION) {
      this.run.rewindEnergy = 0.58;
      this.emergencyRewindUsed = true;
    }

    this.lastLifeFreezeActive = true;
    this.lastLifeFreezeTimer = 7.0;
    this.audio.playFreezeImpact();
    this.triggerComicCallout('ВРЕМЯ ЗАСТЫЛО!', 'gold', 16, 20, -4, 0.9, false);
    this.emitHud(true);
  }

  private updatePlayingScene(rawDt: number): void {
    const isSnowball = getStageConfig(this.run.stage).mode === 'snowball';

    // Allow Time Rewind activation while held (never during confirmed defeat after rewind ran out!)
    if (
      this.rewindRequested &&
      !this.isRewinding &&
      (this.run.outcome === 'none' || this.lastLifeFreezeActive)
    ) {
      this.tryBeginRewind();
    }
    if (this.isRewinding) {
      if (isSnowball) {
        const rect = this.container.getBoundingClientRect();
        const baseFov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
        const keepGoing = this.snowballCtrl.stepRewind(
          rawDt,
          this.totalTime,
          this.camera,
          baseFov,
          this.santa,
          this.fox,
        );
        this.hudEmitAccum += rawDt;
        this.emitHud(false);
        if (!keepGoing) {
          this.stopRewind();
        }
        return;
      }
      this.stepTimeRewind(rawDt);
      return;
    }

    // Dramatic Last-Life Freeze-Frame: world physics pause completely while offering Time Rewind rescue!
    if (this.lastLifeFreezeActive) {
      this.lastLifeFreezeTimer -= rawDt;
      if (!isSnowball) {
        const groundHere = this.groundYAtZ(0);
        const freezeAlpha = 1 - Math.exp(-3.5 * rawDt);
        _camTargetPos.set(
          this.player.x * 0.72 + (Math.random() - 0.5) * 0.04,
          groundHere + 3.45 + this.player.y * 0.45 + (Math.random() - 0.5) * 0.03,
          6.1,
        );
        _camTargetLook.set(this.player.x, groundHere + 1.35 + this.player.y * 0.4, -1.5);
        this.camera.position.lerp(_camTargetPos, freezeAlpha);
        _camCurrentLook.lerp(_camTargetLook, freezeAlpha);
        this.camera.lookAt(_camCurrentLook);
      }

      this.hudEmitAccum += rawDt;
      this.emitHud(false);

      if (this.lastLifeFreezeTimer <= 0) {
        this.lastLifeFreezeActive = false;
        this.lastLifeFreezeTimer = 0;
        if (isSnowball) {
          this.snowballCtrl.forceCrashDefeat(this.santa, this.fox);
        } else {
          this.beginDefeatFoxEscape(1.45);
        }
      }
      return;
    }

    if (isSnowball) {
      const rect = this.container.getBoundingClientRect();
      const baseFov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
      const canOfferFreeze = !this.emergencyRewindUsed && this.snowballCtrl.hasRewindHistory();
      this.snowballCtrl.updatePlaying(
        rawDt,
        this.totalTime,
        canOfferFreeze,
        this.camera,
        baseFov,
        this.santa,
        this.fox,
      );
      this.hudEmitAccum += rawDt;
      this.emitHud(false);
      return;
    }

    // Pre-Turbo Catch Mini-Cutscene: Camera sits IN FRONT OF Fox, centers directly on chasing Santa and zooms tightly onto him!
    if (this.foxPanicCutsceneTimer > 0) {
      this.foxPanicCutsceneTimer = Math.max(0, this.foxPanicCutsceneTimer - rawDt);
      const progress = 1 - this.foxPanicCutsceneTimer / 2.45;

      // Pose furious Santa charging straight toward the camera!
      const santaGy = this.groundYAtZ(0);
      this.santa.angryFaceGroup.visible = true;
      this.stridePhase += rawDt * 15.0;
      const ss = Math.sin(this.stridePhase);
      this.santa.root.position.set(this.player.x, santaGy, 0);
      this.santa.root.rotation.set(0, 0, 0);
      this.blendSantaPose(
        {
          bodyY: this.player.y + Math.abs(Math.cos(this.stridePhase)) * 0.16,
          bodyRotX: -0.2,
          bodyRotZ: ss * 0.09,
          headRotX: 0.1,
          leftLegX: ss * 1.12,
          rightLegX: -ss * 1.12,
          leftArmX: -ss * 0.96 + 0.26,
          leftArmZ: -0.1,
          rightArmX: ss * 0.96 + 0.26,
          rightArmZ: 0.1,
        },
        rawDt,
        22,
      );

      // Keep Fox VISIBLE in the foreground edge, sprinting forward while whipping his head back in panic toward Santa!
      const foxSide: -1 | 1 = this.player.x > 0.5 ? -1 : 1;
      const foxShotX = this.player.x + foxSide * 1.18;
      const foxShotZ = -5.2;
      const foxGy = this.groundYAtZ(foxShotZ);
      this.foxStridePhase += rawDt * 15.5;
      const fs = Math.sin(this.foxStridePhase);
      this.fox.root.visible = true;
      this.fox.root.position.set(foxShotX, foxGy, foxShotZ);
      this.fox.root.rotation.set(this.pitchAtZ(foxShotZ), 0, 0);
      this.blendFoxPose(
        {
          bodyY: Math.abs(Math.cos(this.foxStridePhase)) * 0.18,
          bodyRotX: -0.2,
          bodyRotY: foxSide * 0.34,
          headRotX: 0.08,
          headRotY: foxSide * 1.55,
          leftLegX: fs * 1.12,
          rightLegX: -fs * 1.12,
          leftArmX: 1.75 + fs * 0.08,
          leftArmZ: 0.36,
          rightArmX: 1.75 - fs * 0.08,
          rightArmZ: -0.36,
          tailY: Math.sin(this.foxStridePhase * 1.2) * 0.55,
        },
        rawDt,
        20,
      );

      // Camera positioned IN FRONT OF Fox (`camZ < foxShotZ`), centered on chasing Santa and zooming tightly in!
      const isPortrait = this.getViewportAspect() < 0.78;
      const shot = computeFoxCatchZoomCamera(
        progress,
        this.player.x,
        santaGy + this.player.y,
        foxShotX,
        foxGy,
        foxShotZ,
        isPortrait ? 11 : 0,
      );
      const shakeMag = 0.045 + progress * 0.055;
      const shakeX = (Math.random() - 0.5) * shakeMag * 2;
      const shakeY = (Math.random() - 0.5) * shakeMag * 1.6;

      this.camera.fov = shot.fov;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(shot.camX + shakeX, shot.camY + shakeY, shot.camZ);
      _camCurrentLook.set(shot.lookX, shot.lookY, shot.lookZ);
      this.camera.lookAt(_camCurrentLook);
      this.camera.rotation.z += Math.sin(this.totalTime * 28) * (0.025 + progress * 0.03);

      if (this.foxPanicCutsceneTimer < 1.08 && !this.foxPanicMidCueFired) {
        this.foxPanicMidCueFired = true;
        this.foxPanicCaption = '«ОЙ-ОЙ!! ВКЛЮЧАЮ КОРИЧНЕВОЕ ТУРБО!!»';
        this.triggerComicCallout('ТУРБО!!', 'brown', 16, 20, -5, 0.85, true);
      }

      if (this.foxPanicCutsceneTimer <= 0) {
        this.fox.root.visible = true;
        this.fox.head.rotation.set(0, 0, 0);
        this.fox.body.rotation.y = 0;
        this.foxPanicCaption = '';
        this.queuedJump = false;
        this.queuedSlide = false;
        this.run.foxBrownTurboTimer = FOX_BROWN_TURBO_DURATION;
        this.audio.playBrownTurbo();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
        const rect = this.container.getBoundingClientRect();
        const w = rect.width || 1280;
        const h = rect.height || 720;
        const portraitPullback = w / Math.max(1, h) < 0.78 ? 3.35 : 0;
        this.camera.fov = this.computeResponsiveFov(w, h);
        this.camera.updateProjectionMatrix();
        this.camera.position.set(
          this.player.x * 0.6,
          santaGy + 4.75 + portraitPullback * 0.37 + this.player.y * 0.48,
          8.45 + portraitPullback,
        );
        _camCurrentLook.set(this.player.x * 0.36, santaGy + 1.62, -14.5);
        this.camera.lookAt(_camCurrentLook);
        this.triggerComicCallout('ТУРБО ЛИСА ×2!', 'brown', 16, 20, -5, 0.85, false);
        this.emitHud(true);
      } else {
        this.hudEmitAccum += rawDt;
        this.emitHud(false);
      }
      return;
    }

    if (this.run.outcome === 'defeat') {
      this.defeatDelayTimer -= rawDt;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - rawDt * 1.6);
      this.animateDefeatFoxEscape(rawDt);
      if (this.defeatDelayTimer <= 0) {
        this.setPhase('gameover');
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      this.cameraTrauma = Math.max(0, this.cameraTrauma - rawDt * 1.4);
      this.updateHitFlashVisuals();
      this.updateCameraRig(rawDt);
      return;
    }

    // Full-speed dynamic gameplay (wall-run slow-motion removed for crisp responsive momentum!)
    this.timeScale = 1.0;
    const dt = rawDt;

    // 1. Advance Run Distance & Move World Entities FIRST so solid ramp & wall physics
    // match exact rendered Z positions with zero frame-lag!
    const distResult = advanceRunDistance(this.player, this.run, dt);
    if (distResult.triggeredBrownTurbo) {
      // Trigger dramatic reverse-angle zoom mini-cutscene: camera in front of Fox zooming onto furious chasing Santa!
      this.foxPanicCutsceneTimer = 2.45;
      this.foxPanicMidCueFired = false;
      this.foxPanicCaption = 'ДЕД МОРОЗ УЖЕ НА ПЯТКАХ!!';
      this.run.foxBrownTurboTimer = 0; // Restored to full FOX_BROWN_TURBO_DURATION right after the catch mini-cutscene!
      this.audio.playCutsceneSting();
      this.emitHud(true);
      return;
    }

    this.shaderUniforms.uScrollDist.value = this.run.distance;
    const forwardStep = this.run.speed * dt;
    const playerGroundY = this.groundYAtZ(0);

    // Move Santa's night headlamp along the track on Night Stages 3 & 4
    if (this.santaHeadlamp) {
      this.santaHeadlamp.intensity = this.run.isNight ? 16.0 : 0;
      this.santaHeadlamp.position.set(this.player.x, playerGroundY + this.player.y + 2.4, -5.2);
    }

    // Scroll snow track texture smoothly
    if (this.snowTrackMat.map) {
      this.snowTrackMat.map.offset.y += forwardStep * 0.1;
    }
    if (this.snowTrackMat.bumpMap) {
      this.snowTrackMat.bumpMap.offset.y += forwardStep * 0.1;
    }

    // Advance persistent non-vanishing Brown Turbo trail splats stamped along the snowy track!
    for (let i = this.brownSplats.length - 1; i >= 0; i--) {
      const sp = this.brownSplats[i];
      sp.z += forwardStep;
      sp.mesh.position.set(sp.x, this.groundYAtZ(sp.z) + 0.04, sp.z);
      sp.mesh.rotation.x = this.pitchAtZ(sp.z);
      sp.mesh.visible = sp.z <= 26;
      if (sp.z > PRUNE_BEHIND_Z) {
        this.scene.remove(sp.mesh);
        this.brownSplats.splice(i, 1);
      }
    }

    // Recycle all scenic roadside village props & update their heights to match the rolling hills!
    const wrapAhead = -TREE_ROWS * TREE_ROW_SPACING + 20;
    for (const p of this.scenicProps) {
      p.mesh.position.z += forwardStep;
      if (p.mesh.position.z > 28) {
        p.mesh.position.z += wrapAhead - 28;
      }
      p.mesh.position.y = this.groundYAtZ(p.mesh.position.z) + p.baseYOffset;
    }

    // Spawn upcoming spacious 54m track segments
    this.distanceUntilNextSegment -= forwardStep;
    if (this.distanceUntilNextSegment <= 0) {
      this.spawnNextTrackSegment(-194);
      this.distanceUntilNextSegment += SEGMENT_SPACING;
    }

    // Advance Flanking Brick Buildings, Billboards & Giant Snowdrifts (delayed prune for Time Rewind!)
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.zone.z += forwardStep;
      w.mesh.position.z = w.zone.z;
      w.mesh.position.y = this.groundYAtZ(w.zone.z) - 0.5;
      w.mesh.visible = w.zone.z - w.zone.halfLength <= 32;
      if (w.zone.z - w.zone.halfLength > PRUNE_BEHIND_Z) {
        this.scene.remove(w.mesh);
        this.walls.splice(i, 1);
      }
    }

    // Advance Stone Arched Festive Tunnels
    for (let i = this.tunnels.length - 1; i >= 0; i--) {
      const t = this.tunnels[i];
      t.z += forwardStep;
      t.mesh.position.z = t.z;
      t.mesh.position.y = this.groundYAtZ(t.z) - 0.45;
      t.mesh.visible = t.z <= 32;
      if (t.z > PRUNE_BEHIND_Z) {
        this.scene.remove(t.mesh);
        this.tunnels.splice(i, 1);
      }
    }

    // Advance Curved Steel Railway Siding Spurs (GPU hill-bent -> keep y = 0, rotation.x = 0!)
    for (let i = this.spurs.length - 1; i >= 0; i--) {
      const s = this.spurs[i];
      s.z += forwardStep;
      s.mesh.position.set(0, 0, s.z);
      s.mesh.rotation.x = 0;
      s.mesh.visible = s.z <= 46;
      if (s.z > PRUNE_BEHIND_Z + 18) {
        this.scene.remove(s.mesh);
        this.spurs.splice(i, 1);
      }
    }

    // Advance Perpendicular Highways, Railway Crossings & Groomed Ski Trails (GPU hill-bent!)
    for (let i = this.crossings.length - 1; i >= 0; i--) {
      const cr = this.crossings[i];
      cr.zone.z += forwardStep;
      cr.rig.root.position.set(0, 0, cr.zone.z);
      cr.rig.root.rotation.x = 0;
      cr.rig.root.visible = cr.zone.z <= 36;
      if (cr.zone.z > PRUNE_BEHIND_Z) {
        this.scene.remove(cr.rig.root);
        this.crossings.splice(i, 1);
      }
    }

    // Advance Wall-Only Frozen Chasms & compute approaching directional wall hint
    let nextWallHint: -1 | 0 | 1 = 0;
    for (let i = this.gaps.length - 1; i >= 0; i--) {
      const g = this.gaps[i];
      g.zone.z += forwardStep;
      const chord = computeChordSupport(this.run.distance, g.zone.z, g.zone.halfLength, this.hillSign());
      g.mesh.position.z = g.zone.z;
      g.mesh.position.y = chord.y;
      g.mesh.rotation.x = chord.pitch;
      g.mesh.visible = g.zone.z - g.zone.halfLength <= 34;

      if (g.zone.z > -62 && g.zone.z < g.zone.halfLength + 4) {
        nextWallHint = g.zone.requiredWallSide;
        if (!g.announced && g.zone.z > -46) {
          g.announced = true;
          this.triggerComicCallout(
            g.zone.requiredWallSide < 0 ? 'ТОЛЬКО ЛЕВАЯ СТЕНА!' : 'ТОЛЬКО ПРАВАЯ СТЕНА!',
            'cyan',
            g.zone.requiredWallSide < 0 ? 32 : 68,
            27,
            g.zone.requiredWallSide < 0 ? -7 : 7,
            1.4,
            true,
          );
        }
      }

      if (g.zone.z - g.zone.halfLength > PRUNE_BEHIND_Z) {
        this.scene.remove(g.mesh);
        this.gaps.splice(i, 1);
      }
    }
    if (nextWallHint !== this.requiredWallHint) {
      this.requiredWallHint = nextWallHint;
      this.emitHud(true);
    }

    // Ensure zero trees/cabins/fences ever intersect active walls, crossings, spurs, gaps, or tunnels!
    this.updateScenicVisibility();

    // Advance Dynamic Obstacle Trajectories + Knockback Flying Physics + Same-Lane Clearance + Hill Chord Alignment!
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (obs.knocked) {
        obs.box.z += forwardStep * 0.25;
        stepKnockedObstacle(obs.box, obs.knocked, dt);
      } else {
        updateDynamicObstacleMotion(obs.box, forwardStep, dt);
      }
    }
    const obstacleBoxes = this.getActiveObstacleBoxes();
    enforceSameLaneClearance(obstacleBoxes);

    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      const ox = obs.box.currentX ?? laneToX(obs.box.lane);
      if (obs.knocked) {
        const gy = this.groundYAtZ(obs.box.z);
        obs.mesh.position.set(ox, gy + obs.knocked.yOffset, obs.box.z);
        obs.mesh.rotation.x += obs.knocked.rx * dt;
        obs.mesh.rotation.y += obs.knocked.ry * dt;
        obs.mesh.rotation.z += obs.knocked.rz * dt;
        obs.mesh.visible = obs.knocked.life > 0;
        continue;
      }

      const chord = computeChordSupport(this.run.distance, obs.box.z, obs.box.halfLength, this.hillSign());
      if (obs.box.motionMode === 'cross_traffic') {
        const deckLift = obs.box.kind === 'moving_train' ? 0.25 : 0.2;
        obs.mesh.position.set(ox, chord.y + deckLift, obs.box.z);
        obs.mesh.rotation.y = obs.box.yaw ?? 0;
        obs.mesh.rotation.x = 0;
        obs.mesh.rotation.z = -Math.sign(obs.box.crossSpeed ?? 1) * chord.pitch;
      } else {
        obs.mesh.position.set(ox, chord.y, obs.box.z);
        obs.mesh.rotation.y = obs.box.yaw ?? 0;
        obs.mesh.rotation.x = chord.pitch;
        obs.mesh.rotation.z =
          obs.box.kind === 'skier' || obs.box.kind === 'snowboarder'
            ? Math.sin(this.totalTime * 5.2 + obs.box.id) * 0.16
            : 0;
      }
      obs.mesh.visible = !obs.box.hit && obs.box.z - obs.box.halfLength <= 30;

      if (
        obs.box.kind === 'moving_train' &&
        !obs.box.telegraphed &&
        obs.box.z > -82 &&
        obs.box.z < -26
      ) {
        obs.box.telegraphed = true;
        this.audio.playTrainHorn();
      }
    }

    // 2. Step Player Physics (solid curved wooden ramp + double-jump somersault + abyss fall + slow-mo wall-running!)
    const wallZones = this.getActiveWallZones();
    const jumpHeld =
      this.keysHeld.has('ArrowUp') ||
      this.keysHeld.has('KeyW') ||
      this.keysHeld.has('Space');

    // Convenience auto-latch: holding Left/Right while jumping beside a wall seamlessly attaches!
    if (
      this.player.wallRunSide === 0 &&
      !this.player.grounded &&
      this.player.y >= WALL_RUN_MIN_JUMP_Y
    ) {
      if (
        this.player.lane === -1 &&
        (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA'))
      ) {
        if (tryStartWallRun(this.player, -1, wallZones)) {
          this.onWallRunLatched(-1);
        }
      } else if (
        this.player.lane === 1 &&
        (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD'))
      ) {
        if (tryStartWallRun(this.player, 1, wallZones)) {
          this.onWallRunLatched(1);
        }
      }
    }

    const events = stepPlayerPhysics(this.player, {
      dt,
      jumpPressed: this.queuedJump,
      jumpHeld,
      slidePressed: this.queuedSlide,
      walls: wallZones,
      obstacles: obstacleBoxes,
    });
    this.queuedJump = false;
    this.queuedSlide = false;

    if (events.rampLaunched) {
      this.run.score += 45;
      this.run.chaseProgressMeters += 6;
      this.audio.playRampLaunch();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
      this.squashX = 0.78;
      this.squashY = 1.32;
      this.triggerComicCallout('ПОЛЁТ!', 'gold', 50, 26, -6, 1.0, false);
      this.emitParticles(
        18,
        this.player.x,
        playerGroundY + this.player.y,
        -0.15,
        1.4,
        0.9,
        1.0,
        3.2,
        7.8,
        0.45,
        0.95,
        0.3,
        0.55,
        9.0,
        1.0,
        0.86,
        0.26,
      );
      this.emitHud(true);
    }

    if (events.doubleJumped) {
      this.squashX = 0.8;
      this.squashY = 1.28;
      this.audio.playDoubleJumpFlip();
      this.triggerComicCallout('САЛЬТО!', 'cyan', 50, 27, -8, 0.95, false);
      this.emitParticles(
        14,
        this.player.x,
        playerGroundY + this.player.y + 0.5,
        0.1,
        1.1,
        0.7,
        0.8,
        1.6,
        5.0,
        0.5,
        0.95,
        0.25,
        0.5,
        7.5,
        0.35,
        0.95,
        1.0,
      );
    } else if (events.jumped) {
      this.squashX = 0.84;
      this.squashY = 1.22;
      this.audio.playJump();
      this.emitParticles(
        7,
        this.player.x,
        playerGroundY + this.player.y + 0.14,
        0.2,
        0.75,
        0.15,
        0.5,
        1.2,
        3.4,
        0.65,
        1.15,
        0.25,
        0.48,
        8.5,
        0.95,
        0.97,
        1.0,
      );
    }
    if (events.landed) {
      this.squashX = 1.22;
      this.squashY = 0.78;
      this.audio.playLand();
      this.emitParticles(
        8,
        this.player.x,
        playerGroundY + this.player.y + 0.12,
        0.15,
        0.9,
        0.15,
        0.55,
        0.9,
        2.6,
        0.6,
        1.1,
        0.25,
        0.45,
        8.0,
        0.94,
        0.97,
        1.0,
      );
    }
    if (events.startedSlide) {
      this.squashX = 1.18;
      this.squashY = 0.72;
      this.audio.playSlide();
      this.emitParticles(
        6,
        this.player.x,
        playerGroundY + this.player.y + 0.15,
        0.35,
        0.7,
        0.15,
        0.5,
        0.8,
        2.2,
        0.55,
        0.95,
        0.22,
        0.4,
        7.0,
        0.82,
        0.96,
        1.0,
      );
    }
    if (events.exitedWallRun) {
      this.emitHud(true);
    }

    // Update kinetic frost speed-lines shader intensity!
    const targetSpeedFx =
      this.player.boostTimer > 0
        ? 0.92
        : this.player.wallRunSide !== 0
          ? 0.78
          : this.player.iceGlideTimer > 0
            ? 0.65
            : this.player.onRamp || this.player.vy > 10
              ? 0.55
              : 0;
    this.shaderUniforms.uSpeedIntensity.value +=
      (targetSpeedFx - this.shaderUniforms.uSpeedIntensity.value) * (1 - Math.exp(-8 * rawDt));

    // 3. Evaluate Obstacle Interactions (Fallback Crest Ramp Launch, Ice Glide, Hazards) & Delayed Prune
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];

      const interaction = evaluateObstacleInteraction(this.player, obs.box);
      if (interaction === 'ramp_launch') {
        obs.box.hit = true;
        applyRampLaunch(this.player, this.run);
        this.audio.playRampLaunch();
        this.squashX = 0.78;
        this.squashY = 1.32;
        this.emitParticles(
          16,
          this.player.x,
          playerGroundY + this.player.y,
          -0.2,
          1.4,
          0.9,
          1.0,
          3.2,
          7.8,
          0.45,
          0.95,
          0.3,
          0.55,
          9.0,
          1.0,
          0.86,
          0.26,
        );
        this.emitHud(true);
      } else if (interaction === 'ice_glide') {
        obs.box.hit = true;
        applyIceGlide(this.player, this.run);
        this.audio.playIceGlide();
        this.triggerComicCallout('СКОЛЬЗКО!', 'cyan', 36, 29, -5, 0.95, false);
        this.emitParticles(
          14,
          this.player.x,
          playerGroundY + 0.25,
          0.1,
          1.4,
          0.5,
          1.2,
          1.5,
          4.8,
          0.4,
          0.85,
          0.28,
          0.52,
          10.0,
          0.25,
          0.92,
          1.0,
        );
        this.emitHud(true);
      } else if (interaction === 'damage') {
        obs.box.hit = true;
        // Launch struck obstacle dynamically through the air with spin & bounce physics!
        obs.knocked = createObstacleKnockback(obs.box, this.player.x, this.run.speed, this.runRng);
        obs.mesh.visible = true;

        const wasBoosted = this.player.boostTimer > 0;
        const result = applyObstacleHit(this.player, this.run);

        if (wasBoosted) {
          this.audio.playHit(true);
          this.hitstopTimer = 0.04;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
          this.triggerComicCallout('ЩИТ СПАС!', 'cyan', 50, 27, 5, 1.0, false);
          this.emitParticles(
            20,
            this.player.x,
            playerGroundY + 1.2,
            -0.5,
            1.8,
            1.2,
            1.2,
            2.5,
            7.0,
            0.55,
            1.1,
            0.35,
            0.65,
            14,
            0.25,
            0.94,
            1.0,
          );
          this.emitHud(true);
          continue;
        }

        if (result.tookDamage) {
          this.lastHitTimestamp = performance.now();
          this.angryFaceTimer = 1.4;
          this.audio.playHit(false);
          this.hitstopTimer = 0.06;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.82);
          this.squashX = 1.28;
          this.squashY = 0.74;
          this.emitParticles(
            18,
            this.player.x,
            playerGroundY + 1.1,
            -0.4,
            1.5,
            1.1,
            1.0,
            2.5,
            6.8,
            0.5,
            1.0,
            0.3,
            0.6,
            15,
            1.0,
            0.84,
            0.24,
          );

          if (result.defeated) {
            this.handleFatalHitWithFreeze();
            return;
          }
          this.triggerComicCallout('БАМ!!', 'red', 54, 28, 7, 0.95, false);
          this.emitHud(true);
        }
      }

      if (obs.box.z - obs.box.halfLength > PRUNE_BEHIND_Z) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // 3b. Evaluate Wall-Only Frozen Chasm Falls -> REAL Abyss Plunge!
    if (!this.player.fallingIntoAbyss) {
      for (const g of this.gaps) {
        if (evaluateTrackGapCollision(this.player, g.zone)) {
          g.zone.triggered = true;
          this.player.fallingIntoAbyss = true;
          this.player.abyssFallTimer = 0;
          this.player.abyssRecoveryLane = g.zone.requiredWallSide;
          this.player.grounded = false;
          this.player.onRamp = false;
          this.player.vy = -5.8;
          this.audio.playAbyssFall();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);
          this.triggerComicCallout('В ПРОПАСТЬ!!', 'red', 50, 26, -8, 1.25, false);
          this.emitHud(true);
          break;
        }
      }
    } else if (this.player.abyssFallTimer >= 0.48) {
      // Santa has plunged deep into the frozen abyss -> apply heart damage or Last-Life Time Rewind Freeze!
      const result = applyObstacleHit(this.player, this.run);
      this.lastHitTimestamp = performance.now();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.85);
      if (result.defeated) {
        this.handleFatalHitWithFreeze();
        return;
      }
      // Respawn Santa safely up onto the far road edge with brief invulnerability!
      this.player.fallingIntoAbyss = false;
      this.player.abyssFallTimer = 0;
      this.player.lane = this.player.abyssRecoveryLane;
      this.player.x = laneToX(this.player.abyssRecoveryLane);
      this.player.y = 1.8;
      this.player.vy = 10.2;
      this.player.grounded = false;
      this.player.jumpsUsed = 1;
      this.audio.playHit(false);
      this.emitHud(true);
    }

    // 4. Advance & Collect Golden Snowflake Coins + Wall-Run Bonus Coins + Frost Crystals (delayed prune for Time Rewind!)
    let caughtByCoin = false;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.item.z += forwardStep;
      const coinGroundY = this.groundYAtZ(c.item.z);
      const coinX = c.item.customX !== undefined ? c.item.customX : laneToX(c.item.lane);

      c.mesh.position.x = coinX;
      c.mesh.position.z = c.item.z;
      c.mesh.rotation.y += dt * (c.item.isFrostCrystal ? 3.8 : 2.9);
      c.mesh.position.y =
        coinGroundY + c.item.y + Math.sin(this.totalTime * 4.4 + c.item.id) * 0.12;
      c.shadow.position.set(coinX, coinGroundY + 0.024, c.item.z);

      const magnetRadius = this.player.boostTimer > 0 ? 2.8 : 1.65;
      const dx = Math.abs(this.player.x - coinX);
      const dz = Math.abs(c.item.z);
      const dy = Math.abs(this.player.y + 0.95 - c.item.y);

      if (!c.item.collected && dx < magnetRadius && dz < 1.5 && dy < 1.65) {
        c.item.collected = true;
        c.mesh.visible = false;
        c.shadow.visible = false;

        if (c.item.isHeartPickup) {
          const heartRes = applyHeartPickup(this.player, this.run);
          this.audio.playCoin(true);
          this.triggerComicCallout(
            heartRes.healed ? '+1 ЖИЗНЬ!' : 'ПОЛНЫЕ ЖИЗНИ!',
            'red',
            16,
            20,
            -4,
            0.85,
            true,
          );
          this.emitParticles(
            20,
            c.mesh.position.x,
            c.mesh.position.y,
            c.mesh.position.z,
            1.2,
            1.0,
            1.0,
            2.2,
            6.2,
            0.45,
            0.9,
            0.35,
            0.65,
            6,
            1.0,
            0.22,
            0.38,
          );
        } else {
          const pickRes = applyCoinPickup(this.player, this.run, c.item.isFrostCrystal);
          if (pickRes.caughtFox) caughtByCoin = true;

          this.audio.playCoin(Boolean(c.item.isFrostCrystal));
          if (c.item.isFrostCrystal) {
            this.triggerComicCallout('ЛЕДЯНОЙ ЩИТ!', 'cyan', 16, 20, -5, 0.85, false);
            this.emitParticles(
              18,
              c.mesh.position.x,
              c.mesh.position.y,
              c.mesh.position.z,
              1.2,
              1.0,
              1.0,
              2.0,
              6.0,
              0.45,
              0.9,
              0.35,
              0.65,
              6,
              0.2,
              0.95,
              1.0,
            );
          } else {
            if (this.run.combo > 0 && this.run.combo % 10 === 0) {
              this.triggerComicCallout(`КОМБО ×${this.run.combo}!`, 'gold', 16, 20, 4, 0.85, true);
            }
            this.emitParticles(
              7,
              c.mesh.position.x,
              c.mesh.position.y,
              c.mesh.position.z,
              0.7,
              0.6,
              0.6,
              1.8,
              4.5,
              0.35,
              0.65,
              0.22,
              0.42,
              8,
              1.0,
              0.84,
              0.16,
            );
          }
        }
        this.emitHud(true);
      } else {
        const show = !c.item.collected && c.item.z <= 22;
        c.mesh.visible = show;
        c.shadow.visible = show;
      }

      if (c.item.z > PRUNE_BEHIND_Z) {
        this.scene.remove(c.mesh);
        this.scene.remove(c.shadow);
        this.coins.splice(i, 1);
      }
    }

    // 5. Check Chase Victory (Fox Caught in Stage 1 -> Unlock Stage 2 & Play Catch-to-Snowball Cutscene!)
    if (distResult.caughtFox || caughtByCoin) {
      this.stage2Unlocked = true;
      unlockStage2();
      this.bestScore = saveStageBestScore(1, Math.round(this.run.score));
      this.playCatchSnowballCutscene();
      return;
    }

    // 6. Animate Hero Santa & Clever Fox along the Rolling Hills!
    this.animateSanta(dt);
    this.animateFox(dt);
    this.updateHitFlashVisuals();

    // 7. Smooth Hill-Following Camera Rig + Wall-Run Roll + Trauma Shake
    this.cameraTrauma = Math.max(0, this.cameraTrauma - rawDt * 1.9);
    this.updateCameraRig(rawDt);

    // 8. Record Time Rewind Snapshot at 20 Hz
    this.rewindRecordAccum += dt;
    if (this.rewindRecordAccum >= REWIND_SAMPLE_INTERVAL) {
      this.rewindRecordAccum -= REWIND_SAMPLE_INTERVAL;
      this.recordTimeSnapshot();
    }

    this.hudEmitAccum += rawDt;
    this.emitHud(false);
  }

  private updateGameOverScene(dt: number): void {
    const gy = this.groundYAtZ(-2.8);
    if (this.run.outcome === 'victory') {
      this.santa.root.position.set(this.foxCurrentX - 1.15, gy, -2.4);
      this.santa.root.rotation.set(0, Math.PI * 0.72, 0);
      this.santa.body.rotation.set(0, 0, 0);
      this.santa.head.rotation.set(0, 0, 0);
      this.santa.rightArm.rotation.set(2.35 + Math.sin(this.totalTime * 5) * 0.16, 0, 0.28);
      this.santa.leftArm.rotation.set(2.35 - Math.sin(this.totalTime * 5) * 0.16, 0, -0.28);
      this.santa.leftLeg.rotation.set(0, 0, 0);
      this.santa.rightLeg.rotation.set(0, 0, 0);
      this.santa.body.position.y = Math.abs(Math.sin(this.totalTime * 4.5)) * 0.18;

      this.fox.root.position.set(this.foxCurrentX + 0.9, gy, -3.2);
      this.fox.root.rotation.set(0, -Math.PI * 0.75, 0);
      this.fox.body.rotation.set(0, 0, 0);
      this.fox.head.rotation.set(-0.18, 0, 0);
      this.fox.leftArm.rotation.set(2.55, 0, -0.24);
      this.fox.rightArm.rotation.set(2.55, 0, 0.24);
      this.fox.leftLeg.rotation.set(0, 0, 0);
      this.fox.rightLeg.rotation.set(0, 0, 0);
      this.fox.tail.rotation.y = Math.sin(this.totalTime * 11) * 0.5;

      const angle = Math.sin(this.totalTime * 0.55) * 0.4;
      _camTargetPos.set(
        this.foxCurrentX + Math.sin(angle) * 5.8,
        gy + 2.85,
        2.8 + Math.cos(angle) * 2.2,
      );
      _camTargetLook.set(this.foxCurrentX, gy + 1.35, -2.8);
      const alpha = 1 - Math.exp(-4.5 * dt);
      this.camera.position.lerp(_camTargetPos, alpha);
      _camCurrentLook.lerp(_camTargetLook, alpha);
      this.camera.lookAt(_camCurrentLook);
    } else {
      this.animateDefeatFoxEscape(dt);
    }
  }

  private animateSanta(dt: number): void {
    const strideAdvance = (this.run.speed * dt) / 1.35;
    this.stridePhase += strideAdvance;

    const dampAlpha = 1 - Math.exp(-14 * dt);
    this.squashX += (1 - this.squashX) * dampAlpha;
    this.squashY += (1 - this.squashY) * dampAlpha;
    this.laneTilt += (0 - this.laneTilt) * (1 - Math.exp(-10 * dt));

    const groundY = this.groundYAtZ(0);
    const slopePitch = this.pitchAtZ(0);
    const rampPitch = this.player.onRamp ? Math.atan(this.player.rampSlope) : 0;

    this.santa.root.position.set(this.player.x, groundY, 0);
    this.santa.root.rotation.set(
      THREE.MathUtils.clamp(slopePitch + rampPitch, -0.35, 0.48),
      0,
      0,
    );

    const shadowScale =
      this.player.wallRunSide !== 0 || this.player.fallingIntoAbyss
        ? 0.001
        : this.player.onRamp
          ? 0.96
          : Math.max(0.42, 1 - this.player.y * 0.16);
    this.santa.shadow.scale.setScalar(shadowScale);
    this.santa.shadow.position.y = this.player.onRamp ? this.player.y + 0.045 : 0.025;

    const isWallRunning = this.player.wallRunSide !== 0;
    const isSliding = this.player.slideTimer > 0;
    const isAirborne = !this.player.grounded;

    if (this.player.fallingIntoAbyss) {
      // Plunging helplessly down into the frozen chasm with flailing limbs!
      const flail = Math.sin(this.totalTime * 28);
      this.santa.body.position.y = this.player.y;
      this.blendSantaPose(
        {
          bodyScaleX: 1,
          bodyScaleY: 1,
          bodyScaleZ: 1,
          bodyRotX: Math.min(1.4, this.player.abyssFallTimer * 2.6),
          bodyRotZ: flail * 0.35,
          leftLegX: flail * 1.1,
          rightLegX: -flail * 1.1,
          leftArmX: 2.35 + flail * 0.55,
          leftArmZ: -0.25,
          rightArmX: 2.35 - flail * 0.55,
          rightArmZ: 0.25,
        },
        dt,
        20,
      );
    } else if (isWallRunning) {
      // Dramatic Horizontal Parkour Wall-Run along Brick Apartment Wall, Billboard or Giant Snowdrift!
      const side = this.player.wallRunSide;
      const ws = Math.sin(this.stridePhase * 1.45);
      this.santa.body.position.y = this.player.y;
      this.blendSantaPose(
        {
          bodyScaleX: this.squashX,
          bodyScaleY: this.squashY,
          bodyScaleZ: this.squashX,
          bodyRotX: -0.18,
          bodyRotZ: side * 1.18 + ws * 0.06,
          leftLegX: ws * 1.05,
          rightLegX: -ws * 1.05,
          leftArmX: -ws * 0.8 + 0.22,
          leftArmZ: -0.12,
          rightArmX: ws * 0.8 + 0.22,
          rightArmZ: 0.12,
        },
        dt,
        20,
      );

      this.snowPuffTimer -= dt;
      if (this.snowPuffTimer <= 0) {
        this.snowPuffTimer = 0.05;
        this.emitParticles(
          2,
          this.player.x + side * 0.42,
          groundY + this.player.y + 0.15,
          0.25,
          0.28,
          0.35,
          0.3,
          0.5,
          2.2,
          0.4,
          0.8,
          0.18,
          0.38,
          4.0,
          0.25,
          0.95,
          1.0,
        );
      }
    } else if (isSliding) {
      this.santa.body.position.y = dampValue(this.santa.body.position.y, this.player.y + 0.08, 22, dt);
      this.blendSantaPose(
        {
          bodyScaleX: this.squashX * 1.12,
          bodyScaleY: this.squashY * 0.52,
          bodyScaleZ: 1.12,
          bodyRotX: 0.58,
          bodyRotZ: this.laneTilt,
          leftLegX: 0.85,
          rightLegX: -0.65,
          leftArmX: 0.9,
          leftArmZ: -0.16,
          rightArmX: 0.9,
          rightArmZ: 0.16,
        },
        dt,
        22,
      );
    } else if (isAirborne) {
      this.santa.body.position.y = this.player.y;
      if (this.player.flipTimer > 0) {
        // Crisp 360-degree forward double-jump somersault!
        const flipP = 1 - this.player.flipTimer / DOUBLE_JUMP_FLIP_DURATION;
        this.santa.body.rotation.x = -flipP * Math.PI * 2;
        this.blendSantaPose(
          {
            bodyScaleX: this.squashX,
            bodyScaleY: this.squashY,
            bodyScaleZ: this.squashX,
            bodyRotZ: this.laneTilt * 0.5,
            leftLegX: 0.95,
            rightLegX: 0.95,
            leftArmX: 1.65,
            leftArmZ: -0.15,
            rightArmX: 1.65,
            rightArmZ: 0.15,
          },
          dt,
          22,
        );
      } else {
        this.blendSantaPose(
          {
            bodyScaleX: this.squashX,
            bodyScaleY: this.squashY,
            bodyScaleZ: this.squashX,
            bodyRotX: THREE.MathUtils.clamp(-this.player.vy * 0.018, -0.25, 0.22),
            bodyRotZ: this.laneTilt,
            leftLegX: -0.65,
            rightLegX: 0.55,
            leftArmX: 1.15,
            leftArmZ: -0.18,
            rightArmX: 1.15,
            rightArmZ: 0.18,
          },
          dt,
          18,
        );
      }
    } else {
      const s = Math.sin(this.stridePhase);
      const bob = Math.abs(Math.cos(this.stridePhase)) * 0.14;
      const rampLift = this.player.onRamp ? 0.05 : 0;
      this.santa.body.position.y = dampValue(
        this.santa.body.position.y,
        this.player.y + rampLift + bob,
        24,
        dt,
      );
      this.blendSantaPose(
        {
          bodyScaleX: this.squashX,
          bodyScaleY: this.squashY,
          bodyScaleZ: this.squashX,
          bodyRotX: this.player.onRamp ? -0.2 : -0.14,
          bodyRotZ: this.laneTilt + s * 0.045,
          headRotX: 0.06,
          headRotY: 0,
          headRotZ: -s * 0.03,
          leftLegX: s * 0.92,
          rightLegX: -s * 0.92,
          leftArmX: -s * 0.78 + 0.18,
          leftArmZ: -0.06,
          rightArmX: s * 0.78 + 0.18,
          rightArmZ: 0.06,
        },
        dt,
        22,
      );
      this.santa.hatPom.position.y = 0.13 + Math.abs(s) * 0.07;

      const footSign = s >= 0 ? 1 : -1;
      if (footSign !== this.lastFootstepSign) {
        this.lastFootstepSign = footSign;
        this.audio.playSnowStep();
      }

      this.snowPuffTimer -= dt;
      if (this.snowPuffTimer <= 0) {
        this.snowPuffTimer = this.player.onRamp ? 0.055 : 0.075;
        const footX = this.player.x + (s > 0 ? -0.24 : 0.24);
        const icy = this.player.iceGlideTimer > 0;
        const onRamp = this.player.onRamp;
        this.emitParticles(
          2,
          footX,
          groundY + this.player.y + 0.14,
          0.55,
          0.32,
          0.12,
          0.25,
          0.65,
          1.75,
          0.65,
          1.25,
          0.28,
          0.52,
          3.8,
          onRamp ? 1.0 : icy ? 0.35 : 0.95,
          onRamp ? 0.88 : icy ? 0.92 : 0.98,
          onRamp ? 0.38 : 1.0,
        );
      }
    }

    const boostGlow = this.player.boostTimer > 0 || isWallRunning;
    if (boostGlow && Math.random() < 0.45) {
      this.emitParticles(
        1,
        this.player.x + 0.45,
        groundY + this.player.y + 1.15,
        0.1,
        0.65,
        0.5,
        0.4,
        0.4,
        1.6,
        0.35,
        0.65,
        0.22,
        0.4,
        1.5,
        0.2,
        0.94,
        1.0,
      );
    }
  }

  private spawnPersistentBrownSplat(x: number, z: number): void {
    const mat = Math.random() < 0.55 ? this.brownSplatMat : this.brownSplatDarkMat;
    const mesh = new THREE.Mesh(this.brownSplatGeo, mat);
    const sx = 0.65 + Math.random() * 0.65;
    const sz = 0.7 + Math.random() * 0.75;
    mesh.scale.set(sx, 0.16 + Math.random() * 0.08, sz);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.position.set(x, this.groundYAtZ(z) + 0.04, z);
    mesh.rotation.x = this.pitchAtZ(z);
    this.scene.add(mesh);
    this.brownSplats.push({ mesh, x, z });
  }

  private animateFox(dt: number): void {
    const progress = computeChaseProgress(this.run);
    const brownTurbo = this.run.foxBrownTurboTimer > 0;
    const targetFoxZ = brownTurbo
      ? -21.5
      : THREE.MathUtils.lerp(-15.5, -4.2, progress);
    this.run.foxZ += (targetFoxZ - this.run.foxZ) * (1 - Math.exp(-(brownTurbo ? 6.5 : 4.5) * dt));

    this.foxLaneTimer -= dt;
    let laneBlocked = false;
    for (const obs of this.obstacles) {
      if (
        obs.box.kind !== 'ice_patch' &&
        obs.box.lane === this.run.foxLane &&
        Math.abs(obs.box.z - this.run.foxZ) < obs.box.halfLength + 6.5
      ) {
        laneBlocked = true;
        break;
      }
    }

    if (laneBlocked || this.foxLaneTimer <= 0) {
      const candidateLanes: LaneIndex[] = [0, -1, 1];
      let bestLane: LaneIndex = this.run.foxLane;
      for (const cand of candidateLanes) {
        const blocked = this.obstacles.some(
          (obs) =>
            obs.box.kind !== 'ice_patch' &&
            obs.box.lane === cand &&
            Math.abs(obs.box.z - this.run.foxZ) < obs.box.halfLength + 7.0,
        );
        if (!blocked) {
          bestLane = cand;
          if (cand === 0 && Math.random() < 0.65) break;
        }
      }
      this.run.foxLane = bestLane;
      this.foxLaneTimer = 1.6 + Math.random() * 1.4;
    }

    const targetFoxX = laneToX(this.run.foxLane);
    this.foxCurrentX += (targetFoxX - this.foxCurrentX) * (1 - Math.exp(-8.5 * dt));

    const foxGroundY = this.groundYAtZ(this.run.foxZ);
    const foxPitch = this.pitchAtZ(this.run.foxZ);

    // Fox visibly LEAPS high across every open chasm instead of running through empty air!
    this.gapZonesScratch.length = 0;
    for (let i = 0; i < this.gaps.length; i++) {
      this.gapZonesScratch.push(this.gaps[i].zone);
    }
    const foxJumpArc = computeFoxGapArcY(this.run.foxZ, this.gapZonesScratch);
    const foxAirborne = foxJumpArc > 0.25;

    this.fox.root.visible = true;
    this.fox.root.position.set(this.foxCurrentX, foxGroundY, this.run.foxZ);
    this.fox.root.rotation.set(foxAirborne ? 0 : foxPitch, 0, 0);

    // 2x frantic stride cadence during Fox's one-time Brown Turbo burst, smoothly damped across jump/sprint transitions!
    const strideMult = brownTurbo ? 2.0 : 1.0;
    this.foxStridePhase += (this.run.speed * strideMult * dt) / 1.1;
    const fs = Math.sin(this.foxStridePhase);
    const glance = Math.max(0, Math.sin(this.totalTime * 1.25) - 0.65) * 2.8;
    this.blendFoxPose(
      {
        rootYaw: 0,
        bodyY:
          foxJumpArc +
          (foxAirborne ? 0 : Math.abs(Math.cos(this.foxStridePhase)) * (brownTurbo ? 0.22 : 0.16)),
        bodyRotX: foxAirborne ? -0.16 : brownTurbo ? -0.26 : -0.18,
        bodyRotZ: (targetFoxX - this.foxCurrentX) * -0.09,
        headRotX: 0.08,
        headRotY: brownTurbo || foxAirborne ? 0 : glance * 0.85,
        leftLegX: foxAirborne ? 0.82 : fs * (brownTurbo ? 1.25 : 1.05),
        rightLegX: foxAirborne ? -0.68 : -fs * (brownTurbo ? 1.25 : 1.05),
        leftArmX: 1.75 + (foxAirborne ? 0.18 : fs * 0.08),
        leftArmY: 0,
        leftArmZ: 0.36,
        rightArmX: 1.75 + (foxAirborne ? 0.18 : -fs * 0.08),
        rightArmY: 0,
        rightArmZ: -0.36,
        tailX: foxAirborne ? 0.42 : brownTurbo ? 0.22 : -0.15 + Math.cos(this.foxStridePhase * 1.4) * 0.12,
        tailY: Math.sin(this.foxStridePhase * 0.9) * (foxAirborne ? 0.15 : brownTurbo ? 0.25 : 0.48),
      },
      dt,
      18,
    );
    this.fox.scarfTail.rotation.y = Math.sin(this.totalTime * 11) * 0.36;
    this.fox.giftSack.position.y = 0.42 + (foxAirborne ? 0.06 : Math.abs(fs) * 0.05);
    this.fox.giftSack.rotation.z = foxAirborne ? 0 : fs * 0.05;

    if (brownTurbo) {
      // Eject flying chocolate-brown chunks behind Fox & stamp persistent splats on the snowy trail!
      this.brownSplatTimer -= dt;
      if (this.brownSplatTimer <= 0) {
        this.brownSplatTimer = 0.065;
        this.spawnPersistentBrownSplat(
          this.foxCurrentX + (Math.random() - 0.5) * 0.65,
          this.run.foxZ + 0.7,
        );
        this.emitParticles(
          5,
          this.foxCurrentX,
          foxGroundY + 0.65,
          this.run.foxZ + 0.6,
          0.75,
          0.45,
          0.4,
          1.4,
          4.4,
          0.55,
          1.15,
          0.35,
          0.68,
          11.5,
          0.42,
          0.24,
          0.09,
        );
      }
    } else {
      this.foxPuffTimer -= dt;
      if (this.foxPuffTimer <= 0) {
        this.foxPuffTimer = 0.12;
        this.emitParticles(
          1,
          this.foxCurrentX,
          foxGroundY + 0.12,
          this.run.foxZ + 0.55,
          0.3,
          0.1,
          0.2,
          0.5,
          1.3,
          0.45,
          0.85,
          0.22,
          0.38,
          3.5,
          0.94,
          0.97,
          1.0,
        );
      }
    }
  }

  private updateHitFlashVisuals(): void {
    const flashing = this.player.hitFlashTimer > 0;
    const invulnBlink =
      this.player.invulnTimer > 0 && Math.floor(this.totalTime * 18) % 2 === 0;

    for (const mat of this.santa.flashMaterials) {
      if (flashing) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.85;
      } else if (invulnBlink) {
        mat.emissive.setHex(0x66ccff);
        mat.emissiveIntensity = 0.35;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  }

  private updateCameraRig(dt: number): void {
    // Detect sharp wall-run entry/exit for snappy whip-cut camera transitions!
    if (this.player.wallRunSide !== this.lastWallRunSide) {
      this.lastWallRunSide = this.player.wallRunSide;
      this.cameraWhipTimer = 0.24;
    }
    if (this.cameraWhipTimer > 0) {
      this.cameraWhipTimer = Math.max(0, this.cameraWhipTimer - dt);
    }
    if (this.angryFaceTimer > 0) {
      this.angryFaceTimer = Math.max(0, this.angryFaceTimer - dt);
      if (this.angryFaceTimer <= 0) {
        this.santa.angryFaceGroup.visible = false;
      }
    }

    // Follow the rolling hill height smoothly AND frame all 3 widened lanes + median gaps!
    const groundHere = this.groundYAtZ(0);
    const groundBehind = this.groundYAtZ(8.4);
    const groundAhead = this.groundYAtZ(-14.5);
    const camBaseY = Math.max(groundHere, groundBehind * 0.6 + groundHere * 0.4);

    const wallSide = this.player.wallRunSide;
    let desiredX: number;
    let desiredY: number;
    let desiredZ: number;

    if (this.player.fallingIntoAbyss) {
      // Dramatic cliffside tilt peering straight down into the abyss as Santa falls!
      desiredX = this.player.x * 0.65;
      desiredY = camBaseY + 3.85;
      desiredZ = 7.4;
      _camTargetLook.set(
        this.player.x * 0.6,
        groundHere + Math.min(-0.8, this.player.y * 0.85),
        -2.0,
      );
    } else if (wallSide !== 0) {
      // Dynamic Kinetic Parkour Wall-Run Angle with extra portrait pullback on phones!
      const isPortrait = this.getViewportAspect() < 0.78;
      desiredX = this.player.x * 0.44 - wallSide * 3.15;
      desiredY = camBaseY + 3.1 + this.player.y * 0.44 + (isPortrait ? 0.65 : 0);
      desiredZ = 6.95 + (isPortrait ? 2.4 : 0);
      _camTargetLook.set(
        this.player.x * 0.62,
        groundAhead * 0.48 + groundHere * 0.52 + 1.95 + this.player.y * 0.24,
        -15.5,
      );
    } else {
      const portraitPullback = this.getViewportAspect() < 0.78 ? 3.35 : 0;
      desiredX = this.player.x * 0.6;
      desiredY = camBaseY + 4.75 + this.player.y * 0.48 + (portraitPullback > 0 ? 1.25 : 0);
      desiredZ =
        8.45 +
        portraitPullback +
        (this.player.boostTimer > 0 ? 0.45 : 0) -
        (this.isRewinding ? 0.55 : 0);
      _camTargetLook.set(
        this.player.x * 0.36,
        groundAhead * 0.52 + groundHere * 0.48 + 1.62 + this.player.y * 0.25,
        -14.5,
      );
    }

    _camTargetPos.set(desiredX, desiredY, desiredZ);

    // Extra snappy whip speed right when snapping into/out of wall-runs for high-energy short-montage feel!
    const followSpeed = this.cameraWhipTimer > 0 ? 18.0 : 9.5;
    const alpha = 1 - Math.exp(-followSpeed * dt);
    this.camera.position.lerp(_camTargetPos, alpha);
    _camCurrentLook.lerp(_camTargetLook, alpha);

    // Punchy FOV kick on wall-run, ramp launch, frost boost & rewind
    const rect = this.container.getBoundingClientRect();
    const baseFov = this.computeResponsiveFov(rect.width || 1280, rect.height || 720);
    const extraFov =
      (this.player.boostTimer > 0 ? 6.5 : 0) +
      (wallSide !== 0 ? 10.5 : 0) +
      (this.player.iceGlideTimer > 0 ? 3.5 : 0) +
      (this.player.vy > 11 ? 5.0 : 0) -
      (this.isRewinding ? 4.5 : 0);
    const targetFov = baseFov + extraFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      const fovRate = this.cameraWhipTimer > 0 ? 14 : 7.5;
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-fovRate * dt));
      this.camera.updateProjectionMatrix();
    }

    // Impact trauma shake + subtle kinetic wall-run boot impact vibration!
    const wallVib = wallSide !== 0 ? 0.045 : 0;
    if (this.cameraTrauma > 0.001 || wallVib > 0) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.68 + wallVib;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake * 0.78;
    }

    this.camera.lookAt(_camCurrentLook);

    // Bold dynamic Dutch-angle roll during wall-running + subtle lateral lean on lane shifts!
    const targetRoll =
      wallSide !== 0 ? wallSide * -0.21 : this.laneTilt * 0.14;
    const rollSpeed = this.cameraWhipTimer > 0 ? 15 : 9;
    this.cameraRoll += (targetRoll - this.cameraRoll) * (1 - Math.exp(-rollSpeed * dt));
    if (Math.abs(this.cameraRoll) > 0.0005) {
      this.camera.rotation.z += this.cameraRoll;
    }
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = p.life / p.maxLife;
      const sc = p.size * Math.sin(t * Math.PI * 0.5 + 0.1);
      _pos.set(p.x, p.y, p.z);
      _scale.setScalar(Math.max(0.001, sc));
      _mat4.compose(_pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setRGB(p.r, p.g, p.b));
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateSnowfall(dt: number): void {
    if (!this.snowfallPoints.visible) return;
    const arr = this.snowfallPositions;
    const count = arr.length / 3;
    const isSnowball =
      this.phase === 'playing' && getStageConfig(this.run.stage).mode === 'snowball';
    const zWind = isSnowball
      ? this.snowballCtrl.sim.speed * 0.65
      : this.phase === 'playing'
        ? this.run.speed * 0.45
        : 3.2;
    const excludeWarehouse = this.cutsceneVillage !== null;

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      arr[ix] += Math.sin(this.totalTime * 1.4 + i) * dt * 0.7;
      arr[ix + 1] -= (2.2 + (i % 4) * 0.45) * dt;
      arr[ix + 2] += zWind * dt;

      // Never allow exterior snow particles to fall inside the enclosed Gift Warehouse!
      const insideWarehouse =
        excludeWarehouse &&
        arr[ix] >= -27.2 &&
        arr[ix] <= -9.8 &&
        arr[ix + 2] >= -24.2 &&
        arr[ix + 2] <= -8.8 &&
        arr[ix + 1] <= 9.5;

      if (arr[ix + 1] < -2.0 || arr[ix + 2] > 1.5 || insideWarehouse) {
        let nx = (Math.random() - 0.5) * 44;
        const nz = -Math.random() * 75 - 4;
        if (excludeWarehouse && nx >= -27.5 && nx <= -9.5 && nz >= -24.5 && nz <= -8.5) {
          nx = 2 + Math.random() * 18;
        }
        arr[ix] = nx;
        arr[ix + 1] = 17 + Math.random() * 8;
        arr[ix + 2] = nz;
      }
    }
    (
      this.snowfallPoints.geometry.attributes.position as THREE.BufferAttribute
    ).needsUpdate = true;
  }

  private updateBeacons(): void {
    const pulseA = 1.15 + Math.sin(this.totalTime * 8.5) * 0.65;
    const pulseB = 1.15 + Math.sin(this.totalTime * 8.5 + Math.PI) * 0.65;
    for (const obs of this.obstacles) {
      if (obs.barrierRig) {
        obs.barrierRig.beaconLeftMat.emissiveIntensity = pulseA;
        obs.barrierRig.beaconRightMat.emissiveIntensity = pulseB;
      }
    }
    const railBlink = Math.sin(this.totalTime * 9.5) >= 0;
    for (const cr of this.crossings) {
      if (cr.zone.kind === 'railway_crossing') {
        cr.rig.signalMatA.emissiveIntensity = railBlink ? 2.05 : 0.22;
        cr.rig.signalMatB.emissiveIntensity = railBlink ? 0.22 : 2.05;
      } else {
        cr.rig.signalMatA.emissiveIntensity = 1.3 + Math.sin(this.totalTime * 5.0) * 0.55;
        cr.rig.signalMatB.emissiveIntensity = 1.3 + Math.cos(this.totalTime * 5.0) * 0.55;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.audio.stopRewindAudio();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    clearTimeout(this.readyTimerId);
    this.resizeObserver?.disconnect();

    if (this.eventsBound) {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.handleBlur);
      window.removeEventListener('pointerup', this.handleGlobalPointerRelease);
      window.removeEventListener('pointercancel', this.handleGlobalPointerRelease);
      window.removeEventListener('touchend', this.handleGlobalPointerRelease);
      window.removeEventListener('touchcancel', this.handleGlobalPointerRelease);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      if (this.renderer?.domElement) {
        this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
        this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
        this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
        this.renderer.domElement.removeEventListener('pointercancel', this.handlePointerUp);
      }
      this.eventsBound = false;
    }

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.handleContextRestored,
      );
    }

    this.bloomPass?.dispose();
    this.gradePass?.dispose();
    this.composer?.dispose();
    this.textures?.dispose();
    this.iceShaderMat?.dispose();
    this.waterfallShaderMat?.dispose();
    this.rampChevronMat?.dispose();
    this.speedLinesMat?.dispose();
    this.brownSplatGeo?.dispose();
    this.brownSplatMat?.dispose();
    this.brownSplatDarkMat?.dispose();

    this.scene?.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
