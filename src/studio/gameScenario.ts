import type { CutsceneDocument, CutsceneUsageSlot } from './cutsceneSchema';
import type { HudSnapshot } from '../game/types';

export type ScenarioStepKind = 'cutscene' | 'gameplay' | 'mini_cutscene' | 'credits';

export type ScenarioStepId =
  | 'opening'
  | 'stage_1'
  | 'pre_turbo'
  | 'catch_snowball'
  | 'stage_2'
  | 'finale_fight'
  | 'fight_qte'
  | 'credits';

export interface ScenarioActBookmark {
  id: string;
  label: string;
  offsetSec: number;
}

export interface GameScenarioStep {
  order: number;
  id: ScenarioStepId;
  kind: ScenarioStepKind;
  title: string;
  shortTitle: string;
  subtitle: string;
  durationLabel: string;
  triggerNote: string;
  nextTransitionLabel: string | null;
  nextStepId: ScenarioStepId | null;
  stage?: 1 | 2;
  cutsceneKind?: 'opening' | 'pre_turbo' | 'catch_snowball' | 'finale_fight';
  usageSlots: CutsceneUsageSlot[];
  acts: ScenarioActBookmark[];
}

export interface ResolvedScenarioStep extends GameScenarioStep {
  customCutscene: CutsceneDocument | null;
}

export const SCENARIO_KIND_LABELS: Record<ScenarioStepKind, string> = {
  cutscene: 'КАТ-СЦЕНА',
  gameplay: 'ИГРОВОЙ ТУР',
  mini_cutscene: 'МИНИ-СЦЕНА',
  credits: 'ФИНАЛ / ТИТРЫ',
};

export const GAME_SCENARIO_STEPS: readonly GameScenarioStep[] = [
  {
    order: 1,
    id: 'opening',
    kind: 'cutscene',
    title: 'Ограбление склада подарков',
    shortTitle: 'Заставка',
    subtitle: '7-актовая вступительная сцена: склад, крыша, узел на трубе, ПНВ, побег через забор, тревога и сноррикам-старт.',
    durationLabel: '33.4 с · 7 актов',
    triggerNote: 'Старт игры из главного меню (Тур 1)',
    nextTransitionLabel: 'Бесшовный переход в погоню',
    nextStepId: 'stage_1',
    stage: 1,
    cutsceneKind: 'opening',
    usageSlots: ['opening', 'stage_1_intro'],
    acts: [
      { id: 'act0', label: '0 · Склад и охрана', offsetSec: 0.4 },
      { id: 'act1', label: '1 · Крыша и узел', offsetSec: 5.0 },
      { id: 'act2', label: '2 · Внутри склада', offsetSec: 11.2 },
      { id: 'act3', label: '3 · Режим ПНВ', offsetSec: 16.0 },
      { id: 'act4', label: '4 · Побег и забор', offsetSec: 20.6 },
      { id: 'act5', label: '5 · Тревога и Дед', offsetSec: 26.8 },
      { id: 'act6', label: '6 · Сноррикам-старт', offsetSec: 30.0 },
    ],
  },
  {
    order: 2,
    id: 'stage_1',
    kind: 'gameplay',
    title: 'Тур 1 · Зимний город: Погоня за Лисом',
    shortTitle: 'Тур 1 · Город',
    subtitle: '3 полосы, прыжки, двойное сальто, бег по стенам, подкаты, 3 сердца, бутылки шампанского и возврат во времени.',
    durationLabel: 'Игровой уровень',
    triggerNote: 'Сразу после вступительной кат-сцены',
    nextTransitionLabel: 'При первом сближении с Лисом (~82%)',
    nextStepId: 'pre_turbo',
    stage: 1,
    usageSlots: [],
    acts: [],
  },
  {
    order: 3,
    id: 'pre_turbo',
    kind: 'mini_cutscene',
    title: 'Паника Лиса и Коричневое Турбо',
    shortTitle: 'Турбо-паника',
    subtitle: 'Камера перед Лисом приближает догоняющего Деда Мороза — Лис пугается и включает ускорение ×2.',
    durationLabel: '2.45 с · 1 план',
    triggerNote: 'Внутри 1-го тура перед финальным рывком',
    nextTransitionLabel: 'После поимки Лиса в 1-м туре',
    nextStepId: 'catch_snowball',
    stage: 1,
    cutsceneKind: 'pre_turbo',
    usageSlots: ['pre_turbo'],
    acts: [],
  },
  {
    order: 4,
    id: 'catch_snowball',
    kind: 'cutscene',
    title: 'Поимка Лиса и Снежный ком',
    shortTitle: 'Снежный ком',
    subtitle: 'Дед Мороз хватает Лиса, оба кубарем срываются со снежного гребня и скатываются в гигантский снежный шар.',
    durationLabel: '10.5 с · 3 акта',
    triggerNote: 'Победа в 1-м туре (открывает Тур 2)',
    nextTransitionLabel: 'Старт спуска с горы (Тур 2)',
    nextStepId: 'stage_2',
    stage: 2,
    cutsceneKind: 'catch_snowball',
    usageSlots: ['stage_2_intro'],
    acts: [
      { id: 'catch0', label: '0 · Прыжок и захват', offsetSec: 0.4 },
      { id: 'catch1', label: '1 · Кубарем со склона', offsetSec: 4.2 },
      { id: 'catch2', label: '2 · Гигантский ком', offsetSec: 7.8 },
    ],
  },
  {
    order: 5,
    id: 'stage_2',
    kind: 'gameplay',
    title: 'Тур 2 · Спуск с горы в снежном коме',
    shortTitle: 'Тур 2 · Склон',
    subtitle: '60–75 с непрерывного спуска: 1 жизнь, собирай в ком лыжников, сноубордистов, медведей и лосей; обходи препятствия на склоне, боковых скосах и потолке.',
    durationLabel: '60–75 с · 1 жизнь',
    triggerNote: 'После кат-сцены поимки (открывается в меню после 1-го тура)',
    nextTransitionLabel: 'Финиш у подножия горы',
    nextStepId: 'finale_fight',
    stage: 2,
    usageSlots: [],
    acts: [
      { id: 's2_start', label: 'Старт (0м)', offsetSec: 0 },
      { id: 's2_wall_right', label: 'Переход на стену (522м)', offsetSec: 522 },
      { id: 's2_ceiling', label: 'Потолок (630м)', offsetSec: 630 },
    ],
  },
  {
    order: 6,
    id: 'finale_fight',
    kind: 'cutscene',
    title: 'Таяние кома, Матрица и Кунг-Фу дуэль',
    shortTitle: 'Финал · Матрица',
    subtitle: 'Снежный ком тает у подножия, герои вылезают и сходятся в Bullet-Time 360° и ретро-японской кунг-фу схватке.',
    durationLabel: '17.5 с · 3 акта',
    triggerNote: 'Победа во 2-м туре (доезд до подножия)',
    nextTransitionLabel: 'Переход в интерактивную драку (QTE)',
    nextStepId: 'fight_qte',
    stage: 2,
    cutsceneKind: 'finale_fight',
    usageSlots: ['victory'],
    acts: [
      { id: 'fin0', label: '0 · Таяние кома', offsetSec: 0.5 },
      { id: 'fin1', label: '1 · Матрица 360°', offsetSec: 5.5 },
      { id: 'fin2', label: '2 · Стойки кунг-фу', offsetSec: 10.6 },
      { id: 'fin3', label: '3 · Серия ударов', offsetSec: 13.4 },
      { id: 'fin4', label: '4 · Стоп-кадр', offsetSec: 16.4 },
    ],
  },
  {
    order: 7,
    id: 'fight_qte',
    kind: 'gameplay',
    title: 'Интерактивная драка с Лисом (QTE)',
    shortTitle: 'Бой · QTE',
    subtitle: '8 раундов со сменой ракурсов камеры: нажимай круглые клавиши на экране вовремя, чтобы отбивать удары Лиса и бить в ответ!',
    durationLabel: '8 раундов · 3 сердца',
    triggerNote: 'Сразу после финальной кат-сцены',
    nextTransitionLabel: 'Нокаут Лиса → финальные титры',
    nextStepId: 'credits',
    stage: 2,
    usageSlots: [],
    acts: [],
  },
  {
    order: 8,
    id: 'credits',
    kind: 'credits',
    title: 'Финальные титры «Продолжение следует…»',
    shortTitle: 'Титры',
    subtitle: 'Завершение кампании после победы в интерактивной драке с кнопкой возврата в главное меню.',
    durationLabel: 'Экран титров',
    triggerNote: 'После нокаута Лиса в QTE-схватке',
    nextTransitionLabel: 'Возврат в главное меню',
    nextStepId: null,
    usageSlots: [],
    acts: [],
  },
];

export function getScenarioStepById(id: ScenarioStepId): GameScenarioStep | null {
  return GAME_SCENARIO_STEPS.find((step) => step.id === id) ?? null;
}

export function getAdjacentScenarioStep(
  currentId: ScenarioStepId,
  direction: -1 | 1,
): GameScenarioStep | null {
  const idx = GAME_SCENARIO_STEPS.findIndex((step) => step.id === currentId);
  if (idx < 0) return null;
  const target = idx + direction;
  if (target < 0 || target >= GAME_SCENARIO_STEPS.length) return null;
  return GAME_SCENARIO_STEPS[target] ?? null;
}

export function resolveScenarioWithCustomSlots(
  registeredDocs: readonly CutsceneDocument[],
  steps: readonly GameScenarioStep[] = GAME_SCENARIO_STEPS,
): ResolvedScenarioStep[] {
  const bySlot = new Map<CutsceneUsageSlot, CutsceneDocument>();
  for (const doc of registeredDocs) {
    bySlot.set(doc.usageSlot, doc);
  }
  return steps.map((step) => {
    let customCutscene: CutsceneDocument | null = null;
    for (const slot of step.usageSlots) {
      const match = bySlot.get(slot);
      if (match) {
        customCutscene = match;
        break;
      }
    }
    return {
      ...step,
      customCutscene,
    };
  });
}

export function detectActiveScenarioStepId(
  hud: Pick<HudSnapshot, 'phase' | 'stage' | 'cutsceneKind' | 'foxPanicCutsceneActive'>,
): ScenarioStepId | null {
  if (hud.phase === 'credits') {
    return 'credits';
  }
  if (hud.phase === 'fight_qte') {
    return 'fight_qte';
  }
  if (hud.phase === 'cutscene') {
    if (hud.cutsceneKind === 'catch_snowball') return 'catch_snowball';
    if (hud.cutsceneKind === 'finale_fight') return 'finale_fight';
    return 'opening';
  }
  if (hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'gameover') {
    if (hud.stage === 1 && hud.foxPanicCutsceneActive) {
      return 'pre_turbo';
    }
    return hud.stage >= 2 ? 'stage_2' : 'stage_1';
  }
  return null;
}

export function getScenarioSummaryStats(steps: readonly GameScenarioStep[] = GAME_SCENARIO_STEPS): {
  totalSteps: number;
  gameplayLevels: number;
  cutscenes: number;
} {
  let gameplayLevels = 0;
  let cutscenes = 0;
  for (const step of steps) {
    if (step.kind === 'gameplay') gameplayLevels += 1;
    if (step.kind === 'cutscene' || step.kind === 'mini_cutscene') cutscenes += 1;
  }
  return {
    totalSteps: steps.length,
    gameplayLevels,
    cutscenes,
  };
}
