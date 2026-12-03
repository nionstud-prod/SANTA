import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Film,
  Flag,
  Gamepad2,
  Home,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import { GameHUD } from '../components/GameHUD';
import { RunnerEngine } from '../game/RunnerEngine';
import { MAX_HEARTS } from '../game/rules';
import type { HudSnapshot, LoadProgress } from '../game/types';
import { CustomCutscenePlayer } from './CustomCutscenePlayer';
import type { CutsceneDocument } from './cutsceneSchema';
import {
  GAME_SCENARIO_STEPS,
  SCENARIO_KIND_LABELS,
  detectActiveScenarioStepId,
  getAdjacentScenarioStep,
  getScenarioSummaryStats,
  resolveScenarioWithCustomSlots,
  type ResolvedScenarioStep,
  type ScenarioStepId,
  type ScenarioStepKind,
} from './gameScenario';

interface ScenarioTesterModeProps {
  registeredScenes: readonly CutsceneDocument[];
  onOpenSceneInEditor: (scene: CutsceneDocument) => void;
}

const INITIAL_TESTER_HUD: HudSnapshot = {
  phase: 'title',
  outcome: 'none',
  stage: 1,
  stageMode: 'runner',
  stage2Unlocked: true,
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
  percent: 8,
  label: 'Запуск тестового стенда игры...',
  ready: false,
};

function kindBadgeStyle(kind: ScenarioStepKind): string {
  switch (kind) {
    case 'gameplay':
      return 'border-amber-400/60 bg-amber-950/75 text-amber-200';
    case 'cutscene':
      return 'border-indigo-400/60 bg-indigo-950/75 text-indigo-200';
    case 'mini_cutscene':
      return 'border-rose-400/60 bg-rose-950/75 text-rose-200';
    case 'credits':
      return 'border-emerald-400/60 bg-emerald-950/75 text-emerald-200';
  }
}

function kindIcon(kind: ScenarioStepKind, stage?: 1 | 2) {
  if (kind === 'gameplay') {
    return stage === 2 ? (
      <Snowflake className="h-3.5 w-3.5 text-cyan-300" />
    ) : (
      <Gamepad2 className="h-3.5 w-3.5 text-amber-300" />
    );
  }
  if (kind === 'mini_cutscene') return <Zap className="h-3.5 w-3.5 text-rose-300" />;
  if (kind === 'credits') return <Flag className="h-3.5 w-3.5 text-emerald-300" />;
  return <Film className="h-3.5 w-3.5 text-indigo-300" />;
}

export function ScenarioTesterMode({
  registeredScenes,
  onOpenSceneInEditor,
}: ScenarioTesterModeProps) {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RunnerEngine | null>(null);
  const cardRefs = useRef<Partial<Record<ScenarioStepId, HTMLDivElement | null>>>({});

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_TESTER_HUD);
  const [loadProgress, setLoadProgress] = useState<LoadProgress>(INITIAL_LOAD);
  const [selectedStage, setSelectedStage] = useState<1 | 2>(1);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [lastLaunchedStepId, setLastLaunchedStepId] = useState<ScenarioStepId | null>(null);
  const [previewCustomDoc, setPreviewCustomDoc] = useState<{
    doc: CutsceneDocument;
    stepId: ScenarioStepId;
  } | null>(null);

  const resolvedSteps = useMemo(
    () => resolveScenarioWithCustomSlots(registeredScenes, GAME_SCENARIO_STEPS),
    [registeredScenes],
  );
  const summaryStats = useMemo(() => getScenarioSummaryStats(GAME_SCENARIO_STEPS), []);

  // Mount isolated live RunnerEngine inside Tester Mode viewport
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const engine = new RunnerEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      false,
      (progress) => {
        setLoadProgress(progress);
        if (progress.ready) {
          engine.setTesterStageUnlock(true);
        }
      },
      1,
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const liveStepId = useMemo(() => {
    if (previewCustomDoc) return previewCustomDoc.stepId;
    return detectActiveScenarioStepId(hud);
  }, [hud, previewCustomDoc]);

  const activeStepId = liveStepId ?? lastLaunchedStepId;

  useEffect(() => {
    if (!activeStepId || !sidebarOpen) return;
    const el = cardRefs.current[activeStepId];
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeStepId, sidebarOpen]);

  const launchScenarioStep = useCallback(
    (stepId: ScenarioStepId, offsetSec = 0) => {
      const engine = engineRef.current;
      if (!engine || !loadProgress.ready) return;
      setPreviewCustomDoc(null);
      setLastLaunchedStepId(stepId);

      switch (stepId) {
        case 'opening':
          setSelectedStage(1);
          engine.playOpeningCutscene(1, offsetSec);
          break;
        case 'stage_1':
          setSelectedStage(1);
          engine.startRun(1, false);
          break;
        case 'pre_turbo':
          setSelectedStage(1);
          engine.playPreTurboPreview();
          break;
        case 'catch_snowball':
          setSelectedStage(2);
          engine.playCatchSnowballCutscene(offsetSec);
          break;
        case 'stage_2':
          setSelectedStage(2);
          engine.setTesterStageUnlock(true);
          engine.startRun(2, false);
          if (offsetSec > 0) {
            const targetSlot = offsetSec >= 600 ? 0 : offsetSec >= 500 ? 1 : 0;
            engine.jumpStage2ToDistance(offsetSec, targetSlot, 5);
          }
          break;
        case 'finale_fight':
          setSelectedStage(2);
          engine.playFinaleFightCutscene(offsetSec);
          break;
        case 'fight_qte':
          setSelectedStage(2);
          engine.startFinaleQteFight();
          break;
        case 'credits':
          engine.showCreditsScreen();
          break;
      }
    },
    [loadProgress.ready],
  );

  const handlePrevStep = useCallback(() => {
    const baseId = activeStepId ?? 'opening';
    const prev = getAdjacentScenarioStep(baseId, -1);
    if (prev) {
      launchScenarioStep(prev.id, 0);
    }
  }, [activeStepId, launchScenarioStep]);

  const handleNextStep = useCallback(() => {
    if (!activeStepId) {
      launchScenarioStep('opening', 0);
      return;
    }
    const next = getAdjacentScenarioStep(activeStepId, 1);
    if (next) {
      launchScenarioStep(next.id, 0);
    }
  }, [activeStepId, launchScenarioStep]);

  const handleReturnToTitle = useCallback(() => {
    setPreviewCustomDoc(null);
    setLastLaunchedStepId(null);
    engineRef.current?.returnToTitle();
    engineRef.current?.setTesterStageUnlock(true);
  }, []);

  const handleStartFromTitle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (selectedStage === 2) {
      launchScenarioStep('stage_2', 0);
    } else {
      launchScenarioStep('opening', 0);
    }
  }, [launchScenarioStep, selectedStage]);

  const handleFinishCustomPreview = useCallback(() => {
    const finished = previewCustomDoc;
    setPreviewCustomDoc(null);
    if (!finished) return;
    const next = getAdjacentScenarioStep(finished.stepId, 1);
    if (next) {
      launchScenarioStep(next.id, 0);
    } else {
      handleReturnToTitle();
    }
  }, [handleReturnToTitle, launchScenarioStep, previewCustomDoc]);

  const prevStep = activeStepId ? getAdjacentScenarioStep(activeStepId, -1) : null;
  const nextStep = activeStepId
    ? getAdjacentScenarioStep(activeStepId, 1)
    : GAME_SCENARIO_STEPS[0];

  const liveProgressPct = Math.round(hud.chaseProgress * 100);

  return (
    <div
      data-testid="scenario-tester-mode"
      className="fixed inset-x-0 top-12 bottom-0 z-20 flex overflow-hidden bg-[#060a14] text-slate-100"
    >
      {/* LEFT COLLAPSIBLE SCENARIO & LEVEL SELECTOR PANEL */}
      {sidebarOpen && (
        <aside
          aria-label="Сценарий игры и выбор уровней"
          data-testid="tester-scenario-sidebar"
          className="flex h-full w-[336px] shrink-0 flex-col border-r border-slate-700/85 bg-[#0b1220] xl:w-[392px]"
        >
          {/* Sidebar Header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                <ListOrdered className="h-4 w-4 shrink-0" />
                <span>Режим тестировщика</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {summaryStats.totalSteps} шагов · {summaryStats.gameplayLevels} уровня ·{' '}
                {summaryStats.cutscenes} кат-сцены
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSidebarOpen(false);
              }}
              title="Свернуть панель сценария"
              aria-label="Свернуть панель сценария"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {/* Instant Level Selector (Bypasses Stage 2 Lock Automatically!) */}
          <div className="border-b border-slate-800 bg-[#0d1628] px-3.5 py-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Быстрый выбор уровня
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                <Unlock className="h-2.5 w-2.5" />
                Все открыты
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="tester-quick-stage-1"
                disabled={!loadProgress.ready}
                onClick={(e) => {
                  e.currentTarget.blur();
                  launchScenarioStep('stage_1', 0);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-black transition-colors cursor-pointer disabled:opacity-50 ${
                  activeStepId === 'stage_1'
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : 'border-amber-500/50 bg-amber-950/50 text-amber-100 hover:bg-amber-900/60'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                <span>Тур 1 · Город</span>
              </button>

              <button
                type="button"
                data-testid="tester-quick-stage-2"
                disabled={!loadProgress.ready}
                onClick={(e) => {
                  e.currentTarget.blur();
                  launchScenarioStep('stage_2', 0);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-black transition-colors cursor-pointer disabled:opacity-50 ${
                  activeStepId === 'stage_2'
                    ? 'border-cyan-200 bg-cyan-400 text-slate-950'
                    : 'border-cyan-500/50 bg-cyan-950/50 text-cyan-100 hover:bg-cyan-900/60'
                }`}
              >
                <Snowflake className="h-3.5 w-3.5 shrink-0" />
                <span>Тур 2 · Ком</span>
              </button>
            </div>

            <div className="mt-1.5 flex items-center gap-1.5">
              <button
                type="button"
                data-testid="tester-return-menu"
                disabled={!loadProgress.ready}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleReturnToTitle();
                }}
                className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer disabled:opacity-50"
              >
                <Home className="h-3.5 w-3.5 text-sky-400" />
                <span>Главное меню</span>
              </button>

              <button
                type="button"
                data-testid="tester-restart-current"
                disabled={!loadProgress.ready || !activeStepId}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (activeStepId) launchScenarioStep(activeStepId, 0);
                }}
                className="flex items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer disabled:opacity-40"
                title="Перезапустить текущий шаг"
              >
                <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
                <span>Повтор</span>
              </button>
            </div>
          </div>

          {/* Ordered Campaign Scenario Map (01 -> 07) */}
          <div className="flex-1 overflow-y-auto px-3 py-3">
            <div className="mb-2 flex items-center justify-between px-0.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Черёдность сцен в общем сценарии
              </span>
              <span className="font-mono text-[10px] font-bold text-slate-500">01 → 08</span>
            </div>

            <ol className="flex flex-col" data-testid="scenario-sequence-list">
              {resolvedSteps.map((step: ResolvedScenarioStep, index: number) => {
                const isActive = activeStepId === step.id;
                const stepNum = String(step.order).padStart(2, '0');
                return (
                  <li key={step.id} className="flex flex-col">
                    <div
                      ref={(node) => {
                        cardRefs.current[step.id] = node;
                      }}
                      data-testid={`scenario-card-${step.id}`}
                      data-active={isActive ? 'true' : 'false'}
                      className={`rounded-xl border p-2.5 transition-colors ${
                        isActive
                          ? 'border-sky-400 bg-sky-950/45 shadow-[0_0_0_1px_rgba(56,189,248,0.35)]'
                          : 'border-slate-800 bg-[#0f182b] hover:border-slate-600'
                      }`}
                    >
                      {/* Top row: Step number + Kind badge + Duration + Launch */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`flex h-5 w-6 shrink-0 items-center justify-center rounded font-mono text-[11px] font-black ${
                              isActive
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {stepNum}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider ${kindBadgeStyle(step.kind)}`}
                          >
                            {kindIcon(step.kind, step.stage)}
                            <span>{SCENARIO_KIND_LABELS[step.kind]}</span>
                          </span>
                        </div>

                        <button
                          type="button"
                          data-testid={`launch-step-${step.id}`}
                          disabled={!loadProgress.ready}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            launchScenarioStep(step.id, 0);
                          }}
                          className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                            isActive
                              ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                              : 'border border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700'
                          }`}
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>{isActive ? 'Идёт' : 'Запуск'}</span>
                        </button>
                      </div>

                      {/* Title & Description */}
                      <h3 className="mt-1.5 text-xs font-extrabold leading-snug text-white">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300/90">
                        {step.subtitle}
                      </p>

                      {/* Metadata footer */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400">
                        <span className="font-semibold text-slate-300">{step.durationLabel}</span>
                        <span>·</span>
                        <span>{step.triggerNote}</span>
                      </div>

                      {/* Sub-act quick jump chips for multi-act cutscenes */}
                      {step.acts.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-800/80 pt-2">
                          {step.acts.map((act) => (
                            <button
                              key={act.id}
                              type="button"
                              data-testid={`jump-act-${act.id}`}
                              disabled={!loadProgress.ready}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                launchScenarioStep(step.id, act.offsetSec);
                              }}
                              className="rounded border border-slate-700/90 bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400 hover:bg-sky-950/60 hover:text-sky-200 cursor-pointer disabled:opacity-40"
                            >
                              {act.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Custom Studio/Drive Scene override indicator (if bound to this slot!) */}
                      {step.customCutscene && (
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2 py-1.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                              <Sparkles className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                Своя сцена #{step.customCutscene.sceneNumber}:{' '}
                                {step.customCutscene.title}
                              </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                if (step.customCutscene) {
                                  setPreviewCustomDoc({
                                    doc: step.customCutscene,
                                    stepId: step.id,
                                  });
                                }
                              }}
                              className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-500 cursor-pointer"
                            >
                              Показать
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                if (step.customCutscene) {
                                  onOpenSceneInEditor(step.customCutscene);
                                }
                              }}
                              className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                              title="Открыть в редакторе сцен"
                            >
                              <Clapperboard className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Flow transition arrow between ordered steps */}
                    {index < resolvedSteps.length - 1 && (
                      <div className="flex items-center gap-2 py-1.5 pl-4">
                        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-400">
                          <ArrowDown className="h-3 w-3" />
                        </div>
                        <span className="truncate text-[10px] font-semibold text-slate-400">
                          {step.nextTransitionLabel}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Bottom Sequential Stepper + Compact Live Status */}
          <div className="border-t border-slate-800 bg-[#0d1628] px-3 py-2.5">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-400">
                Сейчас:{' '}
                <strong className="text-sky-300">
                  {activeStepId
                    ? GAME_SCENARIO_STEPS.find((s) => s.id === activeStepId)?.shortTitle
                    : 'Главное меню'}
                </strong>
              </span>
              {hud.phase === 'playing' && (
                <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                  {liveProgressPct}% · {hud.distance}м
                </span>
              )}
              {hud.phase === 'cutscene' && (
                <span className="font-mono text-[10px] font-bold text-indigo-300 tabular-nums">
                  Акт {hud.cutsceneShotIndex + 1}/{hud.cutsceneTotalShots}
                </span>
              )}
              {hud.phase === 'fight_qte' && hud.fightQte && (
                <span className="font-mono text-[10px] font-bold text-rose-300 tabular-nums">
                  Раунд {hud.fightQte.round}/{hud.fightQte.totalRounds} · Лис {hud.fightQte.foxHp}%
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="tester-prev-step"
                disabled={!loadProgress.ready || !prevStep}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handlePrevStep();
                }}
                className="flex items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="truncate">{prevStep ? prevStep.shortTitle : 'Начало'}</span>
              </button>

              <button
                type="button"
                data-testid="tester-next-step"
                disabled={!loadProgress.ready || !nextStep}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleNextStep();
                }}
                className="flex items-center justify-center gap-1 rounded-md border border-sky-500/50 bg-sky-700/80 px-2 py-1.5 text-[11px] font-bold text-white hover:bg-sky-600 cursor-pointer disabled:opacity-40"
              >
                <span className="truncate">{nextStep ? nextStep.shortTitle : 'Конец'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* RIGHT LIVE INTERACTIVE GAME STAGE (CSS transform scopes GameHUD's fixed overlays cleanly inside!) */}
      <div
        data-testid="tester-game-viewport"
        className="relative flex-1 min-w-0 overflow-hidden bg-[#0b1b4a] [transform:translateZ(0)]"
      >
        <div
          ref={stageContainerRef}
          className="absolute inset-0 h-full w-full"
          aria-label="Тестовый предпросмотр игры"
        />

        {/* Floating Re-open Sidebar Button when collapsed */}
        {!sidebarOpen && (
          <button
            type="button"
            data-testid="tester-open-sidebar-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              setSidebarOpen(true);
            }}
            className="fixed left-3 bottom-3 z-40 flex items-center gap-1.5 rounded-lg border border-sky-400/70 bg-[#0b1220]/95 px-3 py-2 text-xs font-bold text-sky-100 shadow-lg hover:bg-slate-800 cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4 text-sky-400" />
            <span>Сценарий и уровни</span>
          </button>
        )}

        {!loadProgress.ready && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#08132d]/95 p-6 text-center">
            <div className="w-full max-w-xs rounded-2xl border border-sky-400/40 bg-[#0d1b3d] p-5 shadow-2xl">
              <div className="text-xs font-black uppercase tracking-wider text-sky-300">
                {loadProgress.label}
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-sky-400 transition-[width] duration-150"
                  style={{ width: `${Math.max(8, Math.min(100, loadProgress.percent))}%` }}
                />
              </div>
              <div className="mt-1.5 font-mono text-[11px] font-bold text-slate-400 tabular-nums">
                {Math.round(loadProgress.percent)}%
              </div>
            </div>
          </div>
        )}

        {loadProgress.ready && !previewCustomDoc && (
          <GameHUD
            hud={hud}
            selectedStage={selectedStage}
            onSelectStage={(stage) => setSelectedStage(stage)}
            onStart={handleStartFromTitle}
            onReplayCutscene={() => launchScenarioStep('opening', 0)}
            onSkipCutscene={() => engineRef.current?.skipCutscene()}
            onNextStage={() => engineRef.current?.nextStage()}
            onRestart={() => engineRef.current?.restartRun()}
            onTogglePause={() => engineRef.current?.togglePause()}
            onReturnTitle={handleReturnToTitle}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onRewindStart={() => engineRef.current?.setRewindInput(true)}
            onRewindEnd={() => engineRef.current?.setRewindInput(false)}
            onGiveUpLastLife={() => engineRef.current?.giveUpLastLife()}
            onLaneLeft={() => engineRef.current?.shiftLane(-1)}
            onLaneRight={() => engineRef.current?.shiftLane(1)}
            onJump={() => engineRef.current?.triggerJump()}
            onSlide={() => engineRef.current?.triggerSlide()}
            onFightQteInput={(code) => engineRef.current?.triggerFightQteInput(code)}
            onRetryFightQte={() => engineRef.current?.retryFightQte()}
          />
        )}

        {previewCustomDoc && (
          <CustomCutscenePlayer
            doc={previewCustomDoc.doc}
            onComplete={handleFinishCustomPreview}
          />
        )}
      </div>
    </div>
  );
}
