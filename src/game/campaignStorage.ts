/**
 * Persistent campaign progress storage (Stage 2 unlock + per-stage best scores).
 * Safely degrades when localStorage is unavailable (SSR / Node unit tests / private browsing).
 */

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STAGE2_UNLOCK_KEY = 'santa_fox_stage2_unlocked_v1';
const BEST_SCORE_PREFIX = 'santa_fox_best_score_stage_';
const LEGACY_BEST_KEY = 'santa_fox_chase_best_v2';

function resolveStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

export function isStage2Unlocked(storageOverride?: StorageLike | null): boolean {
  const store = resolveStorage(storageOverride);
  if (!store) return false;
  try {
    return store.getItem(STAGE2_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockStage2(storageOverride?: StorageLike | null): void {
  const store = resolveStorage(storageOverride);
  if (!store) return;
  try {
    store.setItem(STAGE2_UNLOCK_KEY, '1');
  } catch {
    // Ignore quota/sandbox errors
  }
}

export function loadStageBestScore(stage: number, storageOverride?: StorageLike | null): number {
  const store = resolveStorage(storageOverride);
  if (!store) return 0;
  try {
    const safeStage = stage === 2 ? 2 : 1;
    const raw = store.getItem(`${BEST_SCORE_PREFIX}${safeStage}`);
    const parsed = Number.parseInt(raw ?? '0', 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    if (safeStage === 1) {
      const legacy = Number.parseInt(store.getItem(LEGACY_BEST_KEY) ?? '0', 10);
      return Number.isFinite(legacy) && legacy > 0 ? legacy : 0;
    }
    return 0;
  } catch {
    return 0;
  }
}

export function saveStageBestScore(
  stage: number,
  score: number,
  storageOverride?: StorageLike | null,
): number {
  const safeStage = stage === 2 ? 2 : 1;
  const cleanScore = Math.max(0, Math.floor(score));
  const current = loadStageBestScore(safeStage, storageOverride);
  const best = Math.max(current, cleanScore);
  const store = resolveStorage(storageOverride);
  if (store) {
    try {
      store.setItem(`${BEST_SCORE_PREFIX}${safeStage}`, String(best));
      if (safeStage === 1) {
        store.setItem(LEGACY_BEST_KEY, String(best));
      }
    } catch {
      // Ignore quota/sandbox errors
    }
  }
  return best;
}
