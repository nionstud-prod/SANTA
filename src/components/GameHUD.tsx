import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clapperboard,
  Crosshair,
  FastForward,
  Lock,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  Settings,
  ShieldAlert,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getStageConfig } from '../game/rules';
import type { ComicTone, HudSnapshot } from '../game/types';
import {
  ChampagneBottleIcon,
  CheckeredFlagIcon,
  FoxPortraitIcon,
  HeartPipIcon,
  SantaMiniIcon,
  SantaPortraitIcon,
  SnowballMiniIcon,
  TitleEmblemSvg,
} from './GameIcons';

interface GameHUDProps {
  hud: HudSnapshot;
  selectedStage: 1 | 2;
  onSelectStage: (stage: 1 | 2) => void;
  onStart: () => void;
  onReplayCutscene: () => void;
  onSkipCutscene: () => void;
  onNextStage: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
  onRewindStart: () => void;
  onRewindEnd: () => void;
  onGiveUpLastLife: () => void;
  onLaneLeft: () => void;
  onLaneRight: () => void;
  onJump: () => void;
  onSlide: () => void;
  onFightQteInput?: (keyCode: string) => void;
  onRetryFightQte?: () => void;
}

const COMIC_TONE_STYLES: Record<ComicTone, { bg: string; text: string; accent: string }> = {
  gold: { bg: '#ffd829', text: '#0a0d16', accent: '#fff4a3' },
  red: { bg: '#ff2b3d', text: '#fff8dc', accent: '#ff969e' },
  cyan: { bg: '#22e3ff', text: '#07142b', accent: '#bdf7ff' },
  purple: { bg: '#a84dff', text: '#fff7e0', accent: '#e0b8ff' },
  brown: { bg: '#6e3b16', text: '#ffe8a8', accent: '#b87035' },
};

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  selectedStage,
  onSelectStage,
  onStart,
  onReplayCutscene,
  onSkipCutscene,
  onNextStage,
  onRestart,
  onTogglePause,
  onReturnTitle,
  onToggleMute,
  onRewindStart,
  onRewindEnd,
  onGiveUpLastLife,
  onLaneLeft,
  onLaneRight,
  onJump,
  onSlide,
  onFightQteInput,
  onRetryFightQte,
}) => {
  const progressPct = Math.round(hud.chaseProgress * 100);
  const rewindPct = Math.round(hud.rewindEnergy * 100);
  const isSnowball = hud.stageMode === 'snowball';
  const lowHp = hud.phase === 'playing' && hud.maxHearts > 1 && hud.hearts === 1;
  const freezePct = Math.max(0, Math.min(100, (hud.lastLifeFreezeRemaining / 7.0) * 100));
  const stageCfg = getStageConfig(hud.stage);
  const nextStageCfg = getStageConfig(Math.min(2, hud.stage + 1));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between overflow-hidden">
      {/* Subtle Film Grain Graphic Effect (renders cleanly across hardware & software WebGL, zero backdrop-filter!) */}
      <div
        aria-hidden="true"
        data-testid="film-grain-overlay"
        className="film-grain-overlay pointer-events-none fixed -inset-2 z-[3]"
        style={{
          opacity: hud.cutsceneSpyHudActive ? 0.14 : 0.048,
        }}
      />

      {/* Subtle critical low-HP red peripheral vignette (zero backdrop-filter!) */}
      {lowHp && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 90px rgba(220, 28, 36, 0.52)',
          }}
        />
      )}

      {/* Subtle Frost Cane Boost cyan rim aura */}
      {hud.phase === 'playing' && hud.boostActive && !hud.isRewinding && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 75px rgba(24, 224, 255, 0.45)',
          }}
        />
      )}

      {/* Vintage Sepia Peripheral Frame during Active Time Rewind (zero backdrop-filter!) */}
      {hud.phase === 'playing' && hud.isRewinding && (
        <div
          aria-hidden="true"
          data-testid="rewind-sepia-frame"
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 115px rgba(132, 86, 36, 0.72)',
          }}
        />
      )}

      {/* ==================== COMIC-BOOK POP-UP CALLOUT (Cutscene & QTE Fight full drama; Playing tucked upper-left!) ==================== */}
      {(hud.phase === 'cutscene' || hud.phase === 'fight_qte') && hud.comicCallout && (
        <div
          key={hud.comicCallout.id}
          data-testid="comic-callout"
          aria-live="polite"
          className="comic-callout-pop pointer-events-none fixed z-30 select-none"
          style={
            {
              left: `${hud.comicCallout.xPct}%`,
              top: `${hud.comicCallout.yPct}%`,
              '--comic-rot': `${hud.comicCallout.rotateDeg}deg`,
            } as React.CSSProperties
          }
        >
          <div
            className="relative -skew-x-12 border-[3px] border-[#090b12] px-4 py-1.5 shadow-[6px_6px_0_#090b12] sm:px-5 sm:py-2"
            style={{
              backgroundColor: COMIC_TONE_STYLES[hud.comicCallout.tone].bg,
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1 top-0.5 h-1.5 opacity-70"
              style={{
                backgroundColor: COMIC_TONE_STYLES[hud.comicCallout.tone].accent,
              }}
            />
            <span
              className="comic-ink-text block skew-x-12 whitespace-nowrap text-xl font-black uppercase tracking-wider sm:text-3xl"
              style={{
                color:
                  hud.comicCallout.tone === 'gold' || hud.comicCallout.tone === 'cyan'
                    ? '#fffdf2'
                    : COMIC_TONE_STYLES[hud.comicCallout.tone].text,
              }}
            >
              {hud.comicCallout.text}
            </span>
          </div>
        </div>
      )}

      {hud.phase === 'playing' && hud.comicCallout && !hud.foxPanicCutsceneActive && (
        <div
          key={hud.comicCallout.id}
          data-testid="comic-callout"
          aria-live="polite"
          className="pointer-events-none fixed left-3 top-[156px] z-20 select-none sm:left-5 sm:top-[76px]"
        >
          <div
            className="-skew-x-12 border-2 border-[#090b12] px-2.5 py-0.5 shadow-[3px_3px_0_#090b12]"
            style={{
              backgroundColor: COMIC_TONE_STYLES[hud.comicCallout.tone].bg,
            }}
          >
            <span
              className="comic-ink-text block skew-x-12 whitespace-nowrap text-xs font-black uppercase tracking-wider sm:text-sm"
              style={{
                color:
                  hud.comicCallout.tone === 'gold' || hud.comicCallout.tone === 'cyan'
                    ? '#fffdf2'
                    : COMIC_TONE_STYLES[hud.comicCallout.tone].text,
              }}
            >
              {hud.comicCallout.text}
            </span>
          </div>
        </div>
      )}

      {/* ==================== PLAYING TOP HUD (Matches Reference Screenshot!) ==================== */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <header className="flex w-full flex-wrap items-center justify-between gap-y-2.5 px-3 pt-3 sm:flex-nowrap sm:gap-x-4 sm:px-5 sm:pt-4">
          {/* Top-Left: Santa "ОХРАНА" Avatar + 3 Glossy Hearts */}
          <div className="order-1 flex items-center gap-2 sm:gap-2.5">
            <div className="relative shrink-0">
              <SantaPortraitIcon className="h-11 w-11 sm:h-13 sm:w-13 drop-shadow-[0_3px_4px_rgba(6,16,52,0.75)]" />
              <span
                className="absolute -bottom-2 left-0 whitespace-nowrap rounded-md border border-[#9cc4ff] bg-[#0b1f59] px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-black leading-none text-[#ffd84d] tabular-nums"
                aria-label={`Этап ${hud.stage}: ${stageCfg.label}`}
              >
                ЭТ.{hud.stage} · {stageCfg.shortLabel}
              </span>
            </div>

            <div
              className="flex items-center gap-0.5 sm:gap-1"
              role="status"
              aria-label={`Здоровье: ${hud.hearts} из ${hud.maxHearts}`}
            >
              {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                <HeartPipIcon
                  key={idx}
                  filled={idx < hud.hearts}
                  className="h-6 w-6 sm:h-7 sm:w-7 drop-shadow-[0_2px_2px_rgba(6,16,52,0.7)]"
                />
              ))}
            </div>
          </div>

          {/* Top-Center: Progress Bar (Santa-to-Fox in Stage 1; Snowball-to-Valley in Stage 2) */}
          <div
            className="order-3 mx-auto flex w-[84%] max-w-[330px] items-center sm:order-2 sm:w-auto sm:max-w-[380px] sm:flex-1"
            role="progressbar"
            aria-label={
              isSnowball ? 'Прогресс спуска до подножия горы' : 'Прогресс погони за лисом'
            }
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="relative flex h-5 w-full items-center rounded-full border-2 border-[#e3efff] bg-[#0c225e]/95 p-0.5 shadow-[0_3px_0_#07143b]">
              {/* Fill */}
              <div
                className={`h-full rounded-full transition-[width] duration-100 ${
                  isSnowball ? 'bg-[#5ee3ff]' : 'bg-[#ffc924]'
                }`}
                style={{
                  width: `${Math.max(8, progressPct)}%`,
                  boxShadow: isSnowball
                    ? 'inset 0 2px 0 rgba(230,252,255,0.9)'
                    : 'inset 0 2px 0 rgba(255,250,210,0.85)',
                }}
              />
              {/* Moving Avatar on the bar */}
              <div
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-100"
                style={{ left: `${Math.min(82, Math.max(8, progressPct))}%` }}
              >
                {isSnowball ? (
                  <SnowballMiniIcon className="h-8 w-8 sm:h-9 sm:w-9 drop-shadow-[0_2px_3px_rgba(5,12,40,0.85)]" />
                ) : (
                  <SantaMiniIcon className="h-8 w-8 sm:h-9 sm:w-9 drop-shadow-[0_2px_3px_rgba(5,12,40,0.85)]" />
                )}
              </div>
              {/* Finish marker on right end */}
              <div className="pointer-events-none absolute -right-2 top-1/2 flex -translate-y-1/2 items-center">
                {!isSnowball && (
                  <FoxPortraitIcon className="h-8 w-8 sm:h-9 sm:w-9 drop-shadow-[0_2px_3px_rgba(5,12,40,0.85)]" />
                )}
                <CheckeredFlagIcon
                  className={`${isSnowball ? 'mr-1' : '-ml-2'} h-6 w-6 sm:h-7 sm:w-7 drop-shadow-[0_2px_2px_rgba(5,12,40,0.8)]`}
                />
              </div>
            </div>
          </div>

          {/* Top-Right: Champagne Bottles (Stage 1) or Collected-in-Snowball count (Stage 2) + Mute + Pause/Settings */}
          <div className="order-2 flex items-center gap-1.5 sm:order-3 sm:gap-2">
            <div
              className="flex items-center gap-1.5 rounded-full border-2 border-[#6e9eff] bg-[#0c2364]/95 py-1 pl-1.5 pr-3 shadow-[0_3px_0_#07143b]"
              data-testid="coin-counter"
              aria-label={isSnowball ? `Собрано в ком: ${hud.coins}` : `Шампанское: ${hud.coins}`}
            >
              {isSnowball ? (
                <SnowballMiniIcon className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
              ) : (
                <ChampagneBottleIcon className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
              )}
              <span className="hud-stroke-sm text-lg font-black leading-none text-white tabular-nums sm:text-xl">
                {hud.coins}
              </span>
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#d4e7ff] bg-[#1642a8] text-white shadow-[0_3px_0_#07143b] transition-transform hover:bg-[#1e52cc] active:translate-y-0.5 sm:h-11 sm:w-11"
            >
              {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label="Пауза и настройки"
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#d4e7ff] bg-[#1642a8] text-white shadow-[0_3px_0_#07143b] transition-transform hover:bg-[#1e52cc] active:translate-y-0.5 sm:h-11 sm:w-11"
            >
              {hud.phase === 'paused' ? (
                <Play className="h-5 w-5" />
              ) : (
                <Settings className="h-5 w-5" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Compact Single-Row Status Strip pinned strictly top-right (max 2 badges so forward road stays 100% clear!) */}
      {hud.phase === 'playing' &&
        !hud.foxPanicCutsceneActive &&
        (() => {
          const badges: Array<{
            key: string;
            testId?: string;
            label: string;
            cls: string;
            withRewindIcon?: boolean;
          }> = [];
          if (isSnowball) {
            if (hud.isRewinding) {
              badges.push({
                key: 'rewind',
                testId: 'rewind-active-badge',
                label: 'РЕВЕРС',
                cls: 'border-[#f0c784] bg-[#4a3116]/95 text-[#ffdfa8] shadow-[0_2px_0_#241608]',
                withRewindIcon: true,
              });
            }
            if (hud.snowballSurface === 'ceiling') {
              badges.push({
                key: 'surface',
                testId: 'snowball-surface-badge',
                label: 'ПО ПОТОЛКУ!',
                cls: 'border-[#9cf8ff] bg-[#0a4c7a]/95 text-[#b8fcff] shadow-[0_2px_0_#051d42]',
              });
            } else if (
              hud.snowballSurface === 'left_wall' ||
              hud.snowballSurface === 'right_wall'
            ) {
              badges.push({
                key: 'surface',
                testId: 'snowball-surface-badge',
                label: 'ПО СТЕНЕ',
                cls: 'border-[#7ff9ff] bg-[#0a3c78]/95 text-[#98fbff] shadow-[0_2px_0_#051d42]',
              });
            }
            if (hud.snowballAttachedCount > 0) {
              badges.push({
                key: 'skiers',
                testId: 'snowball-skiers-badge',
                label: `В КОМЕ: ${hud.snowballAttachedCount}`,
                cls: 'border-[#ffe27a] bg-[#753e04]/95 text-[#ffea8a] tabular-nums shadow-[0_2px_0_#3a1d02]',
              });
            }
            if (hud.snowballSpeedKmh > 0) {
              badges.push({
                key: 'speed',
                testId: 'snowball-speed-badge',
                label: `${hud.snowballSpeedKmh} КМ/Ч`,
                cls: 'border-[#a8e9ff] bg-[#0c3778]/95 text-[#e4f8ff] tabular-nums shadow-[0_2px_0_#061a42]',
              });
            }
          } else {
            if (hud.foxBrownTurboActive) {
              badges.push({
                key: 'turbo',
                testId: 'brown-turbo-badge',
                label: 'ТУРБО ЛИСА ×2',
                cls: 'border-[#f2c478] bg-[#5c3110]/95 text-[#ffdf9e] shadow-[0_2px_0_#2b1405]',
              });
            }
            if (hud.isRewinding) {
              badges.push({
                key: 'rewind',
                testId: 'rewind-active-badge',
                label: 'РЕВЕРС',
                cls: 'border-[#f0c784] bg-[#4a3116]/95 text-[#ffdfa8] shadow-[0_2px_0_#241608]',
                withRewindIcon: true,
              });
            }
            if (hud.wallRunKind !== null) {
              badges.push({
                key: 'wallrun',
                testId: 'wallrun-badge',
                label:
                  hud.wallRunKind === 'brick_building'
                    ? 'ПО СТЕНЕ'
                    : hud.wallRunKind === 'snowdrift_wall'
                      ? 'ПО СУГРОБУ'
                      : 'ПО БИЛБОРДУ',
                cls: 'border-[#7ff9ff] bg-[#0a3c78]/95 text-[#98fbff] shadow-[0_2px_0_#051d42]',
              });
            }
            if (hud.boostActive) {
              badges.push({
                key: 'boost',
                label: 'ЩИТ ×1.25',
                cls: 'border-[#9cf8ff] bg-[#0a4c7a]/95 text-[#a8fbff] shadow-[0_2px_0_#062542]',
              });
            }
            if (hud.iceGlideActive) {
              badges.push({
                key: 'ice',
                label: 'ЛЁД',
                cls: 'border-[#a8e9ff] bg-[#0c4d94]/95 text-[#d4f6ff] shadow-[0_2px_0_#06254a]',
              });
            }
            if (hud.combo >= 5) {
              badges.push({
                key: 'combo',
                label: `×${hud.combo}`,
                cls: 'border-[#ffe27a] bg-[#753e04]/95 text-[#ffea8a] tabular-nums shadow-[0_2px_0_#3a1d02]',
              });
            }
          }
          const visibleBadges = badges.slice(0, 2);
          if (visibleBadges.length === 0) return null;
          return (
            <div className="flex justify-end px-3 pt-1 sm:px-5">
              <div className="flex flex-nowrap items-center justify-end gap-1.5">
                {visibleBadges.map((b) => (
                  <span
                    key={b.key}
                    data-testid={b.testId}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-black tracking-wide sm:text-[11px] ${b.cls}`}
                  >
                    {b.withRewindIcon && <Rewind className="h-3 w-3 fill-current" />}
                    <span>{b.label}</span>
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

      {/* Approaching Wall-Only Abyss Warning Banner (Stage 1) */}
      {hud.phase === 'playing' &&
        !isSnowball &&
        hud.requiredWallHint !== 0 &&
        !hud.lastLifeFreezeActive &&
        !hud.foxPanicCutsceneActive &&
        !hud.isRewinding && (
          <div
            data-testid="wall-only-warning"
            className="pointer-events-none fixed left-1/2 top-[116px] z-20 -translate-x-1/2 px-2 sm:top-[10vh]"
          >
            <div className="flex items-center gap-1.5 -skew-x-12 border-2 border-[#090b12] bg-[#ffd426] px-3 py-1 text-[#090b12] shadow-[4px_4px_0_#090b12] sm:px-4 sm:py-1">
              <AlertTriangle className="h-4 w-4 shrink-0 skew-x-12 text-[#c8101c]" />
              <span className="skew-x-12 whitespace-nowrap text-xs font-black uppercase tracking-wider sm:text-sm">
                {hud.requiredWallHint === -1
                  ? '<<< НА ЛЕВУЮ СТЕНУ!'
                  : 'НА ПРАВУЮ СТЕНУ! >>>'}
              </span>
            </div>
          </div>
        )}

      {/* Stage 2 Snowball Surface Transition & Cliff Drop Warning Banner */}
      {hud.phase === 'playing' &&
        isSnowball &&
        Boolean(hud.snowballSurfaceHint) &&
        !hud.lastLifeFreezeActive &&
        !hud.isRewinding && (
          <div
            data-testid="snowball-surface-warning"
            className="pointer-events-none fixed left-1/2 top-[116px] z-20 -translate-x-1/2 px-2 sm:top-[10vh]"
          >
            <div
              className={`flex items-center gap-1.5 -skew-x-12 border-2 border-[#090b12] px-3 py-1 shadow-[4px_4px_0_#090b12] sm:px-4 sm:py-1 ${
                hud.snowballSurfaceHint === 'cliff'
                  ? 'bg-[#ff424e] text-[#fff8e0]'
                  : hud.snowballSurfaceHint === 'ceiling'
                    ? 'bg-[#46ebff] text-[#071636]'
                    : 'bg-[#ffd426] text-[#090b12]'
              }`}
            >
              <AlertTriangle
                className={`h-4 w-4 shrink-0 skew-x-12 ${
                  hud.snowballSurfaceHint === 'cliff' ? 'text-[#fff3a6]' : 'text-[#c8101c]'
                }`}
              />
              <span className="skew-x-12 whitespace-nowrap text-xs font-black uppercase tracking-wider sm:text-sm">
                {hud.snowballSurfaceHint === 'left_wall'
                  ? '<<< НА ЛЕВУЮ СТЕНУ!'
                  : hud.snowballSurfaceHint === 'right_wall'
                    ? 'НА ПРАВУЮ СТЕНУ! >>>'
                    : hud.snowballSurfaceHint === 'ceiling'
                      ? '▲ ПЕРЕХОД НА ПОТОЛОК!'
                      : 'ОБРЫВ ВПЕРЕДИ!'}
              </span>
            </div>
          </div>
        )}

      {/* ==================== PRE-TURBO CATCH ZOOM MINI-CUTSCENE ==================== */}
      {hud.phase === 'playing' && hud.foxPanicCutsceneActive && (
        <div
          data-testid="fox-panic-cutscene"
          className="pointer-events-none fixed inset-0 z-25 flex flex-col justify-between"
        >
          <div className="flex h-[8.5vh] min-h-[48px] w-full items-center justify-between bg-[#05060c] px-4 sm:px-7">
            <div className="flex items-center gap-2 font-mono text-xs font-black uppercase tracking-widest text-[#ff6b52]">
              <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[#ff2a38]" />
              <span>ПОГОНЯ · ДЕД МОРОЗ ДОГОНЯЕТ!</span>
            </div>
            <span className="rounded-md border border-[#f5c76e] bg-[#4f290b] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#ffe29e]">
              ТРЕВОГА!
            </span>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0"
            style={{
              boxShadow: 'inset 0 0 95px rgba(15, 6, 4, 0.72)',
            }}
          />

          <div className="flex h-[11vh] min-h-[62px] w-full items-center justify-center bg-[#05060c] px-4 text-center sm:px-10">
            <p className="max-w-2xl text-base font-black tracking-wide text-[#ffe8ad] sm:text-xl">
              {hud.foxPanicCaption}
            </p>
          </div>
        </div>
      )}

      {/* ==================== LAST-LIFE FREEZE-FRAME + TIME REWIND RESCUE MODAL ==================== */}
      {hud.phase === 'playing' && hud.lastLifeFreezeActive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Последняя жизнь — возврат во времени"
          data-testid="last-life-freeze-overlay"
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#06102b]/65 px-4"
        >
          <div className="w-full max-w-md rounded-3xl border-[4px] border-[#ffd84d] bg-[#121f4a] p-6 text-white shadow-[0_10px_0_#070c1f,0_24px_60px_rgba(3,8,28,0.88)]">
            <div className="mb-3 flex flex-col items-center text-center">
              <div className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-[#ffe38a] bg-[#c91c28] shadow-[0_4px_0_#660a10]">
                <ShieldAlert className="h-8 w-8 text-[#fff6cf]" />
              </div>

              <h2 className="comic-ink-text text-2xl font-black uppercase tracking-wide text-[#ffd84d] sm:text-3xl">
                ПОСЛЕДНЯЯ ЖИЗНЬ!
              </h2>
              <p className="mt-1 text-base font-extrabold text-[#9ff4ff]">
                ВРЕМЯ ЗАСТЫЛО — ТЫ МОЖЕШЬ СПАСТИСЬ!
              </p>
              <p className="mt-2.5 rounded-xl border-2 border-[#395cb8] bg-[#0b173d] px-3.5 py-2.5 text-sm font-bold leading-snug text-[#e8f1ff]">
                Нажми и удерживай{' '}
                <span className="rounded border border-[#ffd85c] bg-[#2a3f82] px-1.5 py-0.5 font-black text-[#ffe478]">
                  E
                </span>{' '}
                или{' '}
                <span className="rounded border border-[#ffd85c] bg-[#2a3f82] px-1.5 py-0.5 font-black text-[#ffe478]">
                  Shift
                </span>{' '}
                (или кнопку ниже), чтобы включить{' '}
                <span className="font-black text-[#ffd85c]">возврат во времени</span> и отмотать удар назад!
              </p>
            </div>

            {/* Freeze-frame countdown bar */}
            <div className="mb-4">
              <div className="mb-1 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#b7d0ff]">
                <span>Окно спасения</span>
                <span className="tabular-nums text-[#ffd85c]">
                  {hud.lastLifeFreezeRemaining.toFixed(1)} с
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#6a93f0] bg-[#081230]">
                <div
                  className="h-full rounded-full bg-[#ffbe24] transition-[width] duration-75"
                  style={{ width: `${freezePct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="freeze-rewind-btn"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRewindStart();
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onRewindEnd();
                }}
                onPointerLeave={onRewindEnd}
                onPointerCancel={onRewindEnd}
                className="flex w-full touch-none select-none items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#fff5c7] bg-[#df8b12] py-3.5 text-lg font-black uppercase tracking-wide text-white shadow-[0_5px_0_#7d4805] hover:bg-[#f29b1a] active:translate-y-0.5 sm:text-xl"
              >
                <Rewind className="h-6 w-6 fill-white" />
                <span>УДЕРЖИВАЙ: ВРЕМЯ [E]</span>
              </button>

              <button
                type="button"
                data-testid="freeze-giveup-btn"
                onClick={onGiveUpLastLife}
                className="w-full rounded-2xl border-2 border-[#526fb8] bg-[#0b1840] py-2.5 text-sm font-extrabold tracking-wide text-[#c8dcff] hover:bg-[#142763]"
              >
                СДАТЬСЯ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CINEMATIC 7-ACT SPY-HEIST OPENING CUTSCENE OVERLAY ==================== */}
      {hud.phase === 'cutscene' && (
        <div
          data-testid="cutscene-overlay"
          className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between"
        >
          {/* Smooth Dark Cross-Fade Layer between Camera Shots */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 bg-[#030612]"
            style={{ opacity: hud.cutsceneFadeOpacity }}
          />

          {/* Red Security Alarm Border when Siren Triggers */}
          {hud.cutsceneAlarmActive && (
            <div
              aria-hidden="true"
              data-testid="cutscene-alarm-frame"
              className="pointer-events-none fixed inset-0 z-[5]"
              style={{
                boxShadow: 'inset 0 0 110px rgba(235, 22, 36, 0.72)',
              }}
            />
          )}

          {/* First-Person Fox Authentic Green-Phosphor Night-Vision Goggles (ПНВ) Spy HUD */}
          {hud.cutsceneSpyHudActive && (
            <>
              {/* Realistic Green Phosphor Optic Vignette + Subtle Horizontal Scanlines */}
              <div
                aria-hidden="true"
                data-testid="spy-nvg-mask"
                className="pointer-events-none fixed inset-0 z-[5]"
                style={{
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(30,255,95,0.08) 18%, rgba(6,58,18,0.52) 56%, rgba(1,16,5,0.94) 88%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-[5] opacity-30"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(64,255,112,0.18) 0px, rgba(64,255,112,0.18) 1px, transparent 1px, transparent 4px)',
                }}
              />

              <div
                data-testid="spy-fox-hud"
                className="pointer-events-none fixed inset-x-4 inset-y-[12.5vh] z-[6] flex items-center justify-center sm:inset-x-12"
              >
                <div className="relative h-full w-full max-w-4xl">
                  {/* Crisp Phosphor-Green NVG Viewfinder Brackets */}
                  <div className="absolute left-0 top-0 h-9 w-9 border-l-[3px] border-t-[3px] border-[#4dff7a] sm:h-11 sm:w-11" />
                  <div className="absolute right-0 top-0 h-9 w-9 border-r-[3px] border-t-[3px] border-[#4dff7a] sm:h-11 sm:w-11" />
                  <div className="absolute bottom-0 left-0 h-9 w-9 border-b-[3px] border-l-[3px] border-[#4dff7a] sm:h-11 sm:w-11" />
                  <div className="absolute bottom-0 right-0 h-9 w-9 border-b-[3px] border-r-[3px] border-[#4dff7a] sm:h-11 sm:w-11" />

                  {/* Top-left Green Phosphor NVG Optical Mode Header */}
                  <div className="absolute left-3 top-3 rounded-lg border border-[#4dff7a]/75 bg-[#031c09]/85 px-2.5 py-1.5 font-mono text-[10px] font-bold tracking-wider text-[#7dff9e] shadow-[0_0_16px_rgba(38,255,96,0.22)] sm:left-4 sm:top-4 sm:px-3 sm:text-xs">
                    <div>ПНВ ЛИСА · ЗЕЛЁНЫЙ ФОСФОР ×2.4</div>
                    <div className="text-[#c6ffd3]">
                      {hud.cutsceneSpyLocked
                        ? 'ЗАХВАТ ЦЕЛИ: 100% ПОДТВЕРЖДЕНО'
                        : 'АНАЛИЗ ПОМЕЩЕНИЯ...'}
                    </div>
                  </div>

                  {/* Top-right Green NVG Telemetry Readout */}
                  <div className="hidden rounded-lg border border-[#4dff7a]/75 bg-[#031c09]/85 px-3 py-1.5 text-right font-mono text-xs font-bold tracking-wider text-[#92ffad] sm:absolute sm:right-4 sm:top-4 sm:block">
                    <div>ОБЪЕКТ: МЕШОК С ПОДАРКАМИ</div>
                    <div className="text-[#c6ffd3]">ДИСТАНЦИЯ: 4.8 м · ОХРАНА: СПИТ</div>
                  </div>

                  {/* Center Phosphor-Green NVG Reticle + Vertical Scan Sweep */}
                  <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                    <div
                      className={`relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-[3px] transition-colors sm:h-44 sm:w-44 ${
                        hud.cutsceneSpyLocked
                          ? 'border-[#b8ff7a] bg-[#22ff5e]/15 shadow-[0_0_26px_rgba(74,255,112,0.5)]'
                          : 'border-[#4dff7a]/90 bg-[#18d44a]/10'
                      }`}
                    >
                      <Crosshair
                        className={`h-16 w-16 sm:h-20 sm:w-20 ${
                          hud.cutsceneSpyLocked ? 'text-[#d9ff9e]' : 'text-[#5eff85]'
                        }`}
                      />
                      <div
                        aria-hidden="true"
                        className="spy-scan-bar absolute inset-x-0 h-1 bg-[#7dff9e]/90"
                      />
                    </div>

                    {/* Target Lock Banner */}
                    <div
                      data-testid="spy-target-locked"
                      className={`mt-3 border-[3px] px-4 py-1 font-mono text-sm font-black uppercase tracking-widest shadow-[4px_4px_0_#021205] sm:text-base ${
                        hud.cutsceneSpyLocked
                          ? 'border-[#d6ff9e] bg-[#146e27] text-[#e6ffcf]'
                          : 'border-[#4dff7a]/80 bg-[#04240b]/90 text-[#86ffa4]'
                      }`}
                    >
                      {hud.cutsceneSpyLocked ? 'ЦЕЛЬ ВЫБРАНА!' : 'СКАНИРОВАНИЕ ЦЕЛИ...'}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Matrix Bullet-Time Green Peripheral Glow during Finale Cutscene */}
          {hud.finaleStyleMode === 'matrix' && (
            <div
              aria-hidden="true"
              data-testid="finale-matrix-frame"
              className="pointer-events-none fixed inset-0 z-[5]"
              style={{
                boxShadow: 'inset 0 0 115px rgba(24, 215, 112, 0.45)',
              }}
            />
          )}

          {/* Retro Japanese Martial-Arts Cinema Golden-Crimson Frame */}
          {hud.finaleStyleMode === 'retro_jp' && (
            <div
              aria-hidden="true"
              data-testid="finale-retro-frame"
              className="pointer-events-none fixed inset-0 z-[5]"
              style={{
                boxShadow: 'inset 0 0 105px rgba(196, 56, 22, 0.48)',
              }}
            />
          )}

          {/* Top Cinema Letterbox Bar (No scene counter — clean cinema frame!) */}
          <div className="relative z-10 flex h-[9.5vh] min-h-[54px] w-full items-center justify-between bg-[#040712] px-4 sm:px-7">
            <div className="flex items-center gap-3 text-xs font-black tracking-widest text-[#9bbcff] uppercase">
              {hud.cutsceneAlarmActive && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#ff6b76] bg-[#7a0c16] px-2.5 py-0.5 text-[11px] font-black text-[#ffe4e6]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#ffd84d]" />
                  ТРЕВОГА · СИГНАЛИЗАЦИЯ!
                </span>
              )}
              {hud.finaleStyleMode === 'matrix' && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#4dff88] bg-[#083b1c] px-2.5 py-0.5 font-mono text-[11px] font-black text-[#9dffbc]">
                  BULLET TIME · 360°
                </span>
              )}
              {hud.finaleStyleMode === 'retro_jp' && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#ffbe55] bg-[#6e1a0c] px-2.5 py-0.5 text-[11px] font-black text-[#ffe6a8]">
                  КУНГ-ФУ · ФИНАЛЬНАЯ СХВАТКА!
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="skip-cutscene-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkipCutscene();
              }}
              className="pointer-events-auto flex items-center gap-2 rounded-xl border-2 border-[#7ba8ff] bg-[#133384] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-white shadow-[0_2px_0_#07143b] transition-transform hover:bg-[#1c48b8] active:translate-y-0.5 sm:text-sm"
            >
              <span>ПРОПУСТИТЬ [SPACE]</span>
              <FastForward className="h-4 w-4" />
            </button>
          </div>

          {/* Bottom Cinema Letterbox Bar with Russian Subtitles */}
          <div className="relative z-10 flex h-[12vh] min-h-[68px] w-full items-center justify-center bg-[#040712] px-5 text-center sm:px-10">
            <p
              data-testid="cutscene-caption"
              className="max-w-2xl text-base font-extrabold tracking-wide text-[#fff6dc] sm:text-xl"
            >
              {hud.cutsceneCaption}
            </p>
          </div>
        </div>
      )}

      {/* ==================== INTERACTIVE POST-FINALE QTE BOSS FIGHT OVERLAY ==================== */}
      {hud.phase === 'fight_qte' &&
        hud.fightQte &&
        (() => {
          const qte = hud.fightQte;
          const isParry = qte.action === 'parry';
          const isMatrix = qte.cameraAngle === 'matrix_orbit';
          const ringRadius = 54;
          const ringCircumference = 2 * Math.PI * ringRadius;
          const ringOffset = ringCircumference * (1 - qte.remainingRatio);
          return (
            <div
              data-testid="fight-qte-overlay"
              className="pointer-events-none fixed inset-0 z-25 flex flex-col justify-between"
            >
              {/* Peripheral Cinema Action Frame (zero backdrop-filter!) */}
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-[4]"
                style={{
                  boxShadow: isMatrix
                    ? 'inset 0 0 115px rgba(24, 215, 112, 0.5)'
                    : 'inset 0 0 105px rgba(204, 58, 22, 0.45)',
                }}
              />

              {/* Top Cinema Combat HUD Bar: Santa Hearts | Round & Camera Cut | Fox HP */}
              <div className="relative z-10 flex min-h-[62px] w-full flex-wrap items-center justify-between gap-2 bg-[#040712]/96 px-3 py-2 sm:flex-nowrap sm:px-6">
                {/* Santa Hearts */}
                <div className="flex items-center gap-2">
                  <SantaPortraitIcon className="h-10 w-10 shrink-0 sm:h-11 sm:w-11" />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#ffd84d]">
                      ДЕД МОРОЗ
                    </span>
                    <div
                      className="flex items-center gap-0.5"
                      data-testid="qte-santa-hearts"
                      aria-label={`Здоровье Деда Мороза: ${qte.santaHearts} из ${qte.maxSantaHearts}`}
                    >
                      {Array.from({ length: qte.maxSantaHearts }).map((_, idx) => (
                        <HeartPipIcon
                          key={idx}
                          filled={idx < qte.santaHearts}
                          className="h-5 w-5 sm:h-6 sm:w-6"
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Center: Round Counter + Active Camera Angle Cut Badge */}
                <div className="order-3 flex w-full items-center justify-center gap-2 sm:order-2 sm:w-auto">
                  <span
                    data-testid="qte-round-badge"
                    className="rounded-md border border-[#ffd84d] bg-[#1b2b66] px-2.5 py-1 font-mono text-xs font-black tracking-wider text-[#ffe98a] tabular-nums"
                  >
                    РАУНД {qte.round}/{qte.totalRounds}
                  </span>
                  <span
                    data-testid="qte-camera-badge"
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-black uppercase tracking-wider ${
                      isMatrix
                        ? 'border-[#4dff88] bg-[#083b1c] text-[#9dffbc]'
                        : 'border-[#ffbe55] bg-[#6e1a0c] text-[#ffe6a8]'
                    }`}
                  >
                    {qte.cameraBadge}
                  </span>
                </div>

                {/* Right: Fox HP Bar + Mute */}
                <div className="order-2 flex items-center gap-2 sm:order-3">
                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider">
                      <span className="text-[#ff9c59]">ЛИС</span>
                      <span
                        data-testid="qte-fox-hp"
                        className="font-mono text-[#ffe4a0] tabular-nums"
                      >
                        {qte.foxHp}%
                      </span>
                    </div>
                    <div className="mt-0.5 h-3.5 w-28 overflow-hidden rounded-full border-2 border-[#ffbe55] bg-[#1b0b08] sm:w-36">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#ff2a38] to-[#ffae24] transition-[width] duration-200"
                        style={{ width: `${Math.max(0, Math.min(100, qte.foxHp))}%` }}
                      />
                    </div>
                  </div>
                  <FoxPortraitIcon className="h-10 w-10 shrink-0 sm:h-11 sm:w-11" />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleMute();
                    }}
                    aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
                    className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#8fb6ff] bg-[#133384] text-white hover:bg-[#1c48b8]"
                  >
                    {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Circular On-Screen Interactive QTE Key Prompt (Keyboard OR Click/Tap!) */}
              {qte.promptActive && (
                <div
                  className="pointer-events-auto fixed z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center select-none"
                  style={{ left: `${qte.xPct}%`, top: `${qte.yPct}%` }}
                >
                  <button
                    type="button"
                    data-testid="qte-circle-prompt"
                    data-key-code={qte.keyCode}
                    data-action={qte.action}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      onFightQteInput?.(qte.keyCode);
                    }}
                    aria-label={`${qte.actionLabel} — нажмите клавишу ${qte.keyLabel}`}
                    className="group relative flex h-[124px] w-[124px] cursor-pointer items-center justify-center rounded-full focus:outline-none active:scale-95 sm:h-[136px] sm:w-[136px]"
                  >
                    {/* Shrinking SVG Circular Timing Ring */}
                    <svg
                      viewBox="0 0 124 124"
                      className="pointer-events-none absolute inset-0 h-full w-full -rotate-90 drop-shadow-[0_6px_18px_rgba(0,0,0,0.75)]"
                    >
                      <circle
                        cx="62"
                        cy="62"
                        r={ringRadius}
                        fill={isParry ? 'rgba(6, 28, 66, 0.90)' : 'rgba(68, 14, 12, 0.90)'}
                        stroke="rgba(255, 255, 255, 0.22)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="62"
                        cy="62"
                        r={ringRadius}
                        fill="none"
                        stroke={isParry ? '#2ae8ff' : '#ffd229'}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>

                    {/* Inner Tactile Round Key Cap */}
                    <div
                      className={`relative flex h-[86px] w-[86px] flex-col items-center justify-center rounded-full border-[3px] shadow-[0_6px_0_#070d1c] transition-transform group-hover:scale-105 sm:h-[94px] sm:w-[94px] ${
                        isParry
                          ? 'border-[#bdf9ff] bg-[#0e569c] text-white'
                          : 'border-[#fff2ad] bg-[#d9281c] text-[#fffdf0]'
                      }`}
                    >
                      <span
                        className={`comic-ink-text font-black tracking-wider ${
                          qte.keyLabel.length > 2
                            ? 'text-base sm:text-lg'
                            : 'text-3xl sm:text-4xl'
                        }`}
                      >
                        {qte.keyLabel}
                      </span>
                    </div>
                  </button>

                  <div
                    className={`mt-2 -skew-x-12 border-2 border-[#090b12] px-3 py-1 shadow-[4px_4px_0_#090b12] ${
                      isParry
                        ? 'bg-[#22e3ff] text-[#051833]'
                        : 'bg-[#ffd829] text-[#0b0e18]'
                    }`}
                  >
                    <span className="block skew-x-12 whitespace-nowrap text-xs font-black uppercase tracking-wider sm:text-sm">
                      {qte.actionLabel}
                    </span>
                  </div>
                </div>
              )}

              {/* Bottom Cinema Control Hint Bar */}
              <div className="relative z-10 flex min-h-[58px] w-full items-center justify-center bg-[#040712]/96 px-4 py-2 text-center">
                <p className="max-w-2xl text-xs font-extrabold tracking-wide text-[#fff2cc] sm:text-base">
                  {qte.phase === 'ko_outro'
                    ? 'НОКАУТ! Дед Мороз отправляет Лиса в сугроб!'
                    : qte.promptActive
                      ? `ЖМИ [${qte.keyLabel}] (или нажми на кружок), чтобы ${isParry ? 'отбить удар Лиса' : 'ударить в ответ'}!`
                      : 'Следи за сменой камеры и готовься нажать клавишу в кружке!'}
                </p>
              </div>

              {/* Defeat Retry Dialog (if Santa loses all 3 hearts in QTE duel) */}
              {qte.phase === 'defeat' && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Поражение в схватке"
                  data-testid="qte-defeat-modal"
                  className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#040a1d]/82 px-4"
                >
                  <div className="w-full max-w-sm rounded-3xl border-[3px] border-[#ff8088] bg-[#10296e] p-6 text-center text-white shadow-[0_10px_0_#07143b]">
                    <div className="mb-3 flex items-center justify-center gap-3">
                      <SantaPortraitIcon className="h-14 w-14" />
                      <FoxPortraitIcon className="h-12 w-12" />
                    </div>
                    <h2 className="comic-ink-text text-2xl font-black uppercase tracking-wide text-[#ff737a] sm:text-3xl">
                      ЛИС ПЕРЕХИТРИЛ!
                    </h2>
                    <p className="mt-1.5 text-sm font-bold text-[#d2e4ff]">
                      Попробуй ещё раз — нажимай клавиши в кружках вовремя, чтобы отбить удары и победить Лиса!
                    </p>
                    <div className="mt-5 flex flex-col gap-2.5">
                      <button
                        type="button"
                        data-testid="qte-retry-btn"
                        onClick={() => onRetryFightQte?.()}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#fff4c4] bg-[#df2026] py-3 text-lg font-black uppercase tracking-wide text-white shadow-[0_4px_0_#7d0c10] hover:bg-[#f22a30] active:translate-y-0.5"
                      >
                        <RotateCcw className="h-5 w-5" />
                        <span>ПОВТОРИТЬ БОЙ</span>
                      </button>
                      <button
                        type="button"
                        onClick={onReturnTitle}
                        className="w-full rounded-2xl border-2 border-[#4d75cc] bg-[#0c215c] py-2.5 text-sm font-bold text-[#cfe2ff] hover:bg-[#14307d]"
                      >
                        В ГЛАВНОЕ МЕНЮ
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

      {/* ==================== TITLE SCREEN OVERLAY ==================== */}
      {hud.phase === 'title' && (
        <div className="flex flex-1 flex-col justify-between px-4 py-6 sm:px-8 sm:py-8">
          {/* Upper Sky Negative-Space Title Lockup + Cutscene Replay & Audio Toggle */}
          <div className="relative flex w-full flex-col items-center pt-1 sm:pt-3">
            <div className="absolute right-0 top-0 flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReplayCutscene();
                }}
                aria-label="Смотреть заставку"
                title="Смотреть заставку"
                className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-xl border-2 border-[#cfe4ff] bg-[#133894]/95 px-3 text-xs font-extrabold tracking-wide text-white shadow-[0_3px_0_#07143b] transition-transform hover:bg-[#1b49bd] active:translate-y-0.5"
              >
                <Clapperboard className="h-4 w-4 text-[#ffd84d]" />
                <span className="hidden sm:inline">ЗАСТАВКА</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
                className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#cfe4ff] bg-[#133894]/95 text-white shadow-[0_3px_0_#07143b] transition-transform hover:bg-[#1b49bd] active:translate-y-0.5"
              >
                {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>

            <TitleEmblemSvg className="w-[310px] sm:w-[430px]" />
          </div>

          {/* Lower Safe Margin: Tour Selector + Primary Start CTA + Single Flat Control Hint Line */}
          <div className="flex flex-col items-center gap-3 pb-2 sm:pb-4">
            {hud.bestScore > 0 && (
              <div className="hud-stroke-sm text-sm font-extrabold tracking-wider text-[#ffe273] tabular-nums">
                РЕКОРД: {hud.bestScore}
              </div>
            )}

            {/* 2-Stage Campaign Selector (Stage 2 locked until Stage 1 is completed) */}
            <div className="flex flex-col items-center gap-1.5">
              <div
                role="group"
                aria-label="Выбор тура"
                className="pointer-events-auto inline-flex items-center gap-1 rounded-xl border-2 border-[#9ec5ff] bg-[#0a1d52]/95 p-1 shadow-[0_4px_0_#061133]"
              >
                <button
                  type="button"
                  data-testid="select-stage-1"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectStage(1);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-black uppercase tracking-wider transition-colors sm:px-4 ${
                    selectedStage === 1
                      ? 'bg-[#ffd426] text-[#091538]'
                      : 'text-[#cde0ff] hover:text-white'
                  }`}
                >
                  1 · ГОРОД
                </button>
                <button
                  type="button"
                  data-testid="select-stage-2"
                  disabled={!hud.stage2Unlocked}
                  aria-disabled={!hud.stage2Unlocked}
                  title={
                    hud.stage2Unlocked
                      ? '2-й тур: Спуск снежным комом с горы'
                      : 'Пройдите 1-й тур, чтобы открыть 2-й тур'
                  }
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (hud.stage2Unlocked) onSelectStage(2);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-black uppercase tracking-wider transition-colors sm:px-4 ${
                    !hud.stage2Unlocked
                      ? 'cursor-not-allowed bg-[#08153d]/80 text-[#7390c4] opacity-75'
                      : selectedStage === 2
                        ? 'bg-[#46e3ff] text-[#051a33]'
                        : 'text-[#cde0ff] hover:text-white'
                  }`}
                >
                  {!hud.stage2Unlocked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                  <span>2 · СНЕЖНЫЙ КОМ</span>
                </button>
              </div>
              {!hud.stage2Unlocked && (
                <p
                  data-testid="stage-2-locked-hint"
                  className="hud-stroke-sm text-center text-[11px] font-bold tracking-wide text-[#a8cbff]"
                >
                  Пройдите 1-й тур, чтобы открыть спуск снежным комом
                </p>
              )}
            </div>

            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl border-[3px] border-[#fff5cf] bg-[#df2026] px-10 py-3 text-2xl font-black tracking-wider text-white shadow-[0_6px_0_#7f0c11,0_12px_28px_rgba(5,12,42,0.65)] transition-transform hover:-translate-y-0.5 hover:bg-[#f0282e] active:translate-y-1 sm:px-12 sm:py-4 sm:text-3xl"
            >
              <Play className="h-7 w-7 fill-white" />
              <span>ИГРАТЬ</span>
            </button>

            <p className="hud-stroke-sm hidden text-center text-xs font-bold tracking-wide text-[#dceaff] sm:block sm:text-sm">
              {selectedStage === 2
                ? '← → Руление по склону, стенам и потолку · E / Shift Возврат времени'
                : '← → Полосы · ↑ / Пробел Прыжок (×2 Сальто!) · Прыжок + ←/→ Бег по стенам · ↓ Подкат · E / Shift Время'}
            </p>
            <p className="hud-stroke-sm text-center text-[11px] font-bold tracking-wide text-[#dceaff] sm:hidden">
              {selectedStage === 2
                ? 'Кнопки ◀ ▶ или свайпы влево/вправо · Удерживайте ВРЕМЯ для реверса'
                : 'Свайпы или кнопки внизу · Двойной прыжок = Сальто!'}
            </p>
          </div>
        </div>
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {hud.phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Пауза"
          className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#061238]/70 px-4"
        >
          <div className="w-full max-w-sm rounded-3xl border-[3px] border-[#9ec5ff] bg-[#10296e] p-6 text-white shadow-[0_10px_0_#07143b,0_22px_48px_rgba(3,9,30,0.8)]">
            <div className="mb-4 flex items-center justify-center gap-2.5">
              <Pause className="h-7 w-7 text-[#ffd43b]" />
              <h2 className="hud-stroke text-3xl font-black tracking-wide text-white">
                ПАУЗА
              </h2>
            </div>

            <div className="mb-5 grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#3d68c7] bg-[#0a1d54] p-3 text-center">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  {isSnowball ? 'В КОМЕ' : 'ШАМПАНСКОЕ'}
                </div>
                <div className="text-xl font-black text-[#ffd84d] tabular-nums">
                  {hud.coins}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  {isSnowball ? 'СПУСК' : 'ПОГОНЯ'}
                </div>
                <div className="text-xl font-black text-white tabular-nums">
                  {progressPct}%
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  СЧЁТ
                </div>
                <div className="text-xl font-black text-[#7ef7ff] tabular-nums">
                  {hud.score}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#fff3c2] bg-[#df2026] py-3 text-lg font-black tracking-wide text-white shadow-[0_4px_0_#7d0c10] hover:bg-[#f22a30] active:translate-y-0.5"
              >
                <Play className="h-5 w-5 fill-white" />
                <span>ПРОДОЛЖИТЬ</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#8bb5ff] bg-[#1a47b8] py-2.5 text-base font-extrabold text-white shadow-[0_3px_0_#0b215c] hover:bg-[#2356d6] active:translate-y-0.5"
              >
                <RotateCcw className="h-4 w-4" />
                <span>НАЧАТЬ ЗАНОВО</span>
              </button>

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full rounded-2xl border-2 border-[#4d75cc] bg-[#0c215c] py-2.5 text-sm font-bold text-[#cfe2ff] hover:bg-[#14307d]"
              >
                В ГЛАВНОЕ МЕНЮ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VICTORY / GAME OVER MODAL ==================== */}
      {hud.phase === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            hud.outcome === 'victory'
              ? 'Победа!'
              : isSnowball
                ? 'Снежный ком разбился'
                : 'Погоня окончена'
          }
          className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#061238]/72 px-4"
        >
          <div className="w-full max-w-md rounded-3xl border-[3px] border-[#ffd85c] bg-[#10296e] p-6 text-white shadow-[0_10px_0_#07143b,0_24px_54px_rgba(3,9,30,0.85)]">
            <div className="mb-3 flex flex-col items-center text-center">
              <div className="mb-2 flex items-center gap-3">
                <SantaPortraitIcon className="h-14 w-14" />
                <FoxPortraitIcon className="h-12 w-12" />
              </div>
              <h2
                className={`hud-stroke text-3xl font-black tracking-wide sm:text-4xl ${
                  hud.outcome === 'victory' ? 'text-[#ffd84d]' : 'text-[#ff6b72]'
                }`}
              >
                {hud.outcome === 'victory'
                  ? 'ЛИС ПОЙМАН!'
                  : isSnowball
                    ? 'КОМ РАЗБИЛСЯ!'
                    : 'ЛИС УДРАЛ!'}
              </h2>
              <p className="mt-1 text-sm font-bold text-[#c7dcff]">
                {hud.outcome === 'victory'
                  ? `Этап ${hud.stage} пройден — украденные подарки возвращены!`
                  : isSnowball
                    ? `Дед Мороз и Лис улетели далеко-далеко... (пройдено ${progressPct}%)`
                    : `До поимки оставалось ${Math.max(1, 100 - progressPct)}% дистанции`}
              </p>
            </div>

            <div className="mb-5 grid grid-cols-3 gap-2.5 rounded-2xl border-2 border-[#3d68c7] bg-[#0a1d54] p-3.5 text-center">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  {isSnowball ? 'В КОМЕ' : 'ШАМПАНСКОЕ'}
                </div>
                <div className="text-xl font-black text-[#ffd84d] tabular-nums">
                  {hud.coins}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  {hud.outcome === 'victory' ? 'ВРЕМЯ' : 'ПРОГРЕСС'}
                </div>
                <div className="text-xl font-black text-white tabular-nums">
                  {hud.outcome === 'victory' ? formatTime(hud.elapsed) : `${progressPct}%`}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  СЧЁТ / РЕКОРД
                </div>
                <div className="text-lg font-black text-[#7ef7ff] tabular-nums">
                  {hud.score}
                  <span className="block text-[11px] font-bold text-[#b8d4ff]">
                    ★ {hud.bestScore}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {hud.outcome === 'victory' ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onNextStage}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#fff4c4] bg-[#df2026] py-3.5 text-xl font-black tracking-wide text-white shadow-[0_5px_0_#7d0c10] hover:bg-[#f22a30] active:translate-y-0.5"
                >
                  <Play className="h-5 w-5 fill-white" />
                  <span>
                    ЭТАП {Math.min(2, hud.stage + 1)} · {nextStageCfg.shortLabel}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestart}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#fff4c4] bg-[#df2026] py-3.5 text-xl font-black tracking-wide text-white shadow-[0_5px_0_#7d0c10] hover:bg-[#f22a30] active:translate-y-0.5"
                >
                  <RotateCcw className="h-5 w-5" />
                  <span>ЕЩЁ РАЗ</span>
                </button>
              )}

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full rounded-2xl border-2 border-[#4d75cc] bg-[#0c215c] py-2.5 text-sm font-bold text-[#cfe2ff] hover:bg-[#14307d]"
              >
                В ГЛАВНОЕ МЕНЮ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CAMPAIGN FINALE CREDITS ("ПРОДОЛЖЕНИЕ СЛЕДУЕТ...") ==================== */}
      {hud.phase === 'credits' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Продолжение следует"
          data-testid="credits-screen"
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040a1d]/92 px-4"
        >
          <div className="w-full max-w-lg rounded-3xl border-[3px] border-[#ffd85c] bg-[#0d1f54] p-7 text-center text-white shadow-[0_12px_0_#050d29,0_28px_70px_rgba(2,6,20,0.92)]">
            <div className="mb-4 flex items-center justify-center gap-4">
              <SantaPortraitIcon className="h-16 w-16 drop-shadow-[0_4px_6px_rgba(4,10,30,0.8)]" />
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#ffe58f] bg-[#b56d0b] shadow-[0_4px_0_#593303]">
                <Trophy className="h-7 w-7 text-[#fff5cc]" />
              </div>
              <FoxPortraitIcon className="h-14 w-14 drop-shadow-[0_4px_6px_rgba(4,10,30,0.8)]" />
            </div>

            <div className="mb-1 text-xs font-black uppercase tracking-[0.22em] text-[#7edbff]">
              ФИНАЛ КАМПАНИИ
            </div>
            <h2 className="comic-ink-text text-3xl font-black uppercase tracking-wider text-[#ffd84d] sm:text-4xl">
              ПРОДОЛЖЕНИЕ СЛЕДУЕТ...
            </h2>
            <p className="mt-2.5 text-sm font-bold leading-relaxed text-[#d4e5ff] sm:text-base">
              Снежный ком растаял у подножия горы, но схватка Деда Мороза и Лиса только начинается!
            </p>

            <div className="my-5 grid grid-cols-3 gap-2.5 rounded-2xl border-2 border-[#3d68c7] bg-[#081642] p-3.5 text-center">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  СЧЁТ
                </div>
                <div className="text-xl font-black text-[#7ef7ff] tabular-nums">{hud.score}</div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  СОБРАНО В КОМ
                </div>
                <div className="text-xl font-black text-[#ffd84d] tabular-nums">
                  {hud.snowballAttachedCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9bbcff]">
                  РЕКОРД
                </div>
                <div className="text-xl font-black text-white tabular-nums">{hud.bestScore}</div>
              </div>
            </div>

            <button
              type="button"
              data-testid="credits-return-menu"
              onClick={onReturnTitle}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#fff4c4] bg-[#df2026] py-3.5 text-lg font-black uppercase tracking-wider text-white shadow-[0_5px_0_#7d0c10] transition-transform hover:bg-[#f22a30] active:translate-y-0.5 sm:text-xl"
            >
              <span>В ГЛАВНОЕ МЕНЮ</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Controls: Time Rewind Superpower + Extra-Large Ergonomic Mobile Touch Pad */}
      {hud.phase === 'playing' && !hud.foxPanicCutsceneActive && !hud.lastLifeFreezeActive && (
        <div
          className="flex items-end justify-between gap-3 px-3.5 pb-3.5 sm:px-5 sm:pb-4"
          style={{ paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))' }}
        >
          {/* Left column: Rewind gauge + Large Mobile Left/Right lane buttons */}
          <div className="flex flex-col items-start gap-2.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="rewind-button"
              disabled={!hud.rewindReady && !hud.isRewinding}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                if (hud.rewindReady || hud.isRewinding) onRewindStart();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onRewindEnd();
              }}
              onPointerLeave={onRewindEnd}
              onPointerCancel={onRewindEnd}
              aria-label="Удерживайте для возврата времени назад (клавиша E или Shift)"
              className={`pointer-events-auto flex touch-none select-none items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left transition-transform sm:gap-2.5 sm:px-3 sm:py-2 ${
                hud.isRewinding
                  ? 'scale-[0.98] border-[#ffd894] bg-[#5c3a14]/95 text-[#ffe6b8] shadow-[0_2px_0_#2b1a07]'
                  : hud.rewindReady
                    ? 'border-[#ffe48a] bg-[#163682]/95 text-white shadow-[0_4px_0_#07143b] hover:bg-[#1f48a8] active:translate-y-0.5'
                    : 'border-[#4a6cb8]/80 bg-[#0b1f54]/85 text-[#9eb8e8] opacity-85'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 sm:h-9 sm:w-9 ${
                  hud.isRewinding
                    ? 'border-[#ffe0a3] bg-[#8f5c1f] text-[#fff1d1]'
                    : hud.rewindReady
                      ? 'border-[#fff1ad] bg-[#d98a14] text-white'
                      : 'border-[#4969b5] bg-[#10296b] text-[#7fa2e0]'
                }`}
              >
                <Rewind className="h-5 w-5 fill-current" />
              </div>

              <div className="flex min-w-[108px] flex-col gap-1 sm:min-w-[118px]">
                <div className="flex items-center justify-between gap-2 text-[11px] font-black tracking-wide">
                  <span>{hud.isRewinding ? 'РЕВЕРС...' : 'ВРЕМЯ'}</span>
                  <span className="tabular-nums text-[#ffd85c]">{rewindPct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#8fb6ff]/60 bg-[#07143b]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-75 ${
                      hud.isRewinding
                        ? 'bg-[#e3a857]'
                        : hud.rewindReady
                          ? 'bg-[#ffc82c]'
                          : 'bg-[#4f8dff]'
                    }`}
                    style={{ width: `${rewindPct}%` }}
                  />
                </div>
              </div>
            </button>

            {/* Extra-Large Mobile Touch Lane Controls (◀ ▶ in Stage 1; ◀ on left in Stage 2) */}
            {!isSnowball ? (
              <div className="flex items-center gap-3 sm:hidden" data-testid="mobile-lane-controls">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Сместиться влево"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onLaneLeft();
                  }}
                  className="pointer-events-auto flex h-[74px] w-[82px] items-center justify-center rounded-[22px] border-[3px] border-[#c4dfff] bg-[#133894]/92 text-white shadow-[0_5px_0_#07143b] active:translate-y-0.5 active:scale-95 active:bg-[#1d4fd0]"
                >
                  <ArrowLeft className="h-10 w-10 stroke-[2.75]" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Сместиться вправо"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onLaneRight();
                  }}
                  className="pointer-events-auto flex h-[74px] w-[82px] items-center justify-center rounded-[22px] border-[3px] border-[#c4dfff] bg-[#133894]/92 text-white shadow-[0_5px_0_#07143b] active:translate-y-0.5 active:scale-95 active:bg-[#1d4fd0]"
                >
                  <ArrowRight className="h-10 w-10 stroke-[2.75]" />
                </button>
              </div>
            ) : (
              <div className="flex items-center sm:hidden" data-testid="mobile-lane-controls">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Повернуть снежный ком влево"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onLaneLeft();
                  }}
                  className="pointer-events-auto flex h-[80px] w-[96px] items-center justify-center rounded-[24px] border-[3px] border-[#c4efff] bg-[#133894]/92 text-white shadow-[0_5px_0_#07143b] active:translate-y-0.5 active:scale-95 active:bg-[#1d4fd0]"
                >
                  <ArrowLeft className="h-11 w-11 stroke-[2.75]" />
                </button>
              </div>
            )}
          </div>

          {/* Right column: Jump & Slide in Stage 1 ONLY; Right steer button in Stage 2 (ZERO jump/slide!) */}
          {!isSnowball ? (
            <div
              className="flex flex-col items-end gap-3 sm:hidden"
              data-testid="mobile-action-controls"
            >
              <button
                type="button"
                tabIndex={-1}
                aria-label="Прыжок и двойное сальто"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="pointer-events-auto flex h-[82px] w-[84px] items-center justify-center rounded-[24px] border-[3px] border-[#fff2b8] bg-[#df2026]/95 text-white shadow-[0_5px_0_#7d0c10] active:translate-y-0.5 active:scale-95 active:bg-[#f23036]"
              >
                <ArrowUp className="h-10 w-10 stroke-[2.75]" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Подкат"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSlide();
                }}
                className="pointer-events-auto flex h-[68px] w-[84px] items-center justify-center rounded-[22px] border-[3px] border-[#a8ccff] bg-[#0e2d7d]/92 text-[#e0f0ff] shadow-[0_5px_0_#07143b] active:translate-y-0.5 active:scale-95 active:bg-[#1a47b8]"
              >
                <ArrowDown className="h-9 w-9 stroke-[2.75]" />
              </button>
            </div>
          ) : (
            <div className="flex items-end sm:hidden" data-testid="mobile-snowball-right-control">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Повернуть снежный ком вправо"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onLaneRight();
                }}
                className="pointer-events-auto flex h-[80px] w-[96px] items-center justify-center rounded-[24px] border-[3px] border-[#c4efff] bg-[#133894]/92 text-white shadow-[0_5px_0_#07143b] active:translate-y-0.5 active:scale-95 active:bg-[#1d4fd0]"
              >
                <ArrowRight className="h-11 w-11 stroke-[2.75]" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
