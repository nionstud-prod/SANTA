import { parseCutsceneJson, type CutsceneDocument, type CutsceneUsageSlot } from './cutsceneSchema';

const STORAGE_KEY = 'santa_custom_cutscenes_v1';

interface StoredRegistry {
  bySlot: Partial<Record<CutsceneUsageSlot, CutsceneDocument>>;
  byNumber: Record<string, CutsceneDocument>;
}

function readRegistry(): StoredRegistry {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bySlot: {}, byNumber: {} };
    const parsed = JSON.parse(raw) as Partial<StoredRegistry>;
    return {
      bySlot: parsed.bySlot && typeof parsed.bySlot === 'object' ? parsed.bySlot : {},
      byNumber: parsed.byNumber && typeof parsed.byNumber === 'object' ? parsed.byNumber : {},
    };
  } catch {
    return { bySlot: {}, byNumber: {} };
  }
}

function writeRegistry(reg: StoredRegistry): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reg));
  } catch {
    // Storage quota exceeded or unavailable in restricted iframes
  }
}

export function registerCutsceneForGame(doc: CutsceneDocument): void {
  const clean = parseCutsceneJson(JSON.stringify(doc));
  const reg = readRegistry();
  reg.bySlot[clean.usageSlot] = clean;
  reg.byNumber[String(clean.sceneNumber)] = clean;
  writeRegistry(reg);
}

export function getRegisteredCutsceneForSlot(slot: CutsceneUsageSlot): CutsceneDocument | null {
  const reg = readRegistry();
  const doc = reg.bySlot[slot];
  if (!doc) return null;
  try {
    return parseCutsceneJson(JSON.stringify(doc));
  } catch {
    return null;
  }
}

export function getRegisteredCutsceneByNumber(sceneNumber: number): CutsceneDocument | null {
  const reg = readRegistry();
  const doc = reg.byNumber[String(sceneNumber)];
  if (!doc) return null;
  try {
    return parseCutsceneJson(JSON.stringify(doc));
  } catch {
    return null;
  }
}

export function listRegisteredCutscenes(): CutsceneDocument[] {
  const reg = readRegistry();
  const seen = new Map<string, CutsceneDocument>();
  for (const doc of Object.values(reg.bySlot)) {
    if (doc) seen.set(`${doc.usageSlot}_${doc.sceneNumber}`, doc);
  }
  return Array.from(seen.values()).sort((a, b) => a.sceneNumber - b.sceneNumber);
}

export function removeRegisteredCutscene(slot: CutsceneUsageSlot): void {
  const reg = readRegistry();
  delete reg.bySlot[slot];
  writeRegistry(reg);
}
