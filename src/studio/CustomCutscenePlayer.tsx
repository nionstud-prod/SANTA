import { useEffect, useRef, useState } from 'react';
import { CutsceneStudioEngine } from './CutsceneStudioEngine';
import {
  evaluateCutsceneAtTime,
  type CutsceneDocument,
  type EvaluatedCameraState,
} from './cutsceneSchema';

interface CustomCutscenePlayerProps {
  doc: CutsceneDocument;
  onComplete: () => void;
}

export function CustomCutscenePlayer({ doc, onComplete }: CustomCutscenePlayerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);
  const [camState, setCamState] = useState<EvaluatedCameraState>(
    () => evaluateCutsceneAtTime(doc, 0).camera,
  );

  const finishOnce = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CutsceneStudioEngine(
      container,
      doc,
      {
        onPlaybackTick: (_time, _playing, cam) => {
          setCamState(cam);
        },
        onPlaybackComplete: () => {
          finishOnce();
        },
      },
      true,
    );

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.code === 'Space' || ev.code === 'Escape' || ev.code === 'Enter') {
        ev.preventDefault();
        finishOnce();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc]);

  const fxNvg = doc.environment.nvgEnabled || camState.fxOverride === 'nvg';
  const fxSepia = !fxNvg && (doc.environment.sepiaEnabled || camState.fxOverride === 'sepia');
  const fxAlarm = doc.environment.alarmEnabled || camState.fxOverride === 'alarm';

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] w-[100dvw] overflow-hidden bg-black">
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

      {fxAlarm && (
        <div
          className="pointer-events-none fixed inset-0 z-10 border-[8px] border-red-500/80"
          style={{ boxShadow: 'inset 0 0 110px rgba(239,68,68,0.5)' }}
        />
      )}

      {doc.environment.letterboxEnabled && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 h-12 bg-black" />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-14 bg-black" />
        </>
      )}

      {camState.caption && (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-30 flex justify-center px-6">
          <div className="max-w-2xl rounded-xl border border-amber-300/35 bg-[#090e1a]/92 px-5 py-2.5 text-center text-sm sm:text-base font-bold text-amber-50 shadow-2xl">
            {camState.caption}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={finishOnce}
        className="fixed right-4 top-3 z-30 rounded-lg border border-amber-400/60 bg-slate-900/90 px-3.5 py-1.5 text-xs font-black tracking-wider text-amber-200 hover:bg-slate-800 cursor-pointer"
      >
        ПРОПУСТИТЬ [SPACE]
      </button>
    </div>
  );
}
