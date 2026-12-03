import React, { useEffect, useRef, useState } from 'react';
import type { LoadProgress } from '../game/types';

export const LOADER_ART_LANDSCAPE =
  './assets/aistudio/________________________________b6a6a8b7.png';
export const LOADER_ART_PORTRAIT =
  './assets/aistudio/__________________________72670269.png';

/** Minimum real loading duration requested by the user (10 seconds). */
const MIN_LOAD_DURATION_MS = 10_000;

interface LoadingScreenProps {
  progress: LoadProgress;
  visible: boolean;
  onComplete: () => void;
}

export function useIsPortraitViewport(): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );

  useEffect(() => {
    const update = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isPortrait;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  visible,
  onComplete,
}) => {
  const isPortrait = useIsPortraitViewport();
  const [unmounted, setUnmounted] = useState(!visible);
  const [displayPct, setDisplayPct] = useState(0);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef(false);
  const progressRef = useRef(progress);
  const onCompleteRef = useRef(onComplete);

  progressRef.current = progress;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) {
      const timer = window.setTimeout(() => {
        setUnmounted(true);
      }, 420);
      return () => window.clearTimeout(timer);
    }

    setUnmounted(false);
    completedRef.current = false;
    startTimeRef.current = performance.now();
    setDisplayPct(0);

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startTimeRef.current);
      const timeFraction = Math.min(1, elapsed / MIN_LOAD_DURATION_MS);
      const engineReady = progressRef.current.ready;
      const engineFraction = engineReady
        ? 1
        : Math.max(0.04, Math.min(0.95, progressRef.current.percent / 100));

      // Real engine progress combined with smooth minimum 10s pacing
      const easedTime = timeFraction < 1 ? timeFraction * 0.985 + 0.015 * Math.sin(timeFraction * Math.PI * 0.5) : 1;
      const combined = Math.min(engineFraction, easedTime);
      const pct = Math.max(0, Math.min(100, Math.round(combined * 100)));
      setDisplayPct(pct);

      if (engineReady && elapsed >= MIN_LOAD_DURATION_MS && !completedRef.current) {
        completedRef.current = true;
        setDisplayPct(100);
        window.setTimeout(() => {
          onCompleteRef.current();
        }, 180);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [visible]);

  if (unmounted) return null;

  const artSrc = isPortrait ? LOADER_ART_PORTRAIT : LOADER_ART_LANDSCAPE;

  return (
    <div
      data-testid="loading-screen"
      aria-busy={displayPct < 100}
      aria-label="Загрузка игры БЕГИ ДЕД! БЕГИ!"
      className={`fixed inset-0 z-30 overflow-hidden bg-[#0a1e5c] transition-opacity duration-400 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      {/* Full-Bleed User-Uploaded Splash Artwork (Landscape / Portrait Responsive) */}
      <img
        src={artSrc}
        alt="БЕГИ ДЕД! БЕГИ!"
        draggable={false}
        className="h-full w-full select-none object-cover object-center"
      />

      {/* Seamless Snow-Blue Bottom Mask concealing the static baked bar & hosting the LIVE animated bar */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[21%] flex-col items-center justify-end px-5 pb-[3.2vh] sm:h-[19%] sm:pb-[3.4vh]"
        style={{
          background:
            'linear-gradient(180deg, rgba(114, 158, 236, 0) 0%, rgba(102, 148, 232, 0.94) 24%, rgba(86, 134, 224, 0.99) 54%, #5284dc 100%)',
        }}
      >
        {/* Photo-Matched Bold White "Загрузка..." Caption with Thick Deep-Navy Comic Outline */}
        <div
          className="mb-2 select-none text-center font-black tracking-wide text-white"
          style={{
            fontSize: 'clamp(1.35rem, 3.1vw, 2.35rem)',
            lineHeight: 1.08,
            WebkitTextStroke: '2.5px #071b4f',
            paintOrder: 'stroke fill',
            textShadow:
              '0 3px 0 #071b4f, 0 6px 12px rgba(4, 14, 48, 0.55)',
          }}
        >
          Загрузка...
        </div>

        {/* Photo-Matched Real Animated Loading Bar (Thick White Border + Deep Navy Track + Glossy Yellow-Gold Fill) */}
        <div
          role="progressbar"
          aria-label="Загрузка игры"
          aria-valuenow={displayPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative h-7 w-[86%] max-w-[660px] overflow-hidden rounded-full border-[4px] border-white bg-[#04235e] shadow-[0_5px_14px_rgba(3,14,48,0.65)] sm:h-8 sm:w-[54%]"
        >
          <div
            className="relative h-full rounded-full transition-[width] duration-100 ease-linear"
            style={{
              width: `${Math.max(3, displayPct)}%`,
              background:
                'linear-gradient(180deg, #fff566 0%, #ffd500 52%, #ff9900 100%)',
              boxShadow: 'inset 0 -2px 3px rgba(176, 82, 0, 0.45)',
            }}
          >
            {/* Crisp Glossy Top Highlight Matching the Photo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-[3px] h-[34%] rounded-full bg-white/45"
            />
          </div>
        </div>

        {/* Accessible screen-reader / test percent readout without cluttering the photo layout */}
        <span data-testid="loading-percent" className="sr-only">
          {displayPct}%
        </span>
      </div>
    </div>
  );
};
