import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createFoxVillain,
  createHighGate,
  createLogPile,
  createPickupMesh,
  createRoadblockBarrier,
  createSantaHero,
  createWinterTrain,
  createWinterTree,
  type FoxRig,
  type SantaRig,
} from '../game/models';
import {
  createBrickBuilding,
  createCandyCane,
  createCrackedIcePatch,
  createCrateGifts,
  createCutsceneGiftPile,
  createCutsceneVillageSet,
  createGiantSnowdriftWall,
  createLamppost,
  createRoadsideFence,
  createSnowman,
  createStoneTunnel,
  createWaterfallCliff,
  createWinterBillboard,
  createWinterCabin,
  createWinterCar,
  createWinterSkier,
  createWinterSnowboarder,
  createWoodenRamp,
} from '../game/sceneProps';
import {
  createCrackedIceShaderMaterial,
  createRampChevronShaderMaterial,
  createSharedShaderUniforms,
  createWaterfallShaderMaterial,
  type SharedShaderUniforms,
} from '../game/shaders';
import { createProceduralTextures, type ProceduralTexturePack } from '../game/textures';
import {
  evaluateCutsceneAtTime,
  type CutsceneDocument,
  type EvaluatedCameraState,
  type EvaluatedEntityState,
  type GroundPreset,
  type StudioAssetType,
  type StudioEnvironment,
  type TimeOfDayPreset,
  type Vec3Tuple,
} from './cutsceneSchema';
import { computeCharacterPoseJoints } from './characterPose';

export type StudioCameraMode = 'editor' | 'cutscene';
export type StudioGizmoMode = 'translate' | 'rotate' | 'scale';
export type StudioGizmoTarget = 'entity' | 'camera_pos' | 'camera_target';

export interface CutsceneStudioCallbacks {
  onSelectEntity?: (entityId: string | null) => void;
  onEntityTransform?: (entityId: string, position: Vec3Tuple, rotationY: number, scale: number) => void;
  onCameraTransform?: (position: Vec3Tuple, target: Vec3Tuple) => void;
  onSelectCameraKeyframe?: (keyframeId: string) => void;
  onGizmoTargetChange?: (target: StudioGizmoTarget) => void;
  onPlaybackTick?: (time: number, playing: boolean, camera: EvaluatedCameraState) => void;
  onPlaybackComplete?: () => void;
}

interface SpawnedEntityRecord {
  id: string;
  assetType: StudioAssetType;
  wrapper: THREE.Group;
  santaRig?: SantaRig;
  foxRig?: FoxRig;
  turboPlume?: THREE.Group;
}

interface TimeOfDayConfig {
  sky: number;
  fog: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  exposure: number;
  starsOpacity: number;
  auroraOpacity: number;
}

const TIME_OF_DAY_PRESETS: Record<TimeOfDayPreset, TimeOfDayConfig> = {
  dawn: {
    sky: 0x3b355c,
    fog: 0x6f5578,
    sunColor: 0xffb380,
    sunIntensity: 1.55,
    sunPos: [28, 16, -24],
    hemiSky: 0xffd2b8,
    hemiGround: 0x3a4a6e,
    hemiIntensity: 0.72,
    rimColor: 0x9ec5ff,
    rimIntensity: 0.6,
    exposure: 1.05,
    starsOpacity: 0.25,
    auroraOpacity: 0,
  },
  day: {
    sky: 0x7cb9e8,
    fog: 0xbfdcf5,
    sunColor: 0xfff5de,
    sunIntensity: 2.1,
    sunPos: [26, 38, 22],
    hemiSky: 0xdbeeff,
    hemiGround: 0x6a80a4,
    hemiIntensity: 0.9,
    rimColor: 0xaad4ff,
    rimIntensity: 0.45,
    exposure: 1.08,
    starsOpacity: 0,
    auroraOpacity: 0,
  },
  sunset: {
    sky: 0x2c2042,
    fog: 0x8c4252,
    sunColor: 0xff6f47,
    sunIntensity: 1.85,
    sunPos: [-32, 12, -26],
    hemiSky: 0xff9a76,
    hemiGround: 0x2f294a,
    hemiIntensity: 0.68,
    rimColor: 0xffba8c,
    rimIntensity: 0.75,
    exposure: 1.04,
    starsOpacity: 0.3,
    auroraOpacity: 0,
  },
  twilight: {
    sky: 0x162044,
    fog: 0x25325e,
    sunColor: 0x9ebcff,
    sunIntensity: 1.15,
    sunPos: [-20, 22, -20],
    hemiSky: 0x7795d8,
    hemiGround: 0x1a2644,
    hemiIntensity: 0.62,
    rimColor: 0x67e8f9,
    rimIntensity: 0.7,
    exposure: 1.0,
    starsOpacity: 0.65,
    auroraOpacity: 0.2,
  },
  midnight: {
    sky: 0x070d1e,
    fog: 0x0e1833,
    sunColor: 0x8bb6ff,
    sunIntensity: 0.95,
    sunPos: [18, 28, -22],
    hemiSky: 0x456099,
    hemiGround: 0x111a2e,
    hemiIntensity: 0.56,
    rimColor: 0x5cc8ff,
    rimIntensity: 0.85,
    exposure: 1.02,
    starsOpacity: 0.95,
    auroraOpacity: 0.15,
  },
  aurora: {
    sky: 0x061422,
    fog: 0x0d2836,
    sunColor: 0x6ef3c5,
    sunIntensity: 1.1,
    sunPos: [-16, 26, -24],
    hemiSky: 0x48d9a4,
    hemiGround: 0x102536,
    hemiIntensity: 0.66,
    rimColor: 0x34d399,
    rimIntensity: 0.95,
    exposure: 1.05,
    starsOpacity: 0.88,
    auroraOpacity: 0.9,
  },
};

function recenterLocalAsset(group: THREE.Group): THREE.Group {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return group;
  const center = new THREE.Vector3();
  box.getCenter(center);
  group.position.set(-center.x, -box.min.y, -center.z);
  const container = new THREE.Group();
  container.add(group);
  return container;
}

export class CutsceneStudioEngine {
  private readonly container: HTMLElement;
  private readonly playbackOnly: boolean;
  private readonly callbacks: CutsceneStudioCallbacks;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly editorCamera: THREE.PerspectiveCamera;
  private readonly cutsceneCamera: THREE.PerspectiveCamera;
  private readonly orbitControls: OrbitControls | null;
  private readonly transformControls: TransformControls | null;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly textures: ProceduralTexturePack;
  private readonly shaderUniforms: SharedShaderUniforms;
  private readonly iceMat: THREE.ShaderMaterial;
  private readonly rampMat: THREE.ShaderMaterial;
  private readonly waterfallMat: THREE.ShaderMaterial;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly gridHelper: THREE.GridHelper;
  private readonly cameraRigHelper: THREE.Group;
  private readonly cameraTargetHelper: THREE.Group;
  private readonly cameraAimLine: THREE.Line;
  private readonly cameraPathGroup = new THREE.Group();
  private readonly starPoints: THREE.Points;
  private readonly auroraMesh: THREE.Mesh;
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly groundGroup = new THREE.Group();
  private readonly entityRoot = new THREE.Group();

  private readonly entities = new Map<string, SpawnedEntityRecord>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private doc: CutsceneDocument;
  private currentGroundPreset: GroundPreset | null = null;
  private selectedEntityId: string | null = null;
  private cameraMode: StudioCameraMode;
  private gizmoMode: StudioGizmoMode = 'translate';
  private gizmoTarget: StudioGizmoTarget = 'entity';
  private isPlaying = false;
  private currentTime = 0;
  private disposed = false;
  private isSoftwareGl = false;
  private rafId = 0;
  private lastFrameMs = 0;
  private isDraggingGizmo = false;
  private lastTickEmitMs = 0;

  constructor(
    container: HTMLElement,
    initialDoc: CutsceneDocument,
    callbacks: CutsceneStudioCallbacks = {},
    playbackOnly = false,
  ) {
    this.container = container;
    this.doc = initialDoc;
    this.callbacks = callbacks;
    this.playbackOnly = playbackOnly;
    this.cameraMode = playbackOnly ? 'cutscene' : 'editor';

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    // Detect software WebGL (SwiftShader / llvmpipe) to pace loop safely
    const gl = this.renderer.getContext();
    const rendererStr = String(gl.getParameter(gl.RENDERER) ?? '');
    this.isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(rendererStr);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b152c);
    this.scene.fog = new THREE.FogExp2(0x101c38, 0.014);

    // Mandatory RoomEnvironment PMREM for PBR materials
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.editorCamera = new THREE.PerspectiveCamera(48, width / height, 0.15, 280);
    this.editorCamera.position.set(10, 8.5, 16);

    this.cutsceneCamera = new THREE.PerspectiveCamera(48, width / height, 0.15, 280);
    this.cutsceneCamera.position.set(0, 4, 12);

    this.textures = createProceduralTextures(this.renderer);
    this.shaderUniforms = createSharedShaderUniforms();
    this.iceMat = createCrackedIceShaderMaterial(this.shaderUniforms);
    this.rampMat = createRampChevronShaderMaterial(this.shaderUniforms);
    this.waterfallMat = createWaterfallShaderMaterial(this.shaderUniforms);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x88b4ff, 0x1c2946, 0.7);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 1.4);
    this.sunLight.position.set(22, 28, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 110;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x66ccff, 0.75);
    this.rimLight.position.set(-20, 14, -22);
    this.scene.add(this.rimLight);

    // Grid, Stars, Aurora, Snowfall
    this.gridHelper = new THREE.GridHelper(80, 40, 0x38bdf8, 0x1e3357);
    this.gridHelper.position.y = 0.02;
    this.gridHelper.visible = !playbackOnly;
    this.scene.add(this.gridHelper);

    this.starPoints = this.createStarDome();
    this.scene.add(this.starPoints);

    this.auroraMesh = this.createAuroraRibbon();
    this.scene.add(this.auroraMesh);

    const { points: snowPts, positions: snowPos } = this.createSnowSystem();
    this.snowPoints = snowPts;
    this.snowPositions = snowPos;
    this.scene.add(this.snowPoints);

    this.scene.add(this.groundGroup);
    this.scene.add(this.entityRoot);

    this.cameraRigHelper = this.createCameraFrustumIndicator();
    this.cameraRigHelper.visible = !playbackOnly;
    this.cameraRigHelper.traverse((obj) => {
      obj.userData.studioCameraRig = true;
    });
    this.scene.add(this.cameraRigHelper);

    this.cameraTargetHelper = this.createCameraTargetIndicator();
    this.cameraTargetHelper.visible = !playbackOnly;
    this.cameraTargetHelper.traverse((obj) => {
      obj.userData.studioCameraTarget = true;
    });
    this.scene.add(this.cameraTargetHelper);

    const aimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 4, 12),
      new THREE.Vector3(0, 1.5, 0),
    ]);
    this.cameraAimLine = new THREE.Line(
      aimGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 }),
    );
    this.cameraAimLine.visible = !playbackOnly;
    this.scene.add(this.cameraAimLine);

    this.cameraPathGroup.visible = !playbackOnly;
    this.scene.add(this.cameraPathGroup);

    // Editor controls (only when interactive studio)
    if (!playbackOnly) {
      this.orbitControls = new OrbitControls(this.editorCamera, this.renderer.domElement);
      this.orbitControls.enableDamping = true;
      this.orbitControls.dampingFactor = 0.07;
      this.orbitControls.maxPolarAngle = Math.PI * 0.495;
      this.orbitControls.minDistance = 2.2;
      this.orbitControls.maxDistance = 95;
      this.orbitControls.target.set(0, 1.5, 0);
      this.orbitControls.update();

      this.transformControls = new TransformControls(this.editorCamera, this.renderer.domElement);
      this.transformControls.setMode('translate');
      this.transformControls.setSize(0.85);
      this.scene.add(this.transformControls.getHelper());

      this.transformControls.addEventListener('dragging-changed', (ev) => {
        const dragging = Boolean((ev as { value?: boolean }).value);
        this.isDraggingGizmo = dragging;
        if (this.orbitControls) {
          this.orbitControls.enabled = !dragging;
        }
        if (!dragging) {
          this.emitActiveGizmoTransform();
        }
      });

      this.transformControls.addEventListener('objectChange', () => {
        if (this.isDraggingGizmo) {
          this.emitActiveGizmoTransform();
        }
      });

      this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
      this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    } else {
      this.orbitControls = null;
      this.transformControls = null;
    }

    window.addEventListener('resize', this.handleResize);

    // Apply initial scene
    this.setDocument(initialDoc);
    this.evaluateAndApplyFrame(0, 0);

    if (playbackOnly) {
      this.isPlaying = true;
    }

    this.lastFrameMs = performance.now();
    this.scheduleNextTick();
  }

  private createStarDome(): THREE.Points {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 140;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe6f2ff,
      size: 1.4,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      fog: false,
    });
    return new THREE.Points(geo, mat);
  }

  private createAuroraRibbon(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(140, 26, 28, 4);
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      posAttr.setZ(i, Math.sin(x * 0.07) * 14);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 38, -72);
    return mesh;
  }

  private createSnowSystem(): { points: THREE.Points; positions: Float32Array } {
    const count = this.isSoftwareGl ? 320 : 950;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 68;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.22,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    return { points: new THREE.Points(geo, mat), positions };
  }

  private createCameraFrustumIndicator(): THREE.Group {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.42, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.45 }),
    );
    group.add(body);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.25, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2, metalness: 0.8 }),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.z = -0.58;
    group.add(lens);

    // Wireframe frustum lines pointing along -Z
    const pts = [
      new THREE.Vector3(0, 0, -0.5),
      new THREE.Vector3(-1.3, 0.75, -3.2),
      new THREE.Vector3(0, 0, -0.5),
      new THREE.Vector3(1.3, 0.75, -3.2),
      new THREE.Vector3(0, 0, -0.5),
      new THREE.Vector3(-1.3, -0.75, -3.2),
      new THREE.Vector3(0, 0, -0.5),
      new THREE.Vector3(1.3, -0.75, -3.2),
      new THREE.Vector3(-1.3, 0.75, -3.2),
      new THREE.Vector3(1.3, 0.75, -3.2),
      new THREE.Vector3(1.3, 0.75, -3.2),
      new THREE.Vector3(1.3, -0.75, -3.2),
      new THREE.Vector3(1.3, -0.75, -3.2),
      new THREE.Vector3(-1.3, -0.75, -3.2),
      new THREE.Vector3(-1.3, -0.75, -3.2),
      new THREE.Vector3(-1.3, 0.75, -3.2),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
    group.add(new THREE.LineSegments(lineGeo, lineMat));
    return group;
  }

  private createCameraTargetIndicator(): THREE.Group {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.7,
        roughness: 0.25,
      }),
    );
    group.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    return group;
  }

  private rebuildCameraPathVisuals(): void {
    while (this.cameraPathGroup.children.length > 0) {
      const child = this.cameraPathGroup.children.pop()!;
      child.traverse((obj) => {
        const renderable = obj as THREE.Mesh;
        renderable.geometry?.dispose();
        const m = renderable.material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m?.dispose();
      });
    }
    if (this.playbackOnly || this.doc.cameraKeyframes.length === 0) return;

    // Sample smooth camera trajectory across duration
    const samples = Math.max(24, Math.min(96, Math.round(this.doc.duration * 4)));
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * this.doc.duration;
      const frame = evaluateCutsceneAtTime(this.doc, t);
      pts.push(new THREE.Vector3(frame.camera.position.x, frame.camera.position.y, frame.camera.position.z));
    }
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const pathMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.82,
    });
    this.cameraPathGroup.add(new THREE.Line(pathGeo, pathMat));

    // Place clickable golden waypoint spheres at each camera keyframe position
    const sorted = [...this.doc.cameraKeyframes].sort((a, b) => a.time - b.time);
    for (const ck of sorted) {
      const frame = evaluateCutsceneAtTime(this.doc, ck.time);
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.55,
          roughness: 0.3,
        }),
      );
      marker.position.set(frame.camera.position.x, frame.camera.position.y, frame.camera.position.z);
      marker.userData.studioCameraKeyframeId = ck.id;
      this.cameraPathGroup.add(marker);
    }
  }

  private rebuildGround(preset: GroundPreset): void {
    if (this.currentGroundPreset === preset) return;
    this.currentGroundPreset = preset;

    while (this.groundGroup.children.length > 0) {
      const child = this.groundGroup.children.pop()!;
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    }

    // Main snow ground slab
    const snowMat = new THREE.MeshStandardMaterial({
      color: preset === 'alpine_forest' ? 0xdbeafe : 0xeef6ff,
      map: this.textures.snowTrackMap,
      roughness: 0.9,
      metalness: 0.02,
    });
    const basePlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), snowMat);
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.receiveShadow = true;
    this.groundGroup.add(basePlane);

    if (preset === 'winter_road') {
      const roadMat = new THREE.MeshStandardMaterial({
        color: 0x3b4860,
        roughness: 0.85,
        metalness: 0.08,
      });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 160), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0.015;
      road.receiveShadow = true;
      this.groundGroup.add(road);

      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
      for (const x of [-2.1, 2.1]) {
        for (let z = -64; z <= 64; z += 7) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 3.2), stripeMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.025, z);
          this.groundGroup.add(dash);
        }
      }
      // Curb embankments
      const curbMat = new THREE.MeshStandardMaterial({ color: 0xcfe0f5, roughness: 0.8 });
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 160), curbMat);
        curb.position.set(side * 6.8, 0.11, 0);
        curb.receiveShadow = true;
        this.groundGroup.add(curb);
      }
    } else if (preset === 'village_yard') {
      // Cobblestone plaza circle + snowy path
      const plazaMat = new THREE.MeshStandardMaterial({
        color: 0x5c6b82,
        roughness: 0.88,
      });
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.06, 36), plazaMat);
      plaza.position.y = 0.01;
      plaza.receiveShadow = true;
      this.groundGroup.add(plaza);

      const path = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 80), plazaMat);
      path.rotation.x = -Math.PI / 2;
      path.position.set(0, 0.018, -28);
      path.receiveShadow = true;
      this.groundGroup.add(path);
    } else if (preset === 'alpine_forest') {
      // Winding ski trail through snowy forest mounds
      const trailMat = new THREE.MeshStandardMaterial({
        color: 0xcbe4ff,
        roughness: 0.55,
      });
      const trail = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 160), trailMat);
      trail.rotation.x = -Math.PI / 2;
      trail.position.y = 0.014;
      trail.receiveShadow = true;
      this.groundGroup.add(trail);

      const driftMat = new THREE.MeshStandardMaterial({ color: 0xe8f3ff, roughness: 0.92 });
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const mound = new THREE.Mesh(new THREE.SphereGeometry(4.5 + (i % 3) * 1.4, 14, 10), driftMat);
        mound.scale.set(1.6, 0.42, 1.3);
        mound.position.set(side * (13 + (i % 4) * 3), 0.1, -48 + i * 6.5);
        mound.receiveShadow = true;
        this.groundGroup.add(mound);
      }
    }

    // Subtle distant winter mountains around perimeter so horizon always feels complete
    const mountainMat = new THREE.MeshStandardMaterial({
      color: 0x3b537a,
      roughness: 0.92,
      flatShading: true,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.85,
      flatShading: true,
    });
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const dist = 74 + (i % 3) * 9;
      const h = 18 + (i % 4) * 6;
      const r = 14 + (i % 3) * 4;
      const peak = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mountainMat);
      cone.position.y = h * 0.5;
      peak.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.42, 7), capMat);
      cap.position.y = h * 0.79;
      peak.add(cap);
      peak.position.set(Math.cos(angle) * dist, -0.5, Math.sin(angle) * dist);
      this.groundGroup.add(peak);
    }
  }

  private applyEnvironment(env: StudioEnvironment): void {
    const cfg = TIME_OF_DAY_PRESETS[env.timeOfDay] ?? TIME_OF_DAY_PRESETS.midnight;
    this.scene.background = new THREE.Color(cfg.sky);
    const fogFactor = 0.004 + env.fogDensity * 0.026;
    this.scene.fog = new THREE.FogExp2(cfg.fog, fogFactor);

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunLight.position.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.rimLight.color.setHex(cfg.rimColor);
    this.rimLight.intensity = cfg.rimIntensity;

    // Slight exposure boost when user raises bloom/glow slider
    this.renderer.toneMappingExposure = cfg.exposure + env.bloomStrength * 0.25;

    const starMat = this.starPoints.material as THREE.PointsMaterial;
    starMat.opacity = cfg.starsOpacity;
    this.starPoints.visible = cfg.starsOpacity > 0.02;

    const auroraMat = this.auroraMesh.material as THREE.MeshBasicMaterial;
    auroraMat.opacity = cfg.auroraOpacity * 0.42;
    this.auroraMesh.visible = cfg.auroraOpacity > 0.02;

    const snowMat = this.snowPoints.material as THREE.PointsMaterial;
    snowMat.opacity = env.snowIntensity * 0.85;
    this.snowPoints.visible = env.snowIntensity > 0.02;

    this.rebuildGround(env.groundPreset);
  }

  private instantiateAsset(assetType: StudioAssetType): {
    mesh: THREE.Group;
    santaRig?: SantaRig;
    foxRig?: FoxRig;
  } {
    switch (assetType) {
      case 'santa': {
        const rig = createSantaHero(this.textures);
        return { mesh: rig.root, santaRig: rig };
      }
      case 'fox': {
        const rig = createFoxVillain(this.textures);
        return { mesh: rig.root, foxRig: rig };
      }
      case 'skier':
        return { mesh: createWinterSkier(this.textures) };
      case 'snowboarder':
        return { mesh: createWinterSnowboarder(this.textures) };
      case 'snowman':
        return { mesh: createSnowman(this.textures) };
      case 'train':
        return { mesh: createWinterTrain(this.textures, false) };
      case 'moving_train':
        return { mesh: createWinterTrain(this.textures, true) };
      case 'red_suv':
        return { mesh: createWinterCar(this.textures, 'red_suv') };
      case 'yellow_jeep':
        return { mesh: createWinterCar(this.textures, 'yellow_jeep') };
      case 'blue_car':
        return { mesh: createWinterCar(this.textures, 'blue_car') };
      case 'gift_van':
        return { mesh: createWinterCar(this.textures, 'gift_van') };
      case 'village_warehouse': {
        const rig = createCutsceneVillageSet(this.textures);
        return { mesh: recenterLocalAsset(rig.root) };
      }
      case 'winter_cabin':
        return { mesh: createWinterCabin(this.textures) };
      case 'brick_building':
        return { mesh: recenterLocalAsset(createBrickBuilding(this.textures, -1, 14)) };
      case 'stone_tunnel':
        return { mesh: recenterLocalAsset(createStoneTunnel(this.textures)) };
      case 'winter_billboard':
        return { mesh: recenterLocalAsset(createWinterBillboard(this.textures, -1, 12)) };
      case 'snowdrift_wall':
        return { mesh: recenterLocalAsset(createGiantSnowdriftWall(this.textures, -1, 14)) };
      case 'waterfall_cliff':
        return { mesh: recenterLocalAsset(createWaterfallCliff(this.waterfallMat)) };
      case 'pine_tree':
        return { mesh: createWinterTree(1, false) };
      case 'festive_tree':
        return { mesh: createWinterTree(1, true) };
      case 'lamppost':
        return { mesh: createLamppost(this.textures) };
      case 'candy_cane':
        return { mesh: createCandyCane(this.textures) };
      case 'gift_pile':
        return { mesh: createCutsceneGiftPile(this.textures) };
      case 'crate_gifts':
        return { mesh: createCrateGifts(this.textures) };
      case 'wooden_ramp':
        return { mesh: createWoodenRamp(this.textures, this.rampMat) };
      case 'barrier':
        return { mesh: createRoadblockBarrier(this.textures).root };
      case 'high_gate':
        return { mesh: createHighGate(this.textures) };
      case 'log_pile':
        return { mesh: createLogPile(this.textures) };
      case 'roadside_fence':
        return { mesh: createRoadsideFence(this.textures) };
      case 'cracked_ice':
        return { mesh: createCrackedIcePatch(this.textures, this.iceMat) };
      case 'champagne':
        return { mesh: createPickupMesh(this.textures, false, false) };
      case 'frost_crystal':
        return { mesh: createPickupMesh(this.textures, true, false) };
      case 'heart_pickup':
        return { mesh: createPickupMesh(this.textures, false, true) };
    }
  }

  private createTurboPlume(): THREE.Group {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x6b3f1d,
      roughness: 0.85,
      metalness: 0.05,
    });
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.06, 0), mat);
      puff.position.set(
        (i % 2 === 0 ? -1 : 1) * (0.14 + i * 0.05),
        0.35 + (i % 3) * 0.16,
        0.55 + i * 0.32,
      );
      group.add(puff);
    }
    group.visible = false;
    return group;
  }

  private syncEntitiesWithDocument(doc: CutsceneDocument): void {
    const nextIds = new Set(doc.entities.map((e) => e.id));

    // Remove deleted entities or entities whose assetType changed
    for (const [id, rec] of this.entities.entries()) {
      const match = doc.entities.find((e) => e.id === id);
      if (!nextIds.has(id) || (match && match.assetType !== rec.assetType)) {
        if (this.transformControls?.object === rec.wrapper) {
          this.transformControls.detach();
        }
        this.entityRoot.remove(rec.wrapper);
        this.entities.delete(id);
      }
    }

    // Spawn new entities
    for (const ent of doc.entities) {
      if (this.entities.has(ent.id)) continue;
      const wrapper = new THREE.Group();
      wrapper.userData.studioEntityId = ent.id;
      const built = this.instantiateAsset(ent.assetType);
      built.mesh.traverse((obj) => {
        obj.userData.studioEntityId = ent.id;
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = !this.isSoftwareGl;
          obj.receiveShadow = true;
        }
      });
      wrapper.add(built.mesh);

      let turboPlume: THREE.Group | undefined;
      if (ent.assetType === 'fox') {
        turboPlume = this.createTurboPlume();
        wrapper.add(turboPlume);
      }

      this.entityRoot.add(wrapper);
      this.entities.set(ent.id, {
        id: ent.id,
        assetType: ent.assetType,
        wrapper,
        santaRig: built.santaRig,
        foxRig: built.foxRig,
        turboPlume,
      });
    }

    this.refreshGizmoAttachment();
  }

  private refreshGizmoAttachment(): void {
    if (!this.transformControls) return;
    if (this.cameraMode === 'cutscene' || this.isPlaying) {
      this.transformControls.detach();
      return;
    }
    if (this.gizmoTarget === 'camera_pos') {
      this.transformControls.setMode('translate');
      this.transformControls.attach(this.cameraRigHelper);
      return;
    }
    if (this.gizmoTarget === 'camera_target') {
      this.transformControls.setMode('translate');
      this.transformControls.attach(this.cameraTargetHelper);
      return;
    }
    if (!this.selectedEntityId) {
      this.transformControls.detach();
      return;
    }
    const rec = this.entities.get(this.selectedEntityId);
    if (rec) {
      this.transformControls.setMode(this.gizmoMode);
      this.transformControls.attach(rec.wrapper);
    } else {
      this.transformControls.detach();
    }
  }

  public setDocument(doc: CutsceneDocument): void {
    this.doc = doc;
    this.applyEnvironment(doc.environment);
    this.syncEntitiesWithDocument(doc);
    this.rebuildCameraPathVisuals();
    if (this.currentTime > doc.duration) {
      this.currentTime = doc.duration;
    }
    if (!this.isDraggingGizmo) {
      this.evaluateAndApplyFrame(this.currentTime, 0);
    }
  }

  public setSelectedEntityId(id: string | null): void {
    this.selectedEntityId = id;
    if (id && this.gizmoTarget !== 'entity') {
      this.gizmoTarget = 'entity';
      this.callbacks.onGizmoTargetChange?.('entity');
    }
    this.refreshGizmoAttachment();
  }

  public setGizmoTarget(target: StudioGizmoTarget): void {
    this.gizmoTarget = target;
    this.refreshGizmoAttachment();
  }

  public setCameraMode(mode: StudioCameraMode): void {
    if (this.playbackOnly) return;
    this.cameraMode = mode;
    const isEditor = mode === 'editor';
    this.gridHelper.visible = isEditor;
    this.cameraRigHelper.visible = isEditor;
    this.cameraTargetHelper.visible = isEditor;
    this.cameraAimLine.visible = isEditor;
    this.cameraPathGroup.visible = isEditor;
    if (this.orbitControls) {
      this.orbitControls.enabled = isEditor && !this.isDraggingGizmo;
    }
    this.refreshGizmoAttachment();
  }

  public setGizmoMode(mode: StudioGizmoMode): void {
    this.gizmoMode = mode;
    if (this.transformControls && this.gizmoTarget === 'entity') {
      this.transformControls.setMode(mode);
    }
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (playing && this.currentTime >= this.doc.duration - 0.02) {
      this.currentTime = 0;
    }
    this.refreshGizmoAttachment();
  }

  public setTime(time: number): void {
    this.currentTime = Math.max(0, Math.min(this.doc.duration, time));
    this.evaluateAndApplyFrame(this.currentTime, 0);
  }

  public focusOnEntity(entityId: string): void {
    if (!this.orbitControls) return;
    const rec = this.entities.get(entityId);
    if (!rec) return;
    const p = rec.wrapper.position;
    this.orbitControls.target.set(p.x, p.y + 1.4, p.z);
    this.editorCamera.position.set(p.x + 5.5, p.y + 4.2, p.z + 7.5);
    this.orbitControls.update();
  }

  public snapEditorCameraTo(position: Vec3Tuple, target: Vec3Tuple, fov?: number): void {
    if (!this.orbitControls) return;
    this.editorCamera.position.set(position.x, position.y, position.z);
    this.orbitControls.target.set(target.x, target.y, target.z);
    if (typeof fov === 'number' && Number.isFinite(fov)) {
      this.editorCamera.fov = Math.max(18, Math.min(100, fov));
      this.editorCamera.updateProjectionMatrix();
    }
    this.orbitControls.update();
  }

  public captureEditorCamera(): { position: Vec3Tuple; target: Vec3Tuple; fov: number } {
    const p = this.editorCamera.position;
    const t = this.orbitControls ? this.orbitControls.target : new THREE.Vector3(0, 1.5, 0);
    return {
      position: {
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        z: Number(p.z.toFixed(2)),
      },
      target: {
        x: Number(t.x.toFixed(2)),
        y: Number(t.y.toFixed(2)),
        z: Number(t.z.toFixed(2)),
      },
      fov: Math.round(this.editorCamera.fov),
    };
  }

  private updateAimLinePositions(): void {
    const posAttr = this.cameraAimLine.geometry.attributes.position as THREE.BufferAttribute;
    posAttr.setXYZ(
      0,
      this.cameraRigHelper.position.x,
      this.cameraRigHelper.position.y,
      this.cameraRigHelper.position.z,
    );
    posAttr.setXYZ(
      1,
      this.cameraTargetHelper.position.x,
      this.cameraTargetHelper.position.y,
      this.cameraTargetHelper.position.z,
    );
    posAttr.needsUpdate = true;
  }

  private emitActiveGizmoTransform(): void {
    if (this.gizmoTarget === 'camera_pos' || this.gizmoTarget === 'camera_target') {
      const p = this.cameraRigHelper.position;
      const t = this.cameraTargetHelper.position;
      this.cameraRigHelper.lookAt(t);
      this.updateAimLinePositions();
      this.callbacks.onCameraTransform?.(
        { x: Number(p.x.toFixed(2)), y: Number(Math.max(0.2, p.y).toFixed(2)), z: Number(p.z.toFixed(2)) },
        { x: Number(t.x.toFixed(2)), y: Number(Math.max(-2, t.y).toFixed(2)), z: Number(t.z.toFixed(2)) },
      );
      return;
    }

    if (!this.selectedEntityId || !this.callbacks.onEntityTransform) return;
    const rec = this.entities.get(this.selectedEntityId);
    if (!rec) return;
    const pos = rec.wrapper.position;
    const avgScale = Number(
      Math.max(0.15, Math.min(8, (rec.wrapper.scale.x + rec.wrapper.scale.y + rec.wrapper.scale.z) / 3)).toFixed(2),
    );
    this.callbacks.onEntityTransform(
      this.selectedEntityId,
      {
        x: Number(pos.x.toFixed(2)),
        y: Number(Math.max(-2, pos.y).toFixed(2)),
        z: Number(pos.z.toFixed(2)),
      },
      Number(rec.wrapper.rotation.y.toFixed(3)),
      avgScale,
    );
  }

  private applyCharacterPoseAndAnim(
    rec: SpawnedEntityRecord,
    state: EvaluatedEntityState,
    t: number,
  ): void {
    const pose = state.pose;
    const anim = state.animation;
    const action = state.action;
    const {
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
    } = computeCharacterPoseJoints(pose, anim, action, t);

    if (rec.santaRig) {
      const rig = rec.santaRig;
      rig.body.position.y = bodyY;
      rig.body.rotation.x = bodyPitch;
      rig.body.rotation.z = bodyRoll;
      rig.head.rotation.x = headPitch;
      rig.head.rotation.y = headYaw;
      rig.leftArm.rotation.x = lArmX;
      rig.rightArm.rotation.x = rArmX;
      rig.leftArm.rotation.z = lArmZ;
      rig.rightArm.rotation.z = rArmZ;
      rig.leftLeg.rotation.x = lLegX;
      rig.rightLeg.rotation.x = rLegX;
      rig.angryFaceGroup.visible = state.angryFace || pose === 'angry_fist' || action === 'alarm_react';
    } else if (rec.foxRig) {
      const rig = rec.foxRig;
      rig.body.position.y = bodyY;
      rig.body.rotation.x = bodyPitch;
      rig.body.rotation.z = bodyRoll;
      rig.head.rotation.x = headPitch;
      rig.head.rotation.y = headYaw;
      rig.leftArm.rotation.x = lArmX;
      rig.rightArm.rotation.x = rArmX;
      rig.leftArm.rotation.z = lArmZ;
      rig.rightArm.rotation.z = rArmZ;
      rig.leftLeg.rotation.x = lLegX;
      rig.rightLeg.rotation.x = rLegX;
      rig.tail.rotation.y = Math.sin(t * (anim === 'sprint' ? 14 : 4.5)) * 0.35;
      rig.giftSack.visible = state.hasGiftSack || pose === 'carry_sack' || action === 'grab_sack';
      if (rec.turboPlume) {
        rec.turboPlume.visible = action === 'brown_turbo';
        if (rec.turboPlume.visible) {
          rec.turboPlume.children.forEach((child, idx) => {
            child.position.z = 0.55 + ((t * 6 + idx * 0.35) % 2.1);
            child.rotation.x = t * 4 + idx;
          });
        }
      }
    } else if (
      rec.assetType === 'champagne' ||
      rec.assetType === 'frost_crystal' ||
      rec.assetType === 'heart_pickup'
    ) {
      const inner = rec.wrapper.children[0];
      if (inner) {
        inner.rotation.y = t * 1.9;
        inner.position.y = Math.sin(t * 3.2) * 0.14;
      }
    } else if (
      rec.assetType === 'skier' ||
      rec.assetType === 'snowboarder' ||
      rec.assetType === 'snowman'
    ) {
      const inner = rec.wrapper.children[0];
      if (inner && anim !== 'none') {
        inner.position.y = Math.abs(Math.sin(t * 6)) * 0.16;
        inner.rotation.z = Math.sin(t * 4) * 0.1;
      } else if (inner) {
        inner.position.y = 0;
        inner.rotation.z = 0;
      }
    }
  }

  private evaluateAndApplyFrame(time: number, dt: number): EvaluatedCameraState {
    const frame = evaluateCutsceneAtTime(this.doc, time);

    for (const [id, rec] of this.entities.entries()) {
      const st = frame.entities.get(id);
      if (!st) continue;
      rec.wrapper.visible = st.visible;
      if (!(this.isDraggingGizmo && id === this.selectedEntityId)) {
        rec.wrapper.position.set(st.position.x, st.position.y, st.position.z);
        rec.wrapper.rotation.set(0, st.rotationY, 0);
        rec.wrapper.scale.setScalar(st.scale);
      }
      this.applyCharacterPoseAndAnim(rec, st, time);
    }

    // Apply cutscene camera with FOV, roll, and kinetic shake
    const cam = frame.camera;
    const shakeAmp = cam.shake * 0.32;
    const sx = shakeAmp > 0 ? Math.sin(time * 37.3) * shakeAmp : 0;
    const sy = shakeAmp > 0 ? Math.cos(time * 43.1) * shakeAmp * 0.85 : 0;
    const sz = shakeAmp > 0 ? Math.sin(time * 29.7) * shakeAmp * 0.6 : 0;

    this.cutsceneCamera.position.set(
      cam.position.x + sx,
      cam.position.y + sy,
      cam.position.z + sz,
    );
    if (Math.abs(this.cutsceneCamera.fov - cam.fov) > 0.05) {
      this.cutsceneCamera.fov = cam.fov;
      this.cutsceneCamera.updateProjectionMatrix();
    }
    this.cutsceneCamera.up.set(0, 1, 0);
    this.cutsceneCamera.lookAt(cam.target.x, cam.target.y, cam.target.z);
    if (Math.abs(cam.rollDeg) > 0.05) {
      this.cutsceneCamera.rotateZ(THREE.MathUtils.degToRad(cam.rollDeg));
    }

    // Mirror to 3D Camera Frustum & Aim Target helpers in editor view (unless user is dragging them)
    if (!(this.isDraggingGizmo && this.gizmoTarget === 'camera_pos')) {
      this.cameraRigHelper.position.copy(this.cutsceneCamera.position);
      this.cameraRigHelper.quaternion.copy(this.cutsceneCamera.quaternion);
    }
    if (!(this.isDraggingGizmo && this.gizmoTarget === 'camera_target')) {
      this.cameraTargetHelper.position.set(cam.target.x, cam.target.y, cam.target.z);
    }
    this.updateAimLinePositions();

    // Animate snowfall & shader time
    this.shaderUniforms.uTime.value += dt;
    if (this.snowPoints.visible && dt > 0) {
      const snowSpeed = 2.5 + this.doc.environment.snowIntensity * 3.8;
      const posAttr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      const count = posAttr.count;
      for (let i = 0; i < count; i++) {
        let y = this.snowPositions[i * 3 + 1] - snowSpeed * dt;
        let x = this.snowPositions[i * 3] + Math.sin(time + i) * 0.45 * dt;
        if (y < 0) {
          y = 26 + Math.random() * 3;
          x = (Math.random() - 0.5) * 68;
        }
        this.snowPositions[i * 3] = x;
        this.snowPositions[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    }

    return cam;
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          if (sync) {
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.TIMEOUT_EXPIRED) {
              this.rafId = requestAnimationFrame(poll);
              return;
            }
            gl.deleteSync(sync);
          }
          setTimeout(() => {
            if (!this.disposed) this.rafId = requestAnimationFrame(this.tick);
          }, 80);
        };
        this.rafId = requestAnimationFrame(poll);
        return;
      }
    }
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (nowMs: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.isPlaying) {
      this.currentTime += dt;
      if (this.currentTime >= this.doc.duration) {
        if (this.playbackOnly) {
          this.currentTime = this.doc.duration;
          this.isPlaying = false;
          const cam = this.evaluateAndApplyFrame(this.currentTime, dt);
          this.callbacks.onPlaybackTick?.(this.currentTime, false, cam);
          this.callbacks.onPlaybackComplete?.();
        } else {
          this.currentTime = 0;
        }
      }
    }

    const activeCamState = this.evaluateAndApplyFrame(this.currentTime, dt);

    if (this.orbitControls && this.cameraMode === 'editor') {
      this.orbitControls.update();
    }

    const renderCam = this.cameraMode === 'cutscene' ? this.cutsceneCamera : this.editorCamera;
    this.renderer.render(this.scene, renderCam);

    if (nowMs - this.lastTickEmitMs >= 50) {
      this.lastTickEmitMs = nowMs;
      this.callbacks.onPlaybackTick?.(this.currentTime, this.isPlaying, activeCamState);
    }

    this.scheduleNextTick();
  };

  private readonly handlePointerDown = (ev: PointerEvent): void => {
    this.pointerDownPos = { x: ev.clientX, y: ev.clientY };
  };

  private readonly handlePointerUp = (ev: PointerEvent): void => {
    if (this.cameraMode !== 'editor' || this.isDraggingGizmo) return;
    const dx = ev.clientX - this.pointerDownPos.x;
    const dy = ev.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.editorCamera);

    // 1. Check clicks on 3D Camera Rig, Camera Target, or Camera Keyframe Waypoints first
    const camHits = this.raycaster.intersectObjects(
      [this.cameraRigHelper, this.cameraTargetHelper, this.cameraPathGroup],
      true,
    );
    for (const hit of camHits) {
      if (typeof hit.object.userData.studioCameraKeyframeId === 'string') {
        const kfId = hit.object.userData.studioCameraKeyframeId;
        this.gizmoTarget = 'camera_pos';
        this.callbacks.onSelectCameraKeyframe?.(kfId);
        this.callbacks.onGizmoTargetChange?.('camera_pos');
        this.refreshGizmoAttachment();
        return;
      }
      if (hit.object.userData.studioCameraTarget) {
        this.gizmoTarget = 'camera_target';
        this.callbacks.onGizmoTargetChange?.('camera_target');
        this.refreshGizmoAttachment();
        return;
      }
      if (hit.object.userData.studioCameraRig) {
        this.gizmoTarget = 'camera_pos';
        this.callbacks.onGizmoTargetChange?.('camera_pos');
        this.refreshGizmoAttachment();
        return;
      }
    }

    // 2. Otherwise check clicks on scene entities
    const hits = this.raycaster.intersectObjects(this.entityRoot.children, true);
    let foundId: string | null = null;
    for (const hit of hits) {
      let curr: THREE.Object3D | null = hit.object;
      while (curr) {
        if (typeof curr.userData.studioEntityId === 'string') {
          foundId = curr.userData.studioEntityId;
          break;
        }
        curr = curr.parent;
      }
      if (foundId) break;
    }

    this.gizmoTarget = 'entity';
    this.callbacks.onGizmoTargetChange?.('entity');
    this.setSelectedEntityId(foundId);
    this.callbacks.onSelectEntity?.(foundId);
  };

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.editorCamera.aspect = width / height;
    this.editorCamera.updateProjectionMatrix();
    this.cutsceneCamera.aspect = width / height;
    this.cutsceneCamera.updateProjectionMatrix();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);

    this.transformControls?.detach();
    this.transformControls?.dispose();
    this.orbitControls?.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints || (obj as THREE.LineSegments).isLineSegments) {
        const renderable = obj as THREE.Mesh;
        renderable.geometry?.dispose();
        const mat = renderable.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });

    this.envRT.dispose();
    this.iceMat.dispose();
    this.rampMat.dispose();
    this.waterfallMat.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
