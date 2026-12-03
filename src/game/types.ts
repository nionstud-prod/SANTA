export type GamePhase =
  | 'title'
  | 'cutscene'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'fight_qte'
  | 'credits';

export interface LoadProgress {
  percent: number;
  label: string;
  ready: boolean;
}

export type RunOutcome = 'none' | 'victory' | 'defeat';

export type LaneIndex = -1 | 0 | 1;

export type BiomeKind = 'city' | 'forest';

export type StageMode = 'runner' | 'snowball';

export type CutsceneKind = 'opening' | 'catch_snowball' | 'finale_fight';

export interface StageConfig {
  stage: 1 | 2;
  mode: StageMode;
  biome: BiomeKind;
  isNight: boolean;
  isReversed: boolean;
  label: string;
  shortLabel: string;
}

export interface KnockedObstacleState {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  yOffset: number;
  life: number;
}

export type ObstacleKind =
  | 'train'
  | 'moving_train'
  | 'barrier'
  | 'high_gate'
  | 'log_pile'
  | 'crate_gifts'
  | 'snowman'
  | 'red_suv'
  | 'yellow_jeep'
  | 'blue_car'
  | 'gift_van'
  | 'skier'
  | 'snowboarder'
  | 'ramp'
  | 'ice_patch';

export type ObstacleMotionMode = 'straight' | 'rail_enter' | 'rail_exit' | 'cross_traffic';

export type CrossingKind = 'highway_crossing' | 'railway_crossing' | 'ski_crossing';

export type WallSurfaceKind = 'brick_building' | 'billboard' | 'snowdrift_wall';

export interface WallRunZone {
  id: number;
  side: -1 | 1;
  kind: WallSurfaceKind;
  /** Center Z in track-relative coordinates (approaches z = 0 from negative Z) */
  z: number;
  halfLength: number;
  /** Height of wall-run line above track surface */
  runHeight: number;
}

export interface CrossingZone {
  id: number;
  kind: CrossingKind;
  /** Center Z coordinate of the perpendicular road / rail crossing */
  z: number;
  halfLength: number;
}

export interface TrackGapZone {
  id: number;
  /** Center Z coordinate of the frozen abyssal ravine spanning all 3 road lanes */
  z: number;
  halfLength: number;
  /** Side wall required to cross the chasm: -1 (Left-Only) or +1 (Right-Only) */
  requiredWallSide: -1 | 1;
  triggered?: boolean;
}

export type ComicTone = 'gold' | 'red' | 'cyan' | 'purple' | 'brown';

export interface ComicCallout {
  id: number;
  text: string;
  tone: ComicTone;
  /** Horizontal anchor percentage (15..85) */
  xPct: number;
  /** Vertical anchor percentage (18..72) */
  yPct: number;
  /** Dynamic comic tilt angle in degrees */
  rotateDeg: number;
}

export interface ObstacleBox {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  /** Center Z coordinate in world track space (player at z = 0; oncoming starts at -Z). */
  z: number;
  halfLength: number;
  minY: number;
  maxY: number;
  /** Extra speed toward the player (oncoming trains/vehicles). */
  extraSpeed: number;
  hit: boolean;
  /** Whether a telegraph horn/sound has fired. */
  telegraphed?: boolean;
  /** Interactive vehicle movement mode (curved rail switch or perpendicular crossing traffic) */
  motionMode?: ObstacleMotionMode;
  /** Side of track (-1 left, +1 right) for entering/exiting trains or cross direction */
  lateralSide?: -1 | 1;
  /** Live world X coordinate (overrides laneToX(lane) when motionMode !== 'straight') */
  currentX?: number;
  /** Live heading yaw in radians (used for curved railway switches and perpendicular vehicles) */
  yaw?: number;
  /** Half-width in X for collision detection (wider for perpendicular crossing trains/cars!) */
  halfWidthX?: number;
  /** Lateral speed (m/s) for perpendicular crossing traffic */
  crossSpeed?: number;
  /** Travel bounds for perpendicular crossing traffic wrap-around */
  crossHalfSpan?: number;
  /** Z reference center of the curved railway spur for rail_enter / rail_exit */
  spurAnchorZ?: number;
}

export interface CoinItem {
  id: number;
  lane: LaneIndex;
  /** Optional explicit world X override for wall-run pickup lines */
  customX?: number;
  z: number;
  y: number;
  collected: boolean;
  isFrostCrystal?: boolean;
  /** Scattered stage life heart pickup (strictly 3 per stage) */
  isHeartPickup?: boolean;
}

export interface PlayerSimState {
  lane: LaneIndex;
  x: number;
  /** Height ABOVE the local curved track surface (`trackHeightAtWorldDist`) */
  y: number;
  vy: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  slideTimer: number;
  slideBufferTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  boostTimer: number;
  /** Active wall-run side: 0 = not wall-running, -1 = left wall/billboard, 1 = right wall/billboard */
  wallRunSide: -1 | 0 | 1;
  wallRunKind: WallSurfaceKind | null;
  wallRunTimer: number;
  /** Brief icy speed glide timer after crossing an ice patch */
  iceGlideTimer: number;
  /** True while Santa is actively running up a solid wooden launch ramp */
  onRamp: boolean;
  /** Current incline slope dY/dS of the ramp deck under Santa's feet */
  rampSlope: number;
  /** Prevents variable-jump-cut from cancelling a ramp launch when Jump isn't held */
  rampLaunchLockTimer: number;
  /** Number of jumps used since last ground/wall/ramp contact (supports double-jump somersault!) */
  jumpsUsed: number;
  /** Remaining duration of 360-degree forward somersault animation during double-jump */
  flipTimer: number;
  /** True while Santa is actively plunging down into a missed wall-only chasm */
  fallingIntoAbyss: boolean;
  /** Elapsed time falling into the abyss before respawn/freeze */
  abyssFallTimer: number;
  /** Safe lane to recover onto after an abyss fall */
  abyssRecoveryLane: LaneIndex;
  hearts: number;
  maxHearts: number;
}

export interface RunSimState {
  stage: number;
  biome: BiomeKind;
  isNight: boolean;
  isReversed: boolean;
  runSeed: number;
  distance: number;
  chaseProgressMeters: number;
  chaseGoalMeters: number;
  speed: number;
  coins: number;
  score: number;
  combo: number;
  maxCombo: number;
  damageTaken: number;
  elapsed: number;
  foxLane: LaneIndex;
  foxZ: number;
  /** True once Fox has already triggered his one-time Brown Turbo escape boost in this run */
  foxBrownTurboUsed: boolean;
  /** Remaining seconds of Fox's 2x-speed Brown Turbo escape burst */
  foxBrownTurboTimer: number;
  /** Time-rewind superpower energy in [0, 1], charged by collecting coins/snowflakes! */
  rewindEnergy: number;
  outcome: RunOutcome;
}

// ==================== STAGE 2: GIANT SNOWBALL DOWNHILL TYPES ====================

export type SnowballSurface = 'floor' | 'left_wall' | 'right_wall' | 'ceiling';

export type SnowballSectionKind =
  | 'floor_with_walls'
  | 'wall_only_left'
  | 'wall_only_right'
  | 'ceiling_arch'
  | 'cliff_gap';

/**
 * Discrete slot on the curved cross-section:
 * - On `floor_with_walls`: -2 (left curved wall), -1/0/+1 (3 snow-covered floor lanes), +2 (right curved wall)
 * - On `wall_only_left`: -2
 * - On `wall_only_right`: +2
 * - On `ceiling_arch`: -1/0/+1 (3 upside-down ceiling lanes)
 */
export type SnowballSlot = -2 | -1 | 0 | 1 | 2;

export type SnowballHazardKind =
  | 'pine_tree'
  | 'rock_cliff'
  | 'icicle_pillar'
  | 'skier'
  | 'snowboarder'
  | 'bear'
  | 'moose';

export interface SnowballCourseSection {
  id: number;
  kind: SnowballSectionKind;
  startDist: number;
  endDist: number;
  /** For `cliff_gap`: which floor lanes have an unguarded cliff drop-off */
  gapLanes?: LaneIndex[];
}

export interface SnowballHazard {
  id: number;
  kind: SnowballHazardKind;
  /** World distance along mountain descent (0 at top -> goalDist at mountain base) */
  dist: number;
  /** Surface where the hazard lives */
  surface: SnowballSurface;
  /** Target cross-section slot (-2..+2 on floor/walls, -1..+1 on ceiling) */
  slot: SnowballSlot;
  /** Continuous lateral position in slot units (animated for skiers/snowboarders/animals!) */
  liveSlot: number;
  /** Lateral crossing velocity (slot units/sec) for moving targets */
  crossVel: number;
  /** Starting forest flank side (-1 left forest, +1 right forest) */
  originSide: -1 | 1;
  /** Triggered when stuck to snowball or crashed into */
  consumed: boolean;
}

export interface SnowballSnowflake {
  id: number;
  dist: number;
  surface: SnowballSurface;
  slot: SnowballSlot;
  collected: boolean;
}

export interface AttachedSkier {
  id: number;
  kind: 'skier' | 'snowboarder' | 'bear' | 'moose';
  /** Local spherical angles on the snowball surface so they rotate naturally protruding outward */
  theta: number;
  phi: number;
  spinRoll: number;
  colorIdx: number;
}

export interface SnowballTrailMark {
  id: number;
  dist: number;
  surface: SnowballSurface;
  slotPos: number;
  width: number;
}

export interface SnowballCrashBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
}

export interface SnowballSimState {
  seed: number;
  distance: number;
  goalDistance: number;
  elapsed: number;
  speed: number;
  surface: SnowballSurface;
  targetSlot: SnowballSlot;
  /** Smooth continuous slot position in [-2..+2] */
  slotPos: number;
  /** Smooth vertical ceiling blend [0 = floor/wall, 1 = ceiling] */
  ceilingBlend: number;
  /** Accumulated rolling rotation angle (radians) */
  rollAngle: number;
  /** Current snowball radius (grows slightly on snow/skiers, strictly capped so view stays clear!) */
  radius: number;
  hearts: number;
  maxHearts: number;
  snowflakes: number;
  score: number;
  rewindEnergy: number;
  attachedSkiers: AttachedSkier[];
  /** Uncapped history of every skier/snowboarder/bear/moose collected in Stage 2 (all burst out on finale net crash!) */
  collectedHistory: AttachedSkier['kind'][];
  /** Total skiers/snowboarders stuck during this run (for end-of-stage stats) */
  stuckTotal: number;
  /** Last distance where a pressed snow trail mark was stamped */
  lastTrailDist: number;
  /** Active fall into unguarded cliff abyss */
  fallingOffCliff: boolean;
  fallVelocityY: number;
  fallOffsetY: number;
  /** True once fatally crashed into a tree/rock/icicle or fallen into cliff abyss */
  crashed: boolean;
  crashTimer: number;
  crashReason: 'tree' | 'rock' | 'cliff' | 'icicle' | null;
  santaLaunch: SnowballCrashBody | null;
  foxLaunch: SnowballCrashBody | null;
  outcome: RunOutcome;
  sections: SnowballCourseSection[];
  hazards: SnowballHazard[];
  pickups: SnowballSnowflake[];
}

export type FightQteActionKind = 'parry' | 'strike';

export type FightQteCameraAngle =
  | 'side_wide'
  | 'over_santa'
  | 'over_fox'
  | 'matrix_orbit'
  | 'low_hero'
  | 'closeup_clash'
  | 'ko_launch';

export type FightQtePhase =
  | 'windup'
  | 'prompt'
  | 'resolve_hit'
  | 'resolve_miss'
  | 'ko_outro'
  | 'defeat';

export interface FightQteHudSnapshot {
  phase: FightQtePhase;
  round: number;
  totalRounds: number;
  santaHearts: number;
  maxSantaHearts: number;
  foxHp: number;
  cameraAngle: FightQteCameraAngle;
  cameraBadge: string;
  promptActive: boolean;
  action: FightQteActionKind;
  keyCode: string;
  keyLabel: string;
  actionLabel: string;
  xPct: number;
  yPct: number;
  remainingRatio: number;
  feedbackText: string;
  lastResult: 'none' | 'success' | 'miss';
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: RunOutcome;
  stage: number;
  stageMode: StageMode;
  stage2Unlocked: boolean;
  cutsceneKind: CutsceneKind;
  hearts: number;
  maxHearts: number;
  coins: number;
  score: number;
  bestScore: number;
  chaseProgress: number;
  distance: number;
  elapsed: number;
  combo: number;
  boostActive: boolean;
  wallRunKind: WallSurfaceKind | null;
  iceGlideActive: boolean;
  /** Time-rewind energy in [0, 1] */
  rewindEnergy: number;
  /** True when enough coins/targets have been collected to activate Time Rewind */
  rewindReady: boolean;
  /** True while actively rewinding time backward */
  isRewinding: boolean;
  /** True while slow-motion wall-run time dilation is active */
  slowMoActive: boolean;
  /** Current cinematic cutscene subtitle (empty outside cutscene) */
  cutsceneCaption: string;
  /** Current cutscene shot index */
  cutsceneShotIndex: number;
  /** Total cutscene acts */
  cutsceneTotalShots: number;
  /** Black cross-fade transition opacity [0..1] between cutscene scenes */
  cutsceneFadeOpacity: number;
  /** First-person Spy Fox tactical target analysis HUD active */
  cutsceneSpyHudActive: boolean;
  /** Spy HUD target lock achieved ("ЦЕЛЬ ВЫБРАНА!") */
  cutsceneSpyLocked: boolean;
  /** Red security alarm strobe active during heist escape & guard wakeup */
  cutsceneAlarmActive: boolean;
  /** Head-locked SnorriCam active */
  cutsceneSnorriActive: boolean;
  /** Visual styling accent during Stage 2 finale cutscene */
  finaleStyleMode: 'none' | 'matrix' | 'retro_jp';
  /** Active interactive QTE boss duel snapshot (non-null only when phase === 'fight_qte') */
  fightQte: FightQteHudSnapshot | null;
  /** True when last heart was lost and time froze to offer Time Rewind rescue */
  lastLifeFreezeActive: boolean;
  /** Remaining countdown seconds in last-life freeze frame */
  lastLifeFreezeRemaining: number;
  /** Active comic-book pop-up emotion/action callout */
  comicCallout: ComicCallout | null;
  /** Approaching wall-only canyon side requirement: -1 left wall only, +1 right wall only, 0 none */
  requiredWallHint: -1 | 0 | 1;
  /** Stage 2 Snowball telemetry & surface transition warning */
  snowballSpeedKmh: number;
  snowballSurface: SnowballSurface;
  snowballAttachedCount: number;
  snowballSurfaceHint: '' | 'left_wall' | 'right_wall' | 'ceiling' | 'cliff';
  /** Current stage biome ('city' for stage 1, 'forest' for stage 2) */
  biome: BiomeKind;
  /** True for nocturnal stages */
  isNight: boolean;
  /** True for reversed mirror track */
  isReversed: boolean;
  /** True while Fox's first-person panic look-back mini-cutscene is playing before Brown Turbo */
  foxPanicCutsceneActive: boolean;
  /** Subtitle text during Fox's first-person panic look-back mini-cutscene */
  foxPanicCaption: string;
  /** True while Fox's one-time 2x-speed Brown Turbo boost is active */
  foxBrownTurboActive: boolean;
  damageTaken: number;
  muted: boolean;
  lastHitTimestamp: number;
}

export interface SegmentSpawnSpec {
  obstacles: Array<{
    kind: ObstacleKind;
    lane: LaneIndex;
    zOffset: number;
    length: number;
    extraSpeed: number;
    motionMode?: ObstacleMotionMode;
    lateralSide?: -1 | 1;
    crossSpeed?: number;
    initialX?: number;
  }>;
  walls: Array<{
    side: -1 | 1;
    kind: WallSurfaceKind;
    zOffset: number;
    length: number;
  }>;
  crossings: Array<{
    kind: CrossingKind;
    zOffset: number;
  }>;
  gaps: Array<{
    zOffset: number;
    length: number;
    requiredWallSide: -1 | 1;
  }>;
  hasTunnel: boolean;
  tunnelZOffset: number;
  coins: Array<{
    lane: LaneIndex;
    customX?: number;
    zOffset: number;
    y: number;
    isFrostCrystal?: boolean;
    isHeartPickup?: boolean;
  }>;
}
