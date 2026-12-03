import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Clapperboard } from 'lucide-react';
import { GameHUD } from './components/GameHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { RunnerEngine } from './game/RunnerEngine';
import { MAX_HEARTS } from './game/rules';
import type { HudSnapshot, LoadProgress } from './game/types';
import { CustomCutscenePlayer } from './studio/CustomCutscenePlayer';
import { getRegisteredCutsceneForSlot } from './studio/cutsceneRegistry';
import type { CutsceneDocument, CutsceneUsageSlot } from './studio/cutsceneSchema';

const CutsceneStudio = lazy(() =>
  import('./studio/CutsceneStudio').then((m) => ({ default: m.CutsceneStudio })),
);

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  outcome: 'none',
  stage: 1,
  stageMode: 'runner',
  stage2Unlocked: false,
  cutsceneKind: 'opening',
  biome: 'city',
  isNight: false,
  isReversed: false,
  hearts: MAX_HEARTS,
  maxHearts: MAX_HEARTS,
  coins: 0,
  score: 0,
  bestScore: 0,
  chaseProgress: 0,
  distance: 0,
  elapsed: 0,
  combo: 0,
  boostActive: false,
  wallRunKind: null,
  iceGlideActive: false,
  rewindEnergy: 0,
  rewindReady: false,
  isRewinding: false,
  slowMoActive: false,
  foxBrownTurboActive: false,
  foxPanicCutsceneActive: false,
  foxPanicCaption: '',
  damageTaken: 0,
  muted: false,
  lastHitTimestamp: 0,
  cutsceneCaption: '',
  cutsceneShotIndex: 0,
  cutsceneTotalShots: 7,
  cutsceneFadeOpacity: 0,
  cutsceneSpyHudActive: false,
  cutsceneSpyLocked: false,
  cutsceneAlarmActive: false,
  cutsceneSnorriActive: false,
  finaleStyleMode: 'none',
  lastLifeFreezeActive: false,
  lastLifeFreezeRemaining: 0,
  comicCallout: null,
  requiredWallHint: 0,
  snowballSpeedKmh: 0,
  snowballSurface: 'floor',
  snowballAttachedCount: 0,
  snowballSurfaceHint: '',
  fightQte: null,
};

const INITIAL_LOAD: LoadProgress = {
  percent: 5,
  label: 'Запуск зимней погони...',
  ready: false,
};

function parseSafeStageParam(search: string): 1 | 2 {
  const params = new URLSearchParams(search);
  const parsed = Number.parseInt(params.get('stage') ?? '1', 10);
  return parsed >= 2 ? 2 : 1;
}

function isStudioStandAvailable(): boolean {
  if (import.meta.env.VITE_WP_BUILD === 'true') return false;
  if (typeof document !== 'undefined' && document.getElementById('santa-fox-chase-root')) {
    return false;
  }
  return true;
}

function isInitialStudioMode(): boolean {
  if (!isStudioStandAvailable() || typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'studio' || window.location.hash === '#studio';
}

function tryEnterMobileFullscreen(): void {
  try {
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768);
    if (!isCoarsePointer || document.fullscreenElement) return;
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (typeof el.requestFullscreen === 'function') {
      void Promise.resolve(el.requestFullscreen()).catch(() => {});
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      el.webkitRequestFullscreen();
    }
  } catch {
    // Fullscreen may be disallowed in embedded iframes or iOS Safari; 100dvh fills viewport seamlessly
  }
}

export default function App() {
  const studioAvailable = isStudioStandAvailable();
  const [studioOpen, setStudioOpen] = useState<boolean>(() => isInitialStudioMode());
  const [activeCustomCutscene, setActiveCustomCutscene] = useState<{
    doc: CutsceneDocument;
    nextStage: 1 | 2;
  } | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RunnerEngine | null>(null);
  const hasWatchedCutsceneRef = useRef(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedStage, setSelectedStage] = useState<1 | 2>(() =>
    parseSafeStageParam(window.location.search),
  );
  const [loadProgress, setLoadProgress] = useState<LoadProgress>(INITIAL_LOAD);
  const [loadingMenuVisible, setLoadingMenuVisible] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1' && !params.get('cutscene');
  });

  useEffect(() => {
    if (studioOpen) return;
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const hasCutsceneParam = Boolean(params.get('cutscene'));
    const initialStage = parseSafeStageParam(window.location.search);

    setLoadProgress(INITIAL_LOAD);
    setLoadingMenuVisible(!autostart && !hasCutsceneParam);

    const engine = new RunnerEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
      (progress) => {
        setLoadProgress(progress);
      },
      initialStage,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [studioOpen]);

  const launchStageOrCustomCutscene = useCallback(
    (stage: 1 | 2, preferOpeningSlot: boolean) => {
      const stageSlot = `stage_${stage}_intro` as CutsceneUsageSlot;
      const customDoc =
        getRegisteredCutsceneForSlot(stageSlot) ??
        (preferOpeningSlot ? getRegisteredCutsceneForSlot('opening') : null);
      if (customDoc) {
        setActiveCustomCutscene({ doc: customDoc, nextStage: stage });
        return true;
      }
      return false;
    },
    [],
  );

  const handleSelectStage = useCallback(
    (stage: 1 | 2) => {
      if (stage === 2 && !hud.stage2Unlocked) return;
      setSelectedStage(stage);
    },
    [hud.stage2Unlocked],
  );

  const handleStartFromLoadingMenu = useCallback(() => {
    tryEnterMobileFullscreen();
    setLoadingMenuVisible(false);
    hasWatchedCutsceneRef.current = true;
    if (!launchStageOrCustomCutscene(1, true)) {
      engineRef.current?.playOpeningCutscene(1);
    }
  }, [launchStageOrCustomCutscene]);

  const handleEnterMainMenu = useCallback(() => {
    tryEnterMobileFullscreen();
    setLoadingMenuVisible(false);
  }, []);

  const handleStart = useCallback(() => {
    tryEnterMobileFullscreen();
    const effectiveStage: 1 | 2 = selectedStage === 2 && hud.stage2Unlocked ? 2 : 1;
    if (effectiveStage === 2) {
      hasWatchedCutsceneRef.current = true;
      if (!launchStageOrCustomCutscene(2, false)) {
        engineRef.current?.startRun(2);
      }
      return;
    }
    if (!hasWatchedCutsceneRef.current) {
      hasWatchedCutsceneRef.current = true;
      if (!launchStageOrCustomCutscene(1, true)) {
        engineRef.current?.playOpeningCutscene(1);
      }
    } else {
      engineRef.current?.startRun(1);
    }
  }, [selectedStage, hud.stage2Unlocked, launchStageOrCustomCutscene]);

  const handleReplayCutscene = useCallback(() => {
    tryEnterMobileFullscreen();
    hasWatchedCutsceneRef.current = true;
    if (selectedStage === 2 && hud.stage2Unlocked) {
      engineRef.current?.playCatchSnowballCutscene();
      return;
    }
    if (!launchStageOrCustomCutscene(1, true)) {
      engineRef.current?.playOpeningCutscene(1);
    }
  }, [selectedStage, hud.stage2Unlocked, launchStageOrCustomCutscene]);

  const handleSkipCutscene = useCallback(() => {
    engineRef.current?.skipCutscene();
  }, []);

  const handleNextStage = useCallback(() => {
    engineRef.current?.nextStage();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartRun();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleRewindStart = useCallback(() => {
    engineRef.current?.setRewindInput(true);
  }, []);

  const handleRewindEnd = useCallback(() => {
    engineRef.current?.setRewindInput(false);
  }, []);

  const handleGiveUpLastLife = useCallback(() => {
    engineRef.current?.giveUpLastLife();
  }, []);

  const handleLaneLeft = useCallback(() => {
    engineRef.current?.shiftLane(-1);
  }, []);

  const handleLaneRight = useCallback(() => {
    engineRef.current?.shiftLane(1);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleSlide = useCallback(() => {
    engineRef.current?.triggerSlide();
  }, []);

  const handleFightQteInput = useCallback((keyCode: string) => {
    engineRef.current?.triggerFightQteInput(keyCode);
  }, []);

  const handleRetryFightQte = useCallback(() => {
    engineRef.current?.retryFightQte();
  }, []);

  if (studioOpen && studioAvailable) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 flex items-center justify-center bg-[#080d18] text-sm font-bold text-sky-300">
            Загрузка 3D-студии кат-сцен...
          </div>
        }
      >
        <CutsceneStudio onExitToGame={() => setStudioOpen(false)} />
      </Suspense>
    );
  }

  return (
    <main className="fixed inset-0 h-[100dvh] w-[100dvw] overflow-hidden bg-[#0a1e5c]">
      {/* Isolated WebGL mount container: never torn down by HUD re-renders */}
      <div ref={mountRef} className="fixed inset-0 h-[100dvh] w-[100dvw]" />

      {/* Pointer-pass-through Game Shell HUD, Cutscene Cinema Bars & Modals */}
      <GameHUD
        hud={hud}
        selectedStage={selectedStage}
        onSelectStage={handleSelectStage}
        onStart={handleStart}
        onReplayCutscene={handleReplayCutscene}
        onSkipCutscene={handleSkipCutscene}
        onNextStage={handleNextStage}
        onRestart={handleRestart}
        onTogglePause={handleTogglePause}
        onReturnTitle={handleReturnTitle}
        onToggleMute={handleToggleMute}
        onRewindStart={handleRewindStart}
        onRewindEnd={handleRewindEnd}
        onGiveUpLastLife={handleGiveUpLastLife}
        onLaneLeft={handleLaneLeft}
        onLaneRight={handleLaneRight}
        onJump={handleJump}
        onSlide={handleSlide}
        onFightQteInput={handleFightQteInput}
        onRetryFightQte={handleRetryFightQte}
      />

      {/* Interactive Winter Loading Menu */}
      <LoadingScreen
        progress={loadProgress}
        visible={loadingMenuVisible}
        muted={hud.muted}
        onStartCutscene={handleStartFromLoadingMenu}
        onEnterMainMenu={handleEnterMainMenu}
        onToggleMute={handleToggleMute}
      />

      {/* Standalone Cutscene Studio Launcher (AI Studio preview ONLY — excluded from WP game build & active gameplay) */}
      {studioAvailable && (loadingMenuVisible || hud.phase === 'title') && !activeCustomCutscene && (
        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="fixed left-3 top-3 z-[60] flex items-center gap-1.5 rounded-lg border border-amber-400/70 bg-[#0d1629]/95 px-3 py-1.5 text-xs font-black tracking-wide text-amber-200 shadow-lg hover:bg-slate-800 cursor-pointer"
        >
          <Clapperboard className="h-4 w-4 text-amber-400" />
          <span>СТУДИЯ КАТ-СЦЕН</span>
        </button>
      )}

      {/* Custom Cutscene Playback Overlay (when a Studio/Google Drive scene is assigned to this game slot) */}
      {activeCustomCutscene && (
        <CustomCutscenePlayer
          doc={activeCustomCutscene.doc}
          onComplete={() => {
            const stageToLaunch = activeCustomCutscene.nextStage;
            setActiveCustomCutscene(null);
            engineRef.current?.startRun(stageToLaunch);
          }}
        />
      )}
    </main>
  );
}

