import React, { useEffect, useState } from 'react';
import { Check, Clapperboard, Menu, Volume2, VolumeX } from 'lucide-react';
import type { LoadProgress } from '../game/types';
import {
  CheckeredFlagIcon,
  FoxPortraitIcon,
  SantaMiniIcon,
  SnowflakeCoinIcon,
  TitleEmblemSvg,
} from './GameIcons';

interface LoadingScreenProps {
  progress: LoadProgress;
  visible: boolean;
  muted: boolean;
  onStartCutscene: () => void;
  onEnterMainMenu: () => void;
  onToggleMute: () => void;
}

const SNOWFLAKES = [
  { left: '8%', top: '14%', size: 8, opacity: 0.55 },
  { left: '22%', top: '30%', size: 5, opacity: 0.4 },
  { left: '34%', top: '12%', size: 6, opacity: 0.5 },
  { left: '68%', top: '16%', size: 9, opacity: 0.6 },
  { left: '84%', top: '24%', size: 6, opacity: 0.45 },
  { left: '91%', top: '42%', size: 8, opacity: 0.5 },
  { left: '14%', top: '72%', size: 7, opacity: 0.45 },
  { left: '78%', top: '76%', size: 7, opacity: 0.5 },
  { left: '52%', top: '8%', size: 5, opacity: 0.42 },
  { left: '42%', top: '84%', size: 6, opacity: 0.35 },
];

const LOAD_STEPS = [
  { label: '3D-сцена и освещение', threshold: 28 },
  { label: 'Текстуры и зимние шейдеры', threshold: 62 },
  { label: 'Персонажи и трасса погони', threshold: 95 },
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  visible,
  muted,
  onStartCutscene,
  onEnterMainMenu,
  onToggleMute,
}) => {
  const [unmounted, setUnmounted] = useState(!visible);

  useEffect(() => {
    if (visible) {
      setUnmounted(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setUnmounted(true);
    }, 340);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (unmounted) return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress.percent)));
  const santaLeftPct = 6 + (pct / 100) * 76;

  return (
    <div
      data-testid="loading-screen"
      aria-busy={!progress.ready}
      aria-label="Меню загрузки игры"
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center px-6 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 85% 65% at 50% 24%, #1e52c8 0%, #0e2975 48%, #07143e 100%)',
      }}
    >
      {/* Arctic Aurora Ribbon Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[44vh] opacity-55"
        style={{
          background:
            'radial-gradient(ellipse 68% 48% at 52% 28%, rgba(44, 240, 198, 0.3) 0%, rgba(28, 174, 255, 0.14) 46%, rgba(14, 41, 117, 0) 78%)',
        }}
      />

      {/* Crisp Decorative Snowflakes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SNOWFLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-white"
            style={{
              left: flake.left,
              top: flake.top,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              boxShadow: '0 0 8px rgba(170, 232, 255, 0.65)',
            }}
          />
        ))}
      </div>

      {/* Top-Right Audio Toggle */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Включить звук' : 'Выключить звук'}
        className="absolute right-5 top-5 z-20 flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#cfe4ff] bg-[#133894] text-white shadow-[0_3px_0_#07143b] transition-transform hover:bg-[#1b49bd] active:translate-y-0.5"
      >
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>

      {/* Main Centered Winter Loading Menu Lockup */}
      <div className="relative z-10 flex w-full max-w-[460px] flex-col items-center">
        <TitleEmblemSvg className="w-[290px] sm:w-[380px] drop-shadow-[0_12px_22px_rgba(4,10,34,0.65)]" />

        {/* Loading Menu Panel */}
        <div className="mt-6 w-full rounded-3xl border-[3px] border-[#8cb8ff] bg-[#0c215c]/95 p-5 shadow-[0_10px_0_#051033,0_20px_42px_rgba(3,9,30,0.75)] sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-widest text-[#9cc4ff]">
              МЕНЮ ЗАГРУЗКИ
            </span>
            <span
              data-testid="loading-percent"
              className="text-base font-black tabular-nums text-[#ffd84d]"
            >
              {pct}%
            </span>
          </div>

          {/* Santa-Chasing-Fox Winter Progress Bar */}
          <div className="relative flex items-center">
            <div className="relative h-7 w-full overflow-hidden rounded-full border-[3px] border-[#eef6ff] bg-[#071540] shadow-[0_5px_0_rgba(5,13,38,0.65)]">
              <div
                className="h-full rounded-full transition-[width] duration-200 ease-out"
                style={{
                  width: `${Math.max(8, pct)}%`,
                  background:
                    'linear-gradient(180deg, #fff17a 0%, #ffc719 52%, #e88907 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 top-0.5 h-1.5 rounded-full bg-white/30"
              />
            </div>

            {/* Sliding Santa Head Marker */}
            <div
              className="pointer-events-none absolute -top-2.5 -translate-x-1/2 transition-[left] duration-200 ease-out"
              style={{ left: `${santaLeftPct}%` }}
            >
              <SantaMiniIcon className="h-11 w-11 drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]" />
            </div>

            {/* Target Fox + Finish Flag */}
            <div className="pointer-events-none absolute -right-2 -top-2.5 flex items-center">
              <FoxPortraitIcon className="h-10 w-10 drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]" />
              <CheckeredFlagIcon className="-ml-1.5 h-8 w-8 drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]" />
            </div>
          </div>

          {/* Current Load Status */}
          <div className="mt-3.5 text-sm font-extrabold text-[#e5f1ff]">
            {progress.label}
          </div>

          {/* Phased Asset Checklist */}
          <div className="mt-4 flex flex-col gap-2 border-t border-[#2950a8] pt-3.5">
            {LOAD_STEPS.map((step) => {
              const done = pct >= step.threshold || progress.ready;
              return (
                <div
                  key={step.label}
                  className="flex items-center justify-between text-xs font-bold sm:text-sm"
                >
                  <span className={done ? 'text-[#e8f4ff]' : 'text-[#7ea4e8]'}>
                    {step.label}
                  </span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                      done
                        ? 'border-[#ffe27a] bg-[#e69a0b] text-[#07143b]'
                        : 'border-[#335bb5] bg-[#081745] text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                </div>
              );
            })}
          </div>

          {/* Interactive Actions once Ready */}
          {progress.ready && (
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="loading-start-btn"
                onClick={onStartCutscene}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl border-[3px] border-[#fff5cf] bg-[#df2026] py-3.5 text-xl font-black tracking-wide text-white shadow-[0_5px_0_#7f0c11] transition-transform hover:-translate-y-0.5 hover:bg-[#f0282e] active:translate-y-0.5"
              >
                <Clapperboard className="h-6 w-6" />
                <span>НАЧАТЬ ПОГОНЮ</span>
              </button>

              <button
                type="button"
                data-testid="loading-menu-btn"
                onClick={onEnterMainMenu}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#7ba8ff] bg-[#163f9e] py-2.5 text-sm font-extrabold tracking-wide text-[#eef6ff] shadow-[0_3px_0_#07143b] transition-transform hover:bg-[#1e4ec2] active:translate-y-0.5"
              >
                <Menu className="h-4 w-4" />
                <span>В ГЛАВНОЕ МЕНЮ</span>
              </button>
            </div>
          )}
        </div>

        {/* Crisp Gameplay Hint */}
        <div className="mt-6 flex items-center justify-center gap-2 text-center text-xs font-bold text-[#b8d4ff] sm:text-sm">
          <SnowflakeCoinIcon className="h-5 w-5 shrink-0" />
          <span>Прыгай на стены домов и билборды, чтобы обходить препятствия на скорости</span>
        </div>
      </div>
    </div>
  );
};
