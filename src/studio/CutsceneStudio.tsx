import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  Clock,
  CloudDownload,
  CloudUpload,
  Copy,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Film,
  FlaskConical,
  FolderOpen,
  Gamepad2,
  Layers,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Maximize2,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  CutsceneStudioEngine,
  type StudioCameraMode,
  type StudioGizmoMode,
  type StudioGizmoTarget,
} from './CutsceneStudioEngine';
import { ScenarioTesterMode } from './ScenarioTesterMode';
import {
  ACTION_OPTIONS,
  ANIM_OPTIONS,
  ASSET_CATEGORY_LABELS,
  GROUND_PRESET_OPTIONS,
  POSE_OPTIONS,
  SCENE_DURATION_PRESETS,
  STUDIO_ASSET_CATALOG,
  TIME_OF_DAY_OPTIONS,
  USAGE_SLOT_OPTIONS,
  buildDriveFileName,
  createDefaultCutsceneDocument,
  createStudioId,
  evaluateCutsceneAtTime,
  getAdjacentCameraKeyframe,
  getAssetLabel,
  isCharacterAsset,
  moveCameraKeyframeTime,
  parseCutsceneJson,
  serializeCutscene,
  updateCutsceneDuration,
  type CameraKeyframe,
  type CharacterActionId,
  type CharacterAnimId,
  type CharacterPoseId,
  type CutsceneDocument,
  type CutsceneUsageSlot,
  type EasingKind,
  type EntityKeyframe,
  type EvaluatedCameraState,
  type StudioAssetCategory,
  type StudioAssetType,
  type StudioEntity,
  type Vec3Tuple,
} from './cutsceneSchema';
import {
  listRegisteredCutscenes,
  registerCutsceneForGame,
  removeRegisteredCutscene,
} from './cutsceneRegistry';
import {
  deleteCutsceneFromDrive,
  downloadCutsceneFromDrive,
  listCutscenesFromDrive,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  subscribeGoogleDriveAuth,
  uploadCutsceneToDrive,
  type DriveCutsceneFileSummary,
} from './googleDrive';

interface CutsceneStudioProps {
  onExitToGame: () => void;
}

type DockTab = 'assets' | 'entity' | 'camera' | 'env';
type StudioWorkMode = 'editor' | 'tester';

function getInitialStudioWorkMode(): StudioWorkMode {
  if (typeof window === 'undefined') return 'editor';
  const params = new URLSearchParams(window.location.search);
  return params.get('tab') === 'tester' ? 'tester' : 'editor';
}

interface PendingConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

function GoogleLogoSvg() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.64 0 3.12.56 4.28 1.66l3.21-3.21C17.55 1.69 15.02.72 12 .72 7.45.72 3.53 3.33 1.63 7.13l3.74 2.9C6.25 7.14 8.89 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.44a5.51 5.51 0 0 1-2.39 3.61l3.69 2.86c2.16-1.99 3.75-4.92 3.75-8.66z"
      />
      <path
        fill="#FBBC05"
        d="M5.37 14.03a7.17 7.17 0 0 1 0-4.06l-3.74-2.9a11.27 11.27 0 0 0 0 9.86l3.74-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23.28c3.04 0 5.59-1.01 7.45-2.73l-3.69-2.86c-1.02.69-2.33 1.1-3.76 1.1-3.11 0-5.75-2.1-6.63-4.99l-3.74 2.9C3.53 20.67 7.45 23.28 12 23.28z"
      />
    </svg>
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function CutsceneStudio({ onExitToGame }: CutsceneStudioProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CutsceneStudioEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [doc, setDoc] = useState<CutsceneDocument>(() => createDefaultCutsceneDocument());
  const docRef = useRef<CutsceneDocument>(doc);
  docRef.current = doc;

  const [studioMode, setStudioMode] = useState<StudioWorkMode>(getInitialStudioWorkMode);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>('ent_fox');
  const [activeTab, setActiveTab] = useState<DockTab>('assets');
  const [assetCategory, setAssetCategory] = useState<StudioAssetCategory>('characters');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [cameraMode, setCameraMode] = useState<StudioCameraMode>('editor');
  const [gizmoMode, setGizmoMode] = useState<StudioGizmoMode>('translate');
  const [gizmoTarget, setGizmoTarget] = useState<StudioGizmoTarget>('entity');
  const [scaleKeysWithDuration, setScaleKeysWithDuration] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;

  const timelineTrackRef = useRef<HTMLDivElement | null>(null);
  const [draggingCamKfId, setDraggingCamKfId] = useState<string | null>(null);

  const [liveCameraState, setLiveCameraState] = useState<EvaluatedCameraState>(() =>
    evaluateCutsceneAtTime(createDefaultCutsceneDocument(), 0).camera,
  );
  const [selectedCamKfId, setSelectedCamKfId] = useState<string | null>('cam_0');
  const selectedCamKfIdRef = useRef<string | null>('cam_0');
  selectedCamKfIdRef.current = selectedCamKfId;

  // Google Drive & Game Registry state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveCutsceneFileSummary[]>([]);
  const [registeredScenes, setRegisteredScenes] = useState<CutsceneDocument[]>(() =>
    listRegisteredCutscenes(),
  );
  const [toast, setToast] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const showToast = useCallback((kind: 'info' | 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Subscribe Firebase Google Auth (token lives strictly in-memory in googleDrive.ts)
  useEffect(() => {
    return subscribeGoogleDriveAuth((user) => {
      setGoogleUser(user);
    });
  }, []);

  // Mount Three.js Studio Engine only while in Editor mode (disposes cleanly during Tester Mode so only 1 WebGLRenderer runs!)
  useEffect(() => {
    if (studioMode !== 'editor') return;
    const container = mountRef.current;
    if (!container) return;

    const engine = new CutsceneStudioEngine(
      container,
      docRef.current,
      {
        onSelectEntity: (id) => {
          setSelectedEntityId(id);
          if (id) setActiveTab('entity');
        },
        onGizmoTargetChange: (target) => {
          setGizmoTarget(target);
          if (target === 'camera_pos' || target === 'camera_target') {
            setActiveTab('camera');
          }
        },
        onSelectCameraKeyframe: (kfId) => {
          const match = docRef.current.cameraKeyframes.find((k) => k.id === kfId);
          if (match) {
            setSelectedCamKfId(kfId);
            setActiveTab('camera');
            setCurrentTime(match.time);
            engine.setTime(match.time);
          }
        },
        onCameraTransform: (position, target) => {
          const tNow = round2(currentTimeRef.current);
          setDoc((prev) => {
            // Update keyframe at current time (within 0.15s) OR selected keyframe if close; otherwise create one at tNow
            const nearKf =
              prev.cameraKeyframes.find((k) => Math.abs(k.time - tNow) < 0.15) ??
              null;
            if (nearKf) {
              setSelectedCamKfId(nearKf.id);
              return {
                ...prev,
                cameraKeyframes: prev.cameraKeyframes.map((k) =>
                  k.id === nearKf.id
                    ? {
                        ...k,
                        position,
                        target,
                        attachToEntityId: null,
                        lookAtEntityId: null,
                      }
                    : k,
                ),
              };
            }
            const refKf =
              prev.cameraKeyframes.find((k) => k.id === selectedCamKfIdRef.current) ??
              prev.cameraKeyframes[0];
            const created: CameraKeyframe = {
              id: createStudioId('ckf'),
              time: tNow,
              position,
              target,
              fov: refKf?.fov ?? 48,
              rollDeg: refKf?.rollDeg ?? 0,
              shake: refKf?.shake ?? 0,
              attachToEntityId: null,
              attachOffset: refKf ? { ...refKf.attachOffset } : { x: 0, y: 2.5, z: 5.5 },
              lookAtEntityId: null,
              lookAtOffsetY: refKf?.lookAtOffsetY ?? 1.5,
              easing: 'smooth',
              caption: refKf?.caption ?? '',
              fxOverride: refKf?.fxOverride ?? 'none',
            };
            setSelectedCamKfId(created.id);
            return {
              ...prev,
              cameraKeyframes: [...prev.cameraKeyframes, created].sort((a, b) => a.time - b.time),
            };
          });
        },
        onEntityTransform: (entityId, position, rotationY, scale) => {
          const tNow = currentTimeRef.current;
          setDoc((prev) => ({
            ...prev,
            entities: prev.entities.map((ent) => {
              if (ent.id !== entityId) return ent;
              const matchKf = ent.keyframes.find((k) => Math.abs(k.time - tNow) < 0.12);
              if (matchKf) {
                return {
                  ...ent,
                  position,
                  rotationY,
                  scale,
                  keyframes: ent.keyframes.map((k) =>
                    k.id === matchKf.id ? { ...k, position, rotationY, scale } : k,
                  ),
                };
              }
              return { ...ent, position, rotationY, scale };
            }),
          }));
        },
        onPlaybackTick: (time, playing, camState) => {
          setCurrentTime(time);
          setIsPlaying(playing);
          setLiveCameraState(camState);
        },
      },
      false,
    );

    engineRef.current = engine;
    engine.setSelectedEntityId(docRef.current.entities[0]?.id ?? null);
    engine.setTime(currentTimeRef.current);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [studioMode]);

  // Push doc updates into Three.js Engine
  useEffect(() => {
    engineRef.current?.setDocument(doc);
    setLiveCameraState(evaluateCutsceneAtTime(doc, currentTimeRef.current).camera);
  }, [doc]);

  useEffect(() => {
    engineRef.current?.setSelectedEntityId(selectedEntityId);
  }, [selectedEntityId]);

  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    engineRef.current?.setGizmoMode(gizmoMode);
  }, [gizmoMode]);

  useEffect(() => {
    engineRef.current?.setGizmoTarget(gizmoTarget);
  }, [gizmoTarget]);

  // Keyboard shortcuts (Space play/pause, G/R/S gizmo)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        setIsPlaying((prev) => {
          const next = !prev;
          engineRef.current?.setPlaying(next);
          if (next) setCameraMode('cutscene');
          return next;
        });
      } else if (ev.code === 'KeyG') {
        setGizmoMode('translate');
      } else if (ev.code === 'KeyR') {
        setGizmoMode('rotate');
      } else if (ev.code === 'KeyS') {
        setGizmoMode('scale');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedEntity = useMemo(
    () => doc.entities.find((e) => e.id === selectedEntityId) ?? null,
    [doc.entities, selectedEntityId],
  );

  const sortedCamKeyframes = useMemo(
    () => [...doc.cameraKeyframes].sort((a, b) => a.time - b.time),
    [doc.cameraKeyframes],
  );

  const activeCamKeyframe = useMemo(() => {
    if (sortedCamKeyframes.length === 0) return null;
    const byId = sortedCamKeyframes.find((k) => k.id === selectedCamKfId);
    if (byId) return byId;
    return sortedCamKeyframes[0];
  }, [sortedCamKeyframes, selectedCamKfId]);

  // Playback & Scrubbing helpers
  const handleTogglePlay = useCallback(() => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (next) setCameraMode('cutscene');
    engineRef.current?.setPlaying(next);
  }, [isPlaying]);

  const handleScrub = useCallback((nextTime: number) => {
    const clamped = Math.max(0, Math.min(docRef.current.duration, round2(nextTime)));
    setCurrentTime(clamped);
    engineRef.current?.setTime(clamped);
    setLiveCameraState(evaluateCutsceneAtTime(docRef.current, clamped).camera);
  }, []);

  // Entity CRUD
  const handleAddAsset = useCallback((assetType: StudioAssetType) => {
    const def = STUDIO_ASSET_CATALOG.find((a) => a.type === assetType);
    const id = createStudioId('ent');
    const offsetAngle = Math.random() * Math.PI * 2;
    const radius = 2.2 + Math.random() * 3.5;
    const newEnt: StudioEntity = {
      id,
      name: def?.label ?? getAssetLabel(assetType),
      assetType,
      position: {
        x: round2(Math.cos(offsetAngle) * radius),
        y: assetType === 'champagne' || assetType === 'heart_pickup' || assetType === 'frost_crystal' ? 0.9 : 0,
        z: round2(Math.sin(offsetAngle) * radius),
      },
      rotationY: 0,
      scale: def?.defaultScale ?? 1,
      pose: 'neutral',
      animation: def?.isCharacter ? 'idle' : 'none',
      action: 'none',
      visible: true,
      angryFace: false,
      hasGiftSack: assetType === 'fox',
      keyframes: [],
    };
    setDoc((prev) => ({ ...prev, entities: [...prev.entities, newEnt] }));
    setSelectedEntityId(id);
    setActiveTab('entity');
    showToast('ok', `Добавлен объект: ${newEnt.name}`);
  }, [showToast]);

  const updateSelectedEntity = useCallback(
    (updater: (ent: StudioEntity) => StudioEntity) => {
      if (!selectedEntityId) return;
      setDoc((prev) => ({
        ...prev,
        entities: prev.entities.map((e) => (e.id === selectedEntityId ? updater(e) : e)),
      }));
    },
    [selectedEntityId],
  );

  const handleDuplicateEntity = useCallback((ent: StudioEntity) => {
    const id = createStudioId('ent');
    const copy: StudioEntity = {
      ...ent,
      id,
      name: `${ent.name} (копия)`,
      position: { x: round2(ent.position.x + 1.8), y: ent.position.y, z: round2(ent.position.z + 1.2) },
      keyframes: ent.keyframes.map((k) => ({
        ...k,
        id: createStudioId('ekf'),
        position: { x: round2(k.position.x + 1.8), y: k.position.y, z: round2(k.position.z + 1.2) },
      })),
    };
    setDoc((prev) => ({ ...prev, entities: [...prev.entities, copy] }));
    setSelectedEntityId(id);
  }, []);

  const handleDeleteEntity = useCallback((id: string) => {
    setDoc((prev) => ({
      ...prev,
      entities: prev.entities.filter((e) => e.id !== id),
      cameraKeyframes: prev.cameraKeyframes.map((ck) => ({
        ...ck,
        attachToEntityId: ck.attachToEntityId === id ? null : ck.attachToEntityId,
        lookAtEntityId: ck.lookAtEntityId === id ? null : ck.lookAtEntityId,
      })),
    }));
    if (selectedEntityId === id) setSelectedEntityId(null);
  }, [selectedEntityId]);

  const handleRecordEntityKeyframe = useCallback(() => {
    if (!selectedEntity) {
      showToast('info', 'Сначала выберите объект в сцене.');
      return;
    }
    const t = round2(currentTime);
    const frame = evaluateCutsceneAtTime(doc, t);
    const evaluated = frame.entities.get(selectedEntity.id);
    const kf: EntityKeyframe = {
      id: createStudioId('ekf'),
      time: t,
      position: { ...(evaluated ? evaluated.position : selectedEntity.position) },
      rotationY: round2(evaluated ? evaluated.rotationY : selectedEntity.rotationY),
      scale: round2(evaluated ? evaluated.scale : selectedEntity.scale),
      pose: selectedEntity.pose,
      animation: selectedEntity.animation,
      action: selectedEntity.action,
      visible: selectedEntity.visible,
      angryFace: selectedEntity.angryFace,
      hasGiftSack: selectedEntity.hasGiftSack,
      easing: 'smooth',
    };

    updateSelectedEntity((ent) => {
      const filtered = ent.keyframes.filter((k) => Math.abs(k.time - t) > 0.1);
      return {
        ...ent,
        keyframes: [...filtered, kf].sort((a, b) => a.time - b.time),
      };
    });
    showToast('ok', `Ключ «${selectedEntity.name}» записан на ${t.toFixed(1)}с`);
  }, [selectedEntity, currentTime, doc, updateSelectedEntity, showToast]);

  const handleDeleteEntityKeyframe = useCallback(
    (kfId: string) => {
      updateSelectedEntity((ent) => ({
        ...ent,
        keyframes: ent.keyframes.filter((k) => k.id !== kfId),
      }));
    },
    [updateSelectedEntity],
  );

  // Camera Keyframes
  const handleRecordCameraKeyframe = useCallback(() => {
    const t = round2(currentTime);
    const captured = engineRef.current?.captureEditorCamera();
    const base = activeCamKeyframe;
    const newKf: CameraKeyframe = {
      id: createStudioId('ckf'),
      time: t,
      position: captured?.position ?? { x: 0, y: 4.5, z: 11 },
      target: captured?.target ?? { x: 0, y: 1.5, z: 0 },
      fov: base?.fov ?? captured?.fov ?? 48,
      rollDeg: base?.rollDeg ?? 0,
      shake: base?.shake ?? 0,
      attachToEntityId: null,
      attachOffset: base ? { ...base.attachOffset } : { x: 0, y: 2.6, z: 5.5 },
      lookAtEntityId: null,
      lookAtOffsetY: base?.lookAtOffsetY ?? 1.5,
      easing: 'smooth',
      caption: base?.caption ?? '',
      fxOverride: base?.fxOverride ?? 'none',
    };
    setDoc((prev) => {
      const filtered = prev.cameraKeyframes.filter((k) => Math.abs(k.time - t) > 0.1);
      return {
        ...prev,
        cameraKeyframes: [...filtered, newKf].sort((a, b) => a.time - b.time),
      };
    });
    setSelectedCamKfId(newKf.id);
    setActiveTab('camera');
    showToast('ok', `Ключ камеры записан на ${t.toFixed(1)}с`);
  }, [currentTime, activeCamKeyframe, showToast]);

  const handleUpdateSelectedCamKfFromView = useCallback(() => {
    if (!activeCamKeyframe) return;
    const captured = engineRef.current?.captureEditorCamera();
    if (!captured) return;
    const targetId = activeCamKeyframe.id;
    setDoc((prev) => ({
      ...prev,
      cameraKeyframes: prev.cameraKeyframes.map((k) =>
        k.id === targetId
          ? {
              ...k,
              position: captured.position,
              target: captured.target,
              attachToEntityId: null,
              lookAtEntityId: null,
            }
          : k,
      ),
    }));
    showToast('ok', `Позиция ключа (${activeCamKeyframe.time.toFixed(1)}с) обновлена из вида`);
  }, [activeCamKeyframe, showToast]);

  const handleStepCameraKeyframe = useCallback(
    (dir: -1 | 1) => {
      const target = getAdjacentCameraKeyframe(docRef.current, currentTimeRef.current, dir);
      if (!target) return;
      setSelectedCamKfId(target.id);
      handleScrub(target.time);
      const frame = evaluateCutsceneAtTime(docRef.current, target.time);
      if (cameraMode === 'editor') {
        engineRef.current?.snapEditorCameraTo(frame.camera.position, frame.camera.target, frame.camera.fov);
      }
    },
    [cameraMode, handleScrub],
  );

  const handleJumpEditorToKeyframe = useCallback(
    (ck: CameraKeyframe) => {
      setSelectedCamKfId(ck.id);
      handleScrub(ck.time);
      const frame = evaluateCutsceneAtTime(docRef.current, ck.time);
      engineRef.current?.snapEditorCameraTo(frame.camera.position, frame.camera.target, frame.camera.fov);
    },
    [handleScrub],
  );

  const handleChangeSceneDuration = useCallback(
    (nextDuration: number) => {
      setDoc((prev) => updateCutsceneDuration(prev, nextDuration, scaleKeysWithDuration));
      if (currentTimeRef.current > nextDuration) {
        handleScrub(nextDuration);
      }
    },
    [scaleKeysWithDuration, handleScrub],
  );

  const handleStartDragCamKf = useCallback(
    (kfId: string, ev: React.PointerEvent<HTMLButtonElement>) => {
      ev.stopPropagation();
      ev.currentTarget.setPointerCapture(ev.pointerId);
      setDraggingCamKfId(kfId);
      setSelectedCamKfId(kfId);
      setActiveTab('camera');
    },
    [],
  );

  const handleMoveDragCamKf = useCallback(
    (kfId: string, ev: React.PointerEvent<HTMLButtonElement>) => {
      if (draggingCamKfId !== kfId) return;
      const track = timelineTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const nextTime = round2(ratio * docRef.current.duration);
      setDoc((prev) => moveCameraKeyframeTime(prev, kfId, nextTime));
      handleScrub(nextTime);
    },
    [draggingCamKfId, handleScrub],
  );

  const handleEndDragCamKf = useCallback(
    (kfId: string, ev: React.PointerEvent<HTMLButtonElement>) => {
      if (draggingCamKfId !== kfId) return;
      if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
        ev.currentTarget.releasePointerCapture(ev.pointerId);
      }
      setDraggingCamKfId(null);
    },
    [draggingCamKfId],
  );

  const updateActiveCameraKeyframe = useCallback(
    (updater: (kf: CameraKeyframe) => CameraKeyframe) => {
      if (!activeCamKeyframe) return;
      const targetId = activeCamKeyframe.id;
      setDoc((prev) => ({
        ...prev,
        cameraKeyframes: prev.cameraKeyframes
          .map((k) => (k.id === targetId ? updater(k) : k))
          .sort((a, b) => a.time - b.time),
      }));
    },
    [activeCamKeyframe],
  );

  const handleDeleteCameraKeyframe = useCallback((id: string) => {
    setDoc((prev) => {
      if (prev.cameraKeyframes.length <= 1) return prev;
      return {
        ...prev,
        cameraKeyframes: prev.cameraKeyframes.filter((k) => k.id !== id),
      };
    });
  }, []);

  // Local JSON Save / Load
  const handleExportLocalJson = useCallback(() => {
    const json = serializeCutscene(doc);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildDriveFileName(doc);
    a.click();
    URL.revokeObjectURL(url);
    showToast('ok', `Сохранён файл ${buildDriveFileName(doc)}`);
  }, [doc, showToast]);

  const handleImportLocalFile = useCallback(
    async (ev: React.ChangeEvent<HTMLInputElement>) => {
      const file = ev.target.files?.[0];
      ev.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = parseCutsceneJson(text);
        setDoc(parsed);
        setSelectedEntityId(parsed.entities[0]?.id ?? null);
        setSelectedCamKfId(parsed.cameraKeyframes[0]?.id ?? null);
        handleScrub(0);
        showToast('ok', `Загружена сцена #${parsed.sceneNumber} «${parsed.title}»`);
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : 'Ошибка чтения файла');
      }
    },
    [handleScrub, showToast],
  );

  // Bind to Game Scenario Registry
  const handleRegisterToGame = useCallback(
    (sceneToBind: CutsceneDocument) => {
      registerCutsceneForGame(sceneToBind);
      setRegisteredScenes(listRegisteredCutscenes());
      const slotLabel = USAGE_SLOT_OPTIONS.find((s) => s.id === sceneToBind.usageSlot)?.label ?? sceneToBind.usageSlot;
      showToast('ok', `Сцена #${sceneToBind.sceneNumber} подключена в игру → «${slotLabel}»`);
    },
    [showToast],
  );

  // Google Drive Auth & Operations (with mandatory confirmation dialogs for overwrite/delete!)
  const handleGoogleSignIn = useCallback(async () => {
    setDriveBusy(true);
    try {
      const { user } = await signInWithGoogleDrive();
      setGoogleUser(user);
      showToast('ok', `Подключён Google Диск: ${user.email ?? user.displayName ?? 'Аккаунт'}`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Не удалось войти в Google');
    } finally {
      setDriveBusy(false);
    }
  }, [showToast]);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutGoogleDrive();
    setGoogleUser(null);
    setDriveFiles([]);
    showToast('info', 'Сессия Google Диска завершена.');
  }, [showToast]);

  const performDriveUpload = useCallback(
    async (existingId?: string) => {
      setDriveBusy(true);
      try {
        const saved = await uploadCutsceneToDrive(docRef.current, existingId);
        setDoc((prev) => ({ ...prev, driveFileId: saved.id }));
        showToast('ok', `Выгружено на Google Диск: ${saved.name}`);
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : 'Ошибка выгрузки на Google Диск');
      } finally {
        setDriveBusy(false);
      }
    },
    [showToast],
  );

  const handleClickUploadToDrive = useCallback(() => {
    const fileName = buildDriveFileName(doc);
    if (doc.driveFileId) {
      // Mandatory custom confirmation modal before overwriting an existing Google Drive file!
      setPendingConfirm({
        title: 'Перезаписать файл на Google Диске?',
        description: `Сцена #${doc.sceneNumber} «${doc.title}» уже сохранена на Google Диске. Обновить существующий файл «${fileName}»?`,
        confirmLabel: 'Перезаписать файл',
        onConfirm: async () => {
          setPendingConfirm(null);
          await performDriveUpload(doc.driveFileId);
        },
      });
    } else {
      setPendingConfirm({
        title: 'Сохранить сцену на Google Диск?',
        description: `Будет создан отдельный файл «${fileName}» в вашем Google Диске (номер сцены: #${doc.sceneNumber}, слот: ${doc.usageSlot}).`,
        confirmLabel: 'Выгрузить на Диск',
        onConfirm: async () => {
          setPendingConfirm(null);
          await performDriveUpload(undefined);
        },
      });
    }
  }, [doc, performDriveUpload]);

  const handleOpenDriveBrowser = useCallback(async () => {
    setDriveModalOpen(true);
    setDriveBusy(true);
    try {
      const files = await listCutscenesFromDrive();
      setDriveFiles(files);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Не удалось загрузить список файлов');
    } finally {
      setDriveBusy(false);
    }
  }, [showToast]);

  const handleLoadFromDrive = useCallback(
    async (file: DriveCutsceneFileSummary, alsoRegisterInGame: boolean) => {
      setDriveBusy(true);
      try {
        const loaded = await downloadCutsceneFromDrive(file.id);
        if (alsoRegisterInGame) {
          registerCutsceneForGame(loaded);
          setRegisteredScenes(listRegisteredCutscenes());
          showToast('ok', `Сцена #${loaded.sceneNumber} загружена с Диска и подключена в игру!`);
        } else {
          setDoc(loaded);
          setSelectedEntityId(loaded.entities[0]?.id ?? null);
          setSelectedCamKfId(loaded.cameraKeyframes[0]?.id ?? null);
          handleScrub(0);
          setDriveModalOpen(false);
          showToast('ok', `Открыта сцена #${loaded.sceneNumber} «${loaded.title}»`);
        }
      } catch (err) {
        showToast('err', err instanceof Error ? err.message : 'Ошибка загрузки файла с Диска');
      } finally {
        setDriveBusy(false);
      }
    },
    [handleScrub, showToast],
  );

  const handleRequestDeleteDriveFile = useCallback(
    (file: DriveCutsceneFileSummary) => {
      // Mandatory custom confirmation modal before deleting a Google Drive file!
      setPendingConfirm({
        title: 'Удалить файл с Google Диска?',
        description: `Файл «${file.name}» будет безвозвратно удалён из вашего Google Диска. Продолжить?`,
        confirmLabel: 'Удалить файл',
        danger: true,
        onConfirm: async () => {
          setPendingConfirm(null);
          setDriveBusy(true);
          try {
            await deleteCutsceneFromDrive(file.id);
            setDriveFiles((prev) => prev.filter((f) => f.id !== file.id));
            if (docRef.current.driveFileId === file.id) {
              setDoc((prev) => ({ ...prev, driveFileId: undefined }));
            }
            showToast('ok', `Удалён файл: ${file.name}`);
          } catch (err) {
            showToast('err', err instanceof Error ? err.message : 'Ошибка удаления файла');
          } finally {
            setDriveBusy(false);
          }
        },
      });
    },
    [showToast],
  );

  // Active FX computation (global env OR per-keyframe override)
  const fxNvg = doc.environment.nvgEnabled || liveCameraState.fxOverride === 'nvg';
  const fxSepia = !fxNvg && (doc.environment.sepiaEnabled || liveCameraState.fxOverride === 'sepia');
  const fxAlarm = doc.environment.alarmEnabled || liveCameraState.fxOverride === 'alarm';
  const showLetterbox = doc.environment.letterboxEnabled && cameraMode === 'cutscene';

  const catalogByCat = useMemo(
    () => STUDIO_ASSET_CATALOG.filter((a) => a.category === assetCategory),
    [assetCategory],
  );

  const handleOpenSceneFromTester = useCallback(
    (sceneToEdit: CutsceneDocument) => {
      setDoc(sceneToEdit);
      setSelectedEntityId(sceneToEdit.entities[0]?.id ?? null);
      setSelectedCamKfId(sceneToEdit.cameraKeyframes[0]?.id ?? null);
      setCurrentTime(0);
      setStudioMode('editor');
      showToast('ok', `Открыта сцена #${sceneToEdit.sceneNumber} «${sceneToEdit.title}»`);
    },
    [showToast],
  );

  return (
    <div className="fixed inset-0 h-[100dvh] w-[100dvw] overflow-hidden bg-[#080d18] text-slate-100 select-none font-sans">
      {studioMode === 'editor' && (
        <>
          {/* Isolated 3D Viewport Canvas */}
          <div
            ref={mountRef}
            className="fixed inset-0 h-[100dvh] w-[100dvw]"
            style={{
              filter: fxNvg
                ? 'grayscale(1) sepia(1) hue-rotate(74deg) saturate(3.2) contrast(1.22) brightness(0.96)'
                : fxSepia
                  ? 'sepia(0.82) contrast(1.08) brightness(0.95)'
                  : undefined,
            }}
          />

      {/* Post-FX Visual Overlays (zero backdrop-filter!) */}
      {fxNvg && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(16,185,129,0.06) 35%, rgba(2,28,16,0.68) 100%)',
          }}
        >
          <div className="absolute top-24 right-4 rounded border border-emerald-400/60 bg-emerald-950/85 px-2.5 py-1 font-mono text-[11px] font-bold tracking-widest text-emerald-300">
            ПНВ АКТИВЕН // NVG-G3
          </div>
        </div>
      )}

      {fxAlarm && (
        <div
          className="pointer-events-none fixed inset-0 z-10 border-[6px] border-red-500/75"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239,68,68,0.45)',
          }}
        />
      )}

      {showLetterbox && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-12 z-10 h-8 bg-black/95" />
          <div
            className="pointer-events-none fixed inset-x-0 z-10 h-8 bg-black/95"
            style={{ bottom: dockCollapsed ? '60px' : '276px' }}
          />
        </>
      )}

      {/* Active Cutscene Subtitle Preview */}
      {liveCameraState.caption && cameraMode === 'cutscene' && (
        <div
          className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-6"
          style={{ bottom: dockCollapsed ? '78px' : '294px' }}
        >
          <div className="max-w-2xl rounded-lg border border-amber-300/35 bg-[#090e1a]/92 px-5 py-2 text-center text-sm font-bold tracking-wide text-amber-50 shadow-xl">
            {liveCameraState.caption}
          </div>
        </div>
      )}

        </>
      )}

      {/* TOP CINEMA STUDIO HEADER BAR */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-12 items-center justify-between gap-2 border-b border-slate-700/80 bg-[#0b1220]/96 px-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExitToGame}
            className="flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 font-bold text-slate-100 hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <Gamepad2 className="h-3.5 w-3.5 text-sky-400" />
            <span>В игру</span>
          </button>

          {/* Studio Mode Switcher: Cutscene Editor vs QA Tester Mode (Studio-only!) */}
          <div
            role="tablist"
            aria-label="Режим работы студии"
            className="flex items-center rounded-md border border-slate-700 bg-slate-900 p-0.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'editor'}
              data-testid="studio-tab-editor"
              onClick={() => setStudioMode('editor')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                studioMode === 'editor'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Clapperboard className="h-3.5 w-3.5" />
              <span>Редактор сцен</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'tester'}
              data-testid="studio-tab-tester"
              onClick={() => {
                setIsPlaying(false);
                setRegisteredScenes(listRegisteredCutscenes());
                setStudioMode('tester');
              }}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                studioMode === 'tester'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Режим тестировщика</span>
            </button>
          </div>

          {studioMode === 'editor' ? (
            <>
              <div className="h-5 w-px bg-slate-700 shrink-0" />

              {/* Scene Number */}
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-slate-400 font-semibold">№</span>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={doc.sceneNumber}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      sceneNumber: Math.max(
                        1,
                        Math.min(999, Number.parseInt(e.target.value, 10) || 1),
                      ),
                    }))
                  }
                  className="w-12 rounded border border-slate-600 bg-slate-900 px-1.5 py-1 text-center font-mono font-bold text-amber-300 focus:border-sky-400 focus:outline-none"
                />
              </label>

              {/* Scene Title */}
              <input
                type="text"
                value={doc.title}
                onChange={(e) =>
                  setDoc((prev) => ({ ...prev, title: e.target.value.slice(0, 80) }))
                }
                placeholder="Название сцены..."
                className="w-32 sm:w-40 min-w-0 rounded border border-slate-600 bg-slate-900 px-2 py-1 font-semibold text-white focus:border-sky-400 focus:outline-none"
              />

              {/* Game Usage Slot */}
              <select
                value={doc.usageSlot}
                onChange={(e) =>
                  setDoc((prev) => ({ ...prev, usageSlot: e.target.value as CutsceneUsageSlot }))
                }
                title="Где используется в игровом сценарии"
                className="hidden md:block w-36 xl:w-44 min-w-0 truncate rounded border border-slate-600 bg-slate-900 px-2 py-1 font-medium text-sky-200 focus:border-sky-400 focus:outline-none"
              >
                {USAGE_SLOT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-300 truncate">
              <div className="h-5 w-px bg-slate-700 shrink-0" />
              <span className="truncate font-semibold text-sky-200">
                Общий сценарий игры · выбор любого тура, кат-сцены и акта (только в студии)
              </span>
            </div>
          )}
        </div>

        {/* Right Action Strip: Bind to Game, Local JSON, Google Drive (Editor Mode) */}
        {studioMode === 'editor' ? (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleRegisterToGame(doc)}
            title="Подключить эту кат-сцену в выбранный слот игры"
            className="flex items-center gap-1 rounded-md border border-emerald-500/60 bg-emerald-700/80 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-600 cursor-pointer"
          >
            <Film className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Подключить в игру</span>
          </button>

          <button
            type="button"
            onClick={handleExportLocalJson}
            title="Скачать локальный JSON файл сцены"
            className="flex items-center gap-1 rounded-md border border-slate-600 bg-slate-800 px-2 py-1.5 font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-300" />
            <span className="hidden 2xl:inline">JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Загрузить локальный JSON файл сцены"
            className="flex items-center gap-1 rounded-md border border-slate-600 bg-slate-800 px-2 py-1.5 font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-slate-300" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.santa-scene.json,application/json"
            onChange={handleImportLocalFile}
            className="hidden"
          />

          <div className="h-5 w-px bg-slate-700" />

          {/* Google Drive Save & Browse */}
          <button
            type="button"
            disabled={driveBusy}
            onClick={handleClickUploadToDrive}
            title="Выгрузить кат-сцену на Google Диск отдельным файлом"
            className="flex items-center gap-1 rounded-md border border-sky-500/60 bg-sky-700 px-2.5 py-1.5 font-bold text-white hover:bg-sky-600 disabled:opacity-50 cursor-pointer"
          >
            <CloudUpload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">На Диск</span>
          </button>

          <button
            type="button"
            disabled={driveBusy}
            onClick={handleOpenDriveBrowser}
            title="Открыть сохранённые кат-сцены с Google Диска"
            className="flex items-center gap-1 rounded-md border border-indigo-500/60 bg-indigo-700 px-2.5 py-1.5 font-bold text-white hover:bg-indigo-600 disabled:opacity-50 cursor-pointer"
          >
            <CloudDownload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">С Диска</span>
          </button>

          {/* Official Google Sign-In / Account Button */}
          {!googleUser ? (
            <button
              type="button"
              disabled={driveBusy}
              onClick={handleGoogleSignIn}
              className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
            >
              <GoogleLogoSvg />
              <span className="hidden md:inline">Войти с Google</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignOut}
              title={`Выйти (${googleUser.email ?? ''})`}
              className="flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <GoogleLogoSvg />
              <span className="hidden lg:inline max-w-[96px] truncate font-semibold">
                {googleUser.displayName ?? googleUser.email}
              </span>
              <span className="text-[10px] text-rose-300 font-bold">Выйти</span>
            </button>
          )}
        </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded border border-sky-500/45 bg-sky-950/60 px-2.5 py-1 text-[11px] font-bold text-sky-200">
              Только в студии · не входит в WP-плагин
            </span>
          </div>
        )}
      </header>

      {studioMode === 'tester' ? (
        <ScenarioTesterMode
          registeredScenes={registeredScenes}
          onOpenSceneInEditor={handleOpenSceneFromTester}
        />
      ) : (
        <>
      {/* FLOATING VIEWPORT MODE & GIZMO TOOLBAR (Top-Left below header, clean & compact) */}
      <div className="fixed left-3 top-14 z-20 flex flex-wrap items-center gap-1.5">
        <div className="flex rounded-lg border border-slate-700 bg-[#0c1322]/94 p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setCameraMode('editor')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer ${
              cameraMode === 'editor' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Редактор</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraMode('cutscene')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer ${
              cameraMode === 'cutscene' ? 'bg-amber-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>Камера сцены</span>
          </button>
        </div>

        {cameraMode === 'editor' && (
          <>
            <div className="flex rounded-lg border border-slate-700 bg-[#0c1322]/94 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setGizmoTarget('entity')}
                title="Перемещать выбранный объект"
                className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer ${
                  gizmoTarget === 'entity' ? 'bg-cyan-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Move className="h-3.5 w-3.5" />
                <span>Объект</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGizmoTarget('camera_pos');
                  setActiveTab('camera');
                }}
                title="Перемещать 3D-камеру сцены стрелками по ключам"
                className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer ${
                  gizmoTarget === 'camera_pos' ? 'bg-amber-600 text-white' : 'text-amber-200 hover:text-white'
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                <span>Двигать камеру</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGizmoTarget('camera_target');
                  setActiveTab('camera');
                }}
                title="Перемещать точку взгляда камеры в 3D"
                className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer ${
                  gizmoTarget === 'camera_target' ? 'bg-sky-600 text-white' : 'text-sky-200 hover:text-white'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Точка взгляда</span>
              </button>
            </div>

            {gizmoTarget === 'entity' && (
              <div className="flex rounded-lg border border-slate-700 bg-[#0c1322]/94 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setGizmoMode('translate')}
                  title="Перемещение (G)"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer ${
                    gizmoMode === 'translate' ? 'bg-slate-700 text-sky-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Move className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">G</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGizmoMode('rotate')}
                  title="Поворот (R)"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer ${
                    gizmoMode === 'rotate' ? 'bg-slate-700 text-sky-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">R</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGizmoMode('scale')}
                  title="Масштаб (S)"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer ${
                    gizmoMode === 'scale' ? 'bg-slate-700 text-sky-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">S</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed right-4 top-14 z-40 rounded-lg border px-3.5 py-2 text-xs font-bold shadow-xl ${
            toast.kind === 'ok'
              ? 'border-emerald-500/70 bg-emerald-950 text-emerald-200'
              : toast.kind === 'err'
                ? 'border-rose-500/70 bg-rose-950 text-rose-200'
                : 'border-sky-500/70 bg-slate-900 text-sky-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* COLLAPSIBLE BOTTOM STUDIO DOCK (TIMELINE + INSPECTOR TABS) */}
      <section className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-700 bg-[#0b1220]/96 shadow-2xl">
        {/* TIMELINE BAR (Always visible even when dock is collapsed) */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer"
              title="Воспроизвести / Пауза (Space)"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                engineRef.current?.setPlaying(false);
                handleScrub(0);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
              title="В начало"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleStepCameraKeyframe(-1)}
              className="flex h-8 w-7 items-center justify-center rounded-md border border-amber-600/50 bg-amber-950/50 text-amber-300 hover:bg-amber-900/70 cursor-pointer"
              title="Предыдущий ключ камеры"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStepCameraKeyframe(1)}
              className="flex h-8 w-7 items-center justify-center rounded-md border border-amber-600/50 bg-amber-950/50 text-amber-300 hover:bg-amber-900/70 cursor-pointer"
              title="Следующий ключ камеры"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="font-mono text-xs font-bold text-amber-300 w-24 shrink-0">
            {currentTime.toFixed(1)}s / {doc.duration.toFixed(0)}s
          </div>

          {/* Interactive Timeline Scrubber + Draggable Keyframe Diamonds */}
          <div className="relative flex-1 min-w-[150px] h-8 flex items-center">
            <div
              ref={timelineTrackRef}
              className="relative w-full h-2.5 rounded-full bg-slate-800 border border-slate-700"
            >
              <div
                className="h-full rounded-full bg-sky-500/70"
                style={{ width: `${Math.min(100, (currentTime / Math.max(0.5, doc.duration)) * 100)}%` }}
              />
              <input
                type="range"
                min={0}
                max={doc.duration}
                step={0.05}
                value={currentTime}
                onChange={(e) => handleScrub(Number.parseFloat(e.target.value))}
                aria-label="Шкала времени кат-сцены"
                className="absolute inset-0 -top-2 -bottom-2 w-full opacity-0 cursor-pointer z-10"
              />
              {/* Draggable Gold Camera Keyframe Diamonds (above scrubber) */}
              {sortedCamKeyframes.map((ck, idx) => {
                const pct = Math.max(0, Math.min(100, (ck.time / Math.max(0.5, doc.duration)) * 100));
                const isSelected = activeCamKeyframe?.id === ck.id;
                return (
                  <button
                    key={ck.id}
                    type="button"
                    onPointerDown={(e) => handleStartDragCamKf(ck.id, e)}
                    onPointerMove={(e) => handleMoveDragCamKf(ck.id, e)}
                    onPointerUp={(e) => handleEndDragCamKf(ck.id, e)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCamKfId(ck.id);
                      setActiveTab('camera');
                      handleScrub(ck.time);
                    }}
                    title={`Ключ камеры #${idx + 1} (${ck.time.toFixed(1)}с) — тяните по шкале, чтобы сдвинуть`}
                    className={`absolute -top-2.5 z-20 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border cursor-grab active:cursor-grabbing ${
                      isSelected
                        ? 'border-white bg-amber-300 scale-125 shadow-md'
                        : 'border-amber-100 bg-amber-500 hover:scale-125'
                    }`}
                    style={{ left: `${pct}%` }}
                  />
                );
              })}

              {/* Cyan Selected Entity Keyframe Diamonds */}
              {selectedEntity?.keyframes.map((ek) => {
                const pct = Math.max(0, Math.min(100, (ek.time / Math.max(0.5, doc.duration)) * 100));
                return (
                  <button
                    key={ek.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTab('entity');
                      handleScrub(ek.time);
                    }}
                    title={`Ключ объекта (${selectedEntity.name}): ${ek.time.toFixed(1)}с`}
                    className="absolute -bottom-2.5 z-20 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-cyan-100 bg-cyan-400 hover:scale-125 cursor-pointer"
                    style={{ left: `${pct}%` }}
                  />
                );
              })}
            </div>
          </div>

          {/* Quick Keyframe Record Buttons + Prominent Scene Duration Selector + Collapse */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRecordCameraKeyframe}
              className="flex items-center gap-1 rounded-md border border-amber-500/60 bg-amber-600/25 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-600/40 cursor-pointer"
              title="Записать текущее положение камеры в новый ключ таймлайна"
            >
              <Plus className="h-3 w-3" />
              <span>Камера</span>
            </button>
            <button
              type="button"
              onClick={handleRecordEntityKeyframe}
              className="flex items-center gap-1 rounded-md border border-cyan-500/60 bg-cyan-600/25 px-2 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-600/40 cursor-pointer"
              title="Записать позу/позицию/анимацию выбранного объекта в ключ"
            >
              <Plus className="h-3 w-3" />
              <span>Объект</span>
            </button>

            {/* Prominent Scene Length Picker (Preset + Direct Input + Scale toggle) */}
            <div
              className="flex items-center gap-1 rounded-md border border-sky-600/60 bg-slate-900/95 px-1.5 py-0.5 text-[11px]"
              title="Длина сцены (в секундах)"
            >
              <Clock className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="hidden lg:inline text-slate-400 font-semibold">Длина:</span>
              <select
                aria-label="Выбрать длину сцены"
                value={
                  (SCENE_DURATION_PRESETS as readonly number[]).includes(Math.round(doc.duration))
                    ? String(Math.round(doc.duration))
                    : 'custom'
                }
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val)) handleChangeSceneDuration(val);
                }}
                className="rounded bg-slate-800 px-1 py-0.5 font-mono font-bold text-sky-200 focus:outline-none cursor-pointer"
              >
                {SCENE_DURATION_PRESETS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}с
                  </option>
                ))}
                {!(SCENE_DURATION_PRESETS as readonly number[]).includes(Math.round(doc.duration)) && (
                  <option value="custom">{doc.duration}с</option>
                )}
              </select>
              <input
                type="number"
                aria-label="Длина сцены в секундах"
                min={2}
                max={300}
                step={1}
                value={doc.duration}
                onChange={(e) => {
                  const v = Number.parseFloat(e.target.value);
                  if (Number.isFinite(v) && v >= 2) handleChangeSceneDuration(v);
                }}
                className="w-11 rounded border border-slate-700 bg-slate-950 px-1 py-0.5 text-center font-mono font-bold text-white"
              />
              <button
                type="button"
                onClick={() => setScaleKeysWithDuration((s) => !s)}
                title={
                  scaleKeysWithDuration
                    ? 'Ключи растягиваются пропорционально при изменении длины (нажмите, чтобы отключить)'
                    : 'Ключи сохраняют точное время при изменении длины (нажмите, чтобы растягивать)'
                }
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                  scaleKeysWithDuration
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                ↔
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{dockCollapsed ? 'Панель' : 'Свернуть'}</span>
            </button>
          </div>
        </div>

        {/* COLLAPSIBLE INSPECTOR BODY */}
        {!dockCollapsed && (
          <div className="flex flex-col h-[218px]">
            {/* Tab Bar */}
            <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0d1628] px-3 pt-1.5 text-xs font-bold">
              {(
                [
                  { id: 'assets', label: 'Ассеты и Сцена', icon: Layers },
                  { id: 'entity', label: 'Объект и Поза', icon: Sliders },
                  { id: 'camera', label: 'Камера и Захват', icon: Video },
                  { id: 'env', label: 'Локация, Свет и FX', icon: Sparkles },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 rounded-t-md px-3 py-1.5 border-t border-x cursor-pointer ${
                      active
                        ? 'border-slate-700 bg-[#0b1220] text-sky-300'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content Area */}
            <div className="flex-1 overflow-y-auto px-3 py-2 text-xs">
              {/* TAB 1: ASSETS & SCENE HIERARCHY */}
              {activeTab === 'assets' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-full">
                  {/* Left: Asset Library */}
                  <div className="lg:col-span-7 flex flex-col gap-1.5">
                    <div className="flex items-center gap-1">
                      {(Object.keys(ASSET_CATEGORY_LABELS) as StudioAssetCategory[]).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setAssetCategory(cat)}
                          className={`rounded px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            assetCategory === cat
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {ASSET_CATEGORY_LABELS[cat]}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 overflow-y-auto pr-1">
                      {catalogByCat.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => handleAddAsset(item.type)}
                          className="flex items-center justify-between gap-1 rounded border border-slate-700/80 bg-slate-900/90 px-2 py-1.5 text-left text-[11px] font-semibold text-slate-100 hover:border-sky-500 hover:bg-slate-800 cursor-pointer"
                        >
                          <span className="truncate">{item.label}</span>
                          <Plus className="h-3 w-3 shrink-0 text-sky-400" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Right: Scene Objects List */}
                  <div className="lg:col-span-5 flex flex-col gap-1 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                      <span>Объекты в сцене ({doc.entities.length})</span>
                      <span className="text-[10px] text-slate-500">Клик по 3D-объекту выбирает его</span>
                    </div>
                    <div className="flex flex-col gap-1 overflow-y-auto pr-1">
                      {doc.entities.map((ent) => {
                        const sel = ent.id === selectedEntityId;
                        return (
                          <div
                            key={ent.id}
                            onClick={() => setSelectedEntityId(ent.id)}
                            className={`flex items-center justify-between gap-2 rounded border px-2 py-1 cursor-pointer ${
                              sel
                                ? 'border-sky-400 bg-sky-950/60 text-white'
                                : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-bold text-[11px]">{ent.name}</div>
                              <div className="text-[10px] text-slate-400">
                                {getAssetLabel(ent.assetType)} · ключей: {ent.keyframes.length}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  engineRef.current?.focusOnEntity(ent.id);
                                }}
                                title="Навести камеру редактора"
                                className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-sky-300 cursor-pointer"
                              >
                                <Crosshair className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDoc((prev) => ({
                                    ...prev,
                                    entities: prev.entities.map((x) =>
                                      x.id === ent.id ? { ...x, visible: !x.visible } : x,
                                    ),
                                  }));
                                }}
                                title={ent.visible ? 'Скрыть' : 'Показать'}
                                className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
                              >
                                {ent.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-rose-400" />}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDuplicateEntity(ent);
                                }}
                                title="Дублировать"
                                className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteEntity(ent.id);
                                }}
                                title="Удалить объект"
                                className="rounded p-1 text-slate-400 hover:bg-rose-900 hover:text-rose-200 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: SELECTED ENTITY TRANSFORM, POSE, ANIMATION, ACTION */}
              {activeTab === 'entity' && (
                <>
                  {!selectedEntity ? (
                    <div className="flex h-full items-center justify-center text-slate-400">
                      Кликните на персонажа или объект в 3D-сцене либо выберите его на вкладке «Ассеты и Сцена».
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                      {/* Transform + Name */}
                      <div className="lg:col-span-4 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={selectedEntity.name}
                            onChange={(e) =>
                              updateSelectedEntity((ent) => ({ ...ent, name: e.target.value.slice(0, 60) }))
                            }
                            className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-bold text-white"
                          />
                          <button
                            type="button"
                            onClick={handleRecordEntityKeyframe}
                            className="rounded bg-cyan-600 px-2.5 py-1 font-bold text-white hover:bg-cyan-500 cursor-pointer shrink-0"
                          >
                            + Ключ ({currentTime.toFixed(1)}с)
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {(['x', 'y', 'z'] as const).map((axis) => (
                            <label key={axis} className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                              <span>Позиция {axis.toUpperCase()}</span>
                              <input
                                type="number"
                                step={0.25}
                                value={round2(selectedEntity.position[axis])}
                                onChange={(e) => {
                                  const v = Number.parseFloat(e.target.value) || 0;
                                  updateSelectedEntity((ent) => ({
                                    ...ent,
                                    position: { ...ent.position, [axis]: v },
                                  }));
                                }}
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 font-mono text-xs text-slate-100"
                              />
                            </label>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Поворот Y ({Math.round((selectedEntity.rotationY * 180) / Math.PI)}°)</span>
                            <input
                              type="range"
                              min={-Math.PI}
                              max={Math.PI}
                              step={0.05}
                              value={selectedEntity.rotationY}
                              onChange={(e) =>
                                updateSelectedEntity((ent) => ({
                                  ...ent,
                                  rotationY: Number.parseFloat(e.target.value),
                                }))
                              }
                            />
                          </label>
                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Масштаб ({selectedEntity.scale.toFixed(2)}x)</span>
                            <input
                              type="range"
                              min={0.25}
                              max={3.5}
                              step={0.05}
                              value={selectedEntity.scale}
                              onChange={(e) =>
                                updateSelectedEntity((ent) => ({
                                  ...ent,
                                  scale: Number.parseFloat(e.target.value),
                                }))
                              }
                            />
                          </label>
                        </div>
                      </div>

                      {/* Pose, Animation, Action */}
                      <div className="lg:col-span-5 flex flex-col gap-2 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Поза персонажа</span>
                            <select
                              value={selectedEntity.pose}
                              onChange={(e) =>
                                updateSelectedEntity((ent) => ({
                                  ...ent,
                                  pose: e.target.value as CharacterPoseId,
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-100"
                            >
                              {POSE_OPTIONS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Анимация</span>
                            <select
                              value={selectedEntity.animation}
                              onChange={(e) =>
                                updateSelectedEntity((ent) => ({
                                  ...ent,
                                  animation: e.target.value as CharacterAnimId,
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-100"
                            >
                              {ANIM_OPTIONS.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Действие</span>
                            <select
                              value={selectedEntity.action}
                              onChange={(e) =>
                                updateSelectedEntity((ent) => ({
                                  ...ent,
                                  action: e.target.value as CharacterActionId,
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-slate-100"
                            >
                              {ACTION_OPTIONS.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        {isCharacterAsset(selectedEntity.assetType) && (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            {selectedEntity.assetType === 'santa' && (
                              <label className="flex items-center gap-1.5 cursor-pointer text-slate-200 font-semibold">
                                <input
                                  type="checkbox"
                                  checked={selectedEntity.angryFace}
                                  onChange={(e) =>
                                    updateSelectedEntity((ent) => ({ ...ent, angryFace: e.target.checked }))
                                  }
                                />
                                <span>Злая гримаса Деда Мороза</span>
                              </label>
                            )}
                            {selectedEntity.assetType === 'fox' && (
                              <label className="flex items-center gap-1.5 cursor-pointer text-slate-200 font-semibold">
                                <input
                                  type="checkbox"
                                  checked={selectedEntity.hasGiftSack}
                                  onChange={(e) =>
                                    updateSelectedEntity((ent) => ({ ...ent, hasGiftSack: e.target.checked }))
                                  }
                                />
                                <span>Мешок с подарками за спиной</span>
                              </label>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Entity Keyframes list */}
                      <div className="lg:col-span-3 flex flex-col gap-1 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                        <div className="text-[11px] font-bold text-slate-400">
                          Ключи движения ({selectedEntity.keyframes.length})
                        </div>
                        <div className="flex flex-col gap-1 max-h-[125px] overflow-y-auto pr-1">
                          {selectedEntity.keyframes.length === 0 ? (
                            <div className="text-[11px] text-slate-500">
                              Статичный объект. Передвиньте таймлайн и нажмите «+ Ключ», чтобы анимировать перемещение.
                            </div>
                          ) : (
                            selectedEntity.keyframes.map((kf) => (
                              <div
                                key={kf.id}
                                className="flex items-center justify-between rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px]"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleScrub(kf.time)}
                                  className="text-left font-mono font-bold text-cyan-300 hover:underline cursor-pointer"
                                >
                                  {kf.time.toFixed(1)}s · {kf.animation}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntityKeyframe(kf.id)}
                                  className="text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* TAB 3: CAMERA RIG, KEYFRAME MOVEMENT, LOCK/ATTACH, FOV, ROLL, SHAKE, SUBTITLES */}
              {activeTab === 'camera' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  {/* Left: Camera Keyframe list + Capture + Update from View */}
                  <div className="lg:col-span-3 flex flex-col gap-1.5">
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={handleRecordCameraKeyframe}
                        className="flex items-center justify-center gap-1 rounded bg-amber-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                        title="Создать новый ключ камеры в текущей точке времени"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Ключ ({currentTime.toFixed(1)}с)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleUpdateSelectedCamKfFromView}
                        disabled={!activeCamKeyframe}
                        className="flex items-center justify-center gap-1 rounded border border-amber-500/60 bg-amber-950/60 px-2 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-900/70 disabled:opacity-40 cursor-pointer"
                        title="Перенести выбранный ключ в текущее положение камеры редактора"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Из вида</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-1 max-h-[120px] overflow-y-auto pr-1">
                      {sortedCamKeyframes.map((ck, idx) => {
                        const sel = activeCamKeyframe?.id === ck.id;
                        return (
                          <div
                            key={ck.id}
                            className={`flex items-center justify-between gap-1 rounded border px-2 py-1 text-[11px] ${
                              sel
                                ? 'border-amber-400 bg-amber-950/55 text-amber-100'
                                : 'border-slate-800 bg-slate-900 text-slate-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCamKfId(ck.id);
                                handleScrub(ck.time);
                              }}
                              className="flex-1 text-left font-mono font-bold cursor-pointer truncate"
                            >
                              #{idx + 1} · {ck.time.toFixed(1)}s {ck.attachToEntityId ? '🔒' : ''}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleJumpEditorToKeyframe(ck)}
                              title="Перелететь камерой редактора в точку этого ключа"
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-sky-300 cursor-pointer"
                            >
                              <Crosshair className="h-3 w-3" />
                            </button>
                            {sortedCamKeyframes.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCameraKeyframe(ck.id)}
                                title="Удалить ключ камеры"
                                className="text-slate-400 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Center: Camera Keyframe Position X/Y/Z, LookAt Target X/Y/Z, Time & 3D Move Buttons */}
                  {activeCamKeyframe && (
                    <>
                      <div className="lg:col-span-5 flex flex-col gap-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="flex items-center gap-1 text-[10px] text-amber-300 font-bold">
                            <span>Время (с):</span>
                            <input
                              type="number"
                              min={0}
                              max={doc.duration}
                              step={0.1}
                              value={round2(activeCamKeyframe.time)}
                              onChange={(e) => {
                                const v = Number.parseFloat(e.target.value);
                                if (!Number.isFinite(v)) return;
                                setDoc((prev) => moveCameraKeyframeTime(prev, activeCamKeyframe.id, v));
                                handleScrub(v);
                              }}
                              className="w-16 rounded border border-amber-500/50 bg-slate-900 px-1.5 py-0.5 font-mono text-xs text-amber-200"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setCameraMode('editor');
                              setGizmoTarget('camera_pos');
                              handleScrub(activeCamKeyframe.time);
                            }}
                            className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                              gizmoTarget === 'camera_pos'
                                ? 'bg-amber-500 text-slate-950'
                                : 'border border-amber-600/60 bg-slate-800 text-amber-200 hover:bg-slate-700'
                            }`}
                          >
                            Двигать в 3D
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCameraMode('editor');
                              setGizmoTarget('camera_target');
                              handleScrub(activeCamKeyframe.time);
                            }}
                            className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                              gizmoTarget === 'camera_target'
                                ? 'bg-sky-500 text-slate-950'
                                : 'border border-sky-600/60 bg-slate-800 text-sky-200 hover:bg-slate-700'
                            }`}
                          >
                            Цель в 3D
                          </button>
                        </div>

                        {/* Position XYZ & Target XYZ */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-slate-400">
                              {activeCamKeyframe.attachToEntityId ? 'Смещение от объекта' : 'Позиция камеры (X/Y/Z)'}
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              {(['x', 'y', 'z'] as const).map((axis) => {
                                const vec = activeCamKeyframe.attachToEntityId
                                  ? activeCamKeyframe.attachOffset
                                  : activeCamKeyframe.position;
                                return (
                                  <input
                                    key={axis}
                                    type="number"
                                    step={0.3}
                                    aria-label={`Камера ${axis.toUpperCase()}`}
                                    value={round2(vec[axis])}
                                    onChange={(e) => {
                                      const v = Number.parseFloat(e.target.value) || 0;
                                      updateActiveCameraKeyframe((k) =>
                                        k.attachToEntityId
                                          ? { ...k, attachOffset: { ...k.attachOffset, [axis]: v } }
                                          : { ...k, position: { ...k.position, [axis]: v } },
                                      );
                                    }}
                                    className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[11px] text-slate-100"
                                  />
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-slate-400">
                              {activeCamKeyframe.lookAtEntityId ? 'Взгляд на объект (+Y)' : 'Точка взгляда (X/Y/Z)'}
                            </span>
                            {activeCamKeyframe.lookAtEntityId ? (
                              <input
                                type="number"
                                step={0.2}
                                value={round2(activeCamKeyframe.lookAtOffsetY)}
                                onChange={(e) =>
                                  updateActiveCameraKeyframe((k) => ({
                                    ...k,
                                    lookAtOffsetY: Number.parseFloat(e.target.value) || 0,
                                  }))
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-slate-100"
                              />
                            ) : (
                              <div className="grid grid-cols-3 gap-1">
                                {(['x', 'y', 'z'] as const).map((axis) => (
                                  <input
                                    key={axis}
                                    type="number"
                                    step={0.3}
                                    aria-label={`Цель камеры ${axis.toUpperCase()}`}
                                    value={round2(activeCamKeyframe.target[axis])}
                                    onChange={(e) => {
                                      const v = Number.parseFloat(e.target.value) || 0;
                                      updateActiveCameraKeyframe((k) => ({
                                        ...k,
                                        target: { ...k.target, [axis]: v },
                                      }));
                                    }}
                                    className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[11px] text-slate-100"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* FOV / Roll / Shake */}
                        <div className="grid grid-cols-3 gap-2">
                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>FOV ({Math.round(activeCamKeyframe.fov)}°)</span>
                            <input
                              type="range"
                              min={18}
                              max={95}
                              step={1}
                              value={activeCamKeyframe.fov}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({ ...k, fov: Number.parseFloat(e.target.value) }))
                              }
                            />
                          </label>

                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Крен ({Math.round(activeCamKeyframe.rollDeg)}°)</span>
                            <input
                              type="range"
                              min={-35}
                              max={35}
                              step={1}
                              value={activeCamKeyframe.rollDeg}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({ ...k, rollDeg: Number.parseFloat(e.target.value) }))
                              }
                            />
                          </label>

                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Тряска ({Math.round(activeCamKeyframe.shake * 100)}%)</span>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={activeCamKeyframe.shake}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({ ...k, shake: Number.parseFloat(e.target.value) }))
                              }
                            />
                          </label>
                        </div>
                      </div>

                      {/* Right: Attach, LookAt, Easing/FX & Subtitle */}
                      <div className="lg:col-span-4 flex flex-col gap-1.5 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Закрепить за</span>
                            <select
                              value={activeCamKeyframe.attachToEntityId ?? ''}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({
                                  ...k,
                                  attachToEntityId: e.target.value || null,
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                            >
                              <option value="">Свободная точка</option>
                              {doc.entities.map((ent) => (
                                <option key={ent.id} value={ent.id}>
                                  {ent.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Взгляд на</span>
                            <select
                              value={activeCamKeyframe.lookAtEntityId ?? ''}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({
                                  ...k,
                                  lookAtEntityId: e.target.value || null,
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                            >
                              <option value="">Точка координат</option>
                              {doc.entities.map((ent) => (
                                <option key={ent.id} value={ent.id}>
                                  {ent.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Переход</span>
                            <select
                              value={activeCamKeyframe.easing}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({
                                  ...k,
                                  easing: e.target.value as EasingKind,
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                            >
                              <option value="smooth">Плавно</option>
                              <option value="linear">Линейно</option>
                              <option value="cut">Склейка</option>
                            </select>
                          </label>

                          <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                            <span>Эффект кадра</span>
                            <select
                              value={activeCamKeyframe.fxOverride}
                              onChange={(e) =>
                                updateActiveCameraKeyframe((k) => ({
                                  ...k,
                                  fxOverride: e.target.value as CameraKeyframe['fxOverride'],
                                }))
                              }
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                            >
                              <option value="none">Без FX</option>
                              <option value="nvg">ПНВ</option>
                              <option value="sepia">Сепия</option>
                              <option value="alarm">Тревога</option>
                            </select>
                          </label>
                        </div>

                        <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                          <span>Субтитры для этого кадра</span>
                          <input
                            type="text"
                            value={activeCamKeyframe.caption}
                            onChange={(e) =>
                              updateActiveCameraKeyframe((k) => ({ ...k, caption: e.target.value.slice(0, 200) }))
                            }
                            placeholder="Текст внизу экрана..."
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                          />
                        </label>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 4: ENVIRONMENT, TIME OF DAY, FX & GAME REGISTRY */}
              {activeTab === 'env' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  {/* Time of day & Ground */}
                  <div className="lg:col-span-4 flex flex-col gap-2">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Время суток
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TIME_OF_DAY_OPTIONS.map((tod) => (
                        <button
                          key={tod.id}
                          type="button"
                          onClick={() =>
                            setDoc((prev) => ({
                              ...prev,
                              environment: { ...prev.environment, timeOfDay: tod.id },
                            }))
                          }
                          className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                            doc.environment.timeOfDay === tod.id
                              ? 'border-sky-400 bg-sky-950/70 text-white'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: tod.swatch }}
                          />
                          <span className="truncate">{tod.label}</span>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                        <span>Основа локации</span>
                        <select
                          value={doc.environment.groundPreset}
                          onChange={(e) =>
                            setDoc((prev) => ({
                              ...prev,
                              environment: {
                                ...prev.environment,
                                groundPreset: e.target.value as CutsceneDocument['environment']['groundPreset'],
                              },
                            }))
                          }
                          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        >
                          {GROUND_PRESET_OPTIONS.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex items-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const empty: CutsceneDocument = {
                              ...createDefaultCutsceneDocument(),
                              title: 'Новая пустая сцена',
                              entities: [],
                              cameraKeyframes: [createDefaultCutsceneDocument().cameraKeyframes[0]],
                            };
                            setDoc(empty);
                            setSelectedEntityId(null);
                            handleScrub(0);
                          }}
                          className="flex-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                        >
                          Очистить
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const fresh = createDefaultCutsceneDocument();
                            setDoc(fresh);
                            setSelectedEntityId(fresh.entities[0]?.id ?? null);
                            handleScrub(0);
                          }}
                          className="flex-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-700 cursor-pointer"
                        >
                          Шаблон
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Sliders & Post-FX Toggles */}
                  <div className="lg:col-span-4 flex flex-col gap-2 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                    <div className="grid grid-cols-3 gap-2">
                      <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                        <span>Снегопад ({Math.round(doc.environment.snowIntensity * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={doc.environment.snowIntensity}
                          onChange={(e) =>
                            setDoc((prev) => ({
                              ...prev,
                              environment: {
                                ...prev.environment,
                                snowIntensity: Number.parseFloat(e.target.value),
                              },
                            }))
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                        <span>Туман ({Math.round(doc.environment.fogDensity * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={doc.environment.fogDensity}
                          onChange={(e) =>
                            setDoc((prev) => ({
                              ...prev,
                              environment: {
                                ...prev.environment,
                                fogDensity: Number.parseFloat(e.target.value),
                              },
                            }))
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-[10px] text-slate-400">
                        <span>Свечение ({Math.round(doc.environment.bloomStrength * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={doc.environment.bloomStrength}
                          onChange={(e) =>
                            setDoc((prev) => ({
                              ...prev,
                              environment: {
                                ...prev.environment,
                                bloomStrength: Number.parseFloat(e.target.value),
                              },
                            }))
                          }
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-0.5 text-[11px] font-semibold">
                      {(
                        [
                          { key: 'nvgEnabled', label: 'ПНВ (зелёный)' },
                          { key: 'sepiaEnabled', label: 'Сепия' },
                          { key: 'alarmEnabled', label: 'Красная тревога' },
                          { key: 'letterboxEnabled', label: 'Кино-полосы' },
                        ] as const
                      ).map((opt) => (
                        <label key={opt.key} className="flex items-center gap-1.5 cursor-pointer text-slate-200">
                          <input
                            type="checkbox"
                            checked={doc.environment[opt.key]}
                            onChange={(e) =>
                              setDoc((prev) => ({
                                ...prev,
                                environment: { ...prev.environment, [opt.key]: e.target.checked },
                              }))
                            }
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>

                    {/* Quick Scene Length Presets */}
                    <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-800/80">
                      <span className="text-[10px] font-bold text-sky-300 mr-1">Длина сцены:</span>
                      {[6, 12, 20, 30, 60].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => handleChangeSceneDuration(sec)}
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                            Math.round(doc.duration) === sec
                              ? 'bg-sky-600 text-white'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {sec}с
                        </button>
                      ))}
                      <label className="ml-auto flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={scaleKeysWithDuration}
                          onChange={(e) => setScaleKeysWithDuration(e.target.checked)}
                        />
                        <span>Растягивать ключи</span>
                      </label>
                    </div>
                  </div>

                  {/* Active Game Scenario Bindings */}
                  <div className="lg:col-span-4 flex flex-col gap-1 border-t lg:border-t-0 lg:border-l border-slate-800 pt-2 lg:pt-0 lg:pl-3">
                    <div className="text-[11px] font-bold text-emerald-300">
                      Подключённые в игру сцены ({registeredScenes.length})
                    </div>
                    <div className="flex flex-col gap-1 max-h-[115px] overflow-y-auto pr-1">
                      {registeredScenes.length === 0 ? (
                        <div className="text-[11px] text-slate-500">
                          Нажмите «Подключить в игру», чтобы игра проигрывала вашу сцену в выбранном слоте.
                        </div>
                      ) : (
                        registeredScenes.map((s) => (
                          <div
                            key={`${s.usageSlot}_${s.sceneNumber}`}
                            className="flex items-center justify-between rounded border border-emerald-800/70 bg-emerald-950/35 px-2 py-1 text-[11px]"
                          >
                            <div className="truncate">
                              <span className="font-mono font-bold text-amber-300">#{s.sceneNumber}</span>{' '}
                              <span className="font-semibold text-white">{s.title}</span>{' '}
                              <span className="text-emerald-300">({s.usageSlot})</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                removeRegisteredCutscene(s.usageSlot);
                                setRegisteredScenes(listRegisteredCutscenes());
                              }}
                              title="Отключить из игры"
                              className="text-slate-400 hover:text-rose-400 cursor-pointer ml-2"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
        </>
      )}

      {/* GOOGLE DRIVE BROWSER MODAL */}
      {driveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#0d1526] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2 font-black text-sm text-white">
                <FolderOpen className="h-4 w-4 text-sky-400" />
                <span>Кат-сцены на Google Диске (.santa-scene.json)</span>
              </div>
              <button
                type="button"
                onClick={() => setDriveModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {driveBusy ? (
                <div className="py-10 text-center text-sm text-sky-300 font-semibold">
                  Синхронизация с Google Диском...
                </div>
              ) : driveFiles.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  На Google Диске пока нет сохранённых кат-сцен. Нажмите «На Диск» в верхней панели, чтобы выгрузить первую сцену.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {file.sceneNumber != null && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                              #{file.sceneNumber}
                            </span>
                          )}
                          <span className="truncate font-bold text-sm text-white">
                            {file.title ?? file.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {file.name} {file.usageSlot ? `· слот: ${file.usageSlot}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadFromDrive(file, false)}
                          className="rounded bg-sky-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
                        >
                          В студию
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadFromDrive(file, true)}
                          className="rounded bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          В игру
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDeleteDriveFile(file)}
                          title="Удалить с Google Диска"
                          className="rounded border border-rose-700/70 bg-rose-950/60 p-1.5 text-rose-300 hover:bg-rose-800 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY CUSTOM CONFIRMATION MODAL FOR GOOGLE DRIVE MUTATIONS / DELETES */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-600 bg-[#0e1729] p-5 shadow-2xl">
            <h3 className="text-base font-black text-white">{pendingConfirm.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">{pendingConfirm.description}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-md border border-slate-600 bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  void pendingConfirm.onConfirm();
                }}
                className={`rounded-md px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer ${
                  pendingConfirm.danger
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-sky-600 hover:bg-sky-500'
                }`}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
