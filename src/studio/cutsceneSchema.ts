export type CutsceneUsageSlot =
  | 'opening'
  | 'pre_turbo'
  | 'stage_1_intro'
  | 'stage_2_intro'
  | 'stage_3_intro'
  | 'stage_4_intro'
  | 'victory'
  | 'defeat'
  | 'custom';

export type StudioAssetCategory = 'characters' | 'vehicles' | 'buildings' | 'props';

export type StudioAssetType =
  // Characters
  | 'santa'
  | 'fox'
  | 'skier'
  | 'snowboarder'
  | 'snowman'
  // Vehicles
  | 'train'
  | 'moving_train'
  | 'red_suv'
  | 'yellow_jeep'
  | 'blue_car'
  | 'gift_van'
  // Buildings & Locations
  | 'village_warehouse'
  | 'winter_cabin'
  | 'brick_building'
  | 'stone_tunnel'
  | 'winter_billboard'
  | 'snowdrift_wall'
  | 'waterfall_cliff'
  // Props & Pickups
  | 'pine_tree'
  | 'festive_tree'
  | 'lamppost'
  | 'candy_cane'
  | 'gift_pile'
  | 'crate_gifts'
  | 'wooden_ramp'
  | 'barrier'
  | 'high_gate'
  | 'log_pile'
  | 'roadside_fence'
  | 'cracked_ice'
  | 'champagne'
  | 'frost_crystal'
  | 'heart_pickup';

export type CharacterPoseId =
  | 'neutral'
  | 'idle_guard'
  | 'sneak'
  | 'carry_sack'
  | 'angry_fist'
  | 'wave'
  | 'jump_pose'
  | 'crouch'
  | 'surrender'
  | 'defeat_slump'
  | 'victory_cheer';

export type CharacterAnimId =
  | 'none'
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'sneak_walk'
  | 'jump'
  | 'somersault'
  | 'climb'
  | 'celebrate';

export type CharacterActionId =
  | 'none'
  | 'look_back'
  | 'alarm_react'
  | 'grab_sack'
  | 'brown_turbo'
  | 'point_forward'
  | 'shiver';

export type EasingKind = 'smooth' | 'linear' | 'cut';

export type TimeOfDayPreset = 'dawn' | 'day' | 'twilight' | 'sunset' | 'midnight' | 'aurora';

export type GroundPreset = 'snow_plain' | 'winter_road' | 'village_yard' | 'alpine_forest';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface EntityKeyframe {
  id: string;
  time: number;
  position: Vec3Tuple;
  rotationY: number;
  scale: number;
  pose: CharacterPoseId;
  animation: CharacterAnimId;
  action: CharacterActionId;
  visible: boolean;
  angryFace?: boolean;
  hasGiftSack?: boolean;
  easing: EasingKind;
}

export interface StudioEntity {
  id: string;
  name: string;
  assetType: StudioAssetType;
  position: Vec3Tuple;
  rotationY: number;
  scale: number;
  pose: CharacterPoseId;
  animation: CharacterAnimId;
  action: CharacterActionId;
  visible: boolean;
  angryFace: boolean;
  hasGiftSack: boolean;
  keyframes: EntityKeyframe[];
}

export interface CameraKeyframe {
  id: string;
  time: number;
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
  rollDeg: number;
  shake: number;
  attachToEntityId: string | null;
  attachOffset: Vec3Tuple;
  lookAtEntityId: string | null;
  lookAtOffsetY: number;
  easing: EasingKind;
  caption: string;
  fxOverride: 'none' | 'nvg' | 'sepia' | 'alarm';
}

export interface StudioEnvironment {
  timeOfDay: TimeOfDayPreset;
  groundPreset: GroundPreset;
  snowIntensity: number; // 0..1
  fogDensity: number; // 0..1
  bloomStrength: number; // 0..1
  nvgEnabled: boolean;
  sepiaEnabled: boolean;
  alarmEnabled: boolean;
  filmGrainEnabled: boolean;
  letterboxEnabled: boolean;
}

export interface CutsceneDocument {
  version: 1;
  id: string;
  sceneNumber: number;
  title: string;
  usageSlot: CutsceneUsageSlot;
  duration: number;
  updatedAt: string;
  driveFileId?: string;
  environment: StudioEnvironment;
  entities: StudioEntity[];
  cameraKeyframes: CameraKeyframe[];
}

export interface EvaluatedEntityState {
  id: string;
  assetType: StudioAssetType;
  position: Vec3Tuple;
  rotationY: number;
  scale: number;
  pose: CharacterPoseId;
  animation: CharacterAnimId;
  action: CharacterActionId;
  visible: boolean;
  angryFace: boolean;
  hasGiftSack: boolean;
}

export interface EvaluatedCameraState {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
  rollDeg: number;
  shake: number;
  caption: string;
  fxOverride: 'none' | 'nvg' | 'sepia' | 'alarm';
  attachedEntityId: string | null;
}

export interface EvaluatedCutsceneFrame {
  time: number;
  entities: Map<string, EvaluatedEntityState>;
  camera: EvaluatedCameraState;
}

export interface StudioAssetDefinition {
  type: StudioAssetType;
  label: string;
  category: StudioAssetCategory;
  isCharacter: boolean;
  defaultScale: number;
}

export const STUDIO_ASSET_CATALOG: StudioAssetDefinition[] = [
  // Characters
  { type: 'santa', label: 'Дед Мороз', category: 'characters', isCharacter: true, defaultScale: 1 },
  { type: 'fox', label: 'Хитрый Лис', category: 'characters', isCharacter: true, defaultScale: 1 },
  { type: 'skier', label: 'Лыжник', category: 'characters', isCharacter: true, defaultScale: 1 },
  { type: 'snowboarder', label: 'Сноубордист', category: 'characters', isCharacter: true, defaultScale: 1 },
  { type: 'snowman', label: 'Снеговик', category: 'characters', isCharacter: true, defaultScale: 1 },
  // Vehicles
  { type: 'train', label: 'Зимний поезд', category: 'vehicles', isCharacter: false, defaultScale: 1 },
  { type: 'moving_train', label: 'Экспресс-поезд', category: 'vehicles', isCharacter: false, defaultScale: 1 },
  { type: 'red_suv', label: 'Красный джип', category: 'vehicles', isCharacter: false, defaultScale: 1 },
  { type: 'yellow_jeep', label: 'Жёлтый внедорожник', category: 'vehicles', isCharacter: false, defaultScale: 1 },
  { type: 'blue_car', label: 'Синий седан', category: 'vehicles', isCharacter: false, defaultScale: 1 },
  { type: 'gift_van', label: 'Фургон подарков', category: 'vehicles', isCharacter: false, defaultScale: 1 },
  // Buildings & Locations
  { type: 'village_warehouse', label: 'Склад Деда Мороза', category: 'buildings', isCharacter: false, defaultScale: 1 },
  { type: 'winter_cabin', label: 'Зимний домик', category: 'buildings', isCharacter: false, defaultScale: 1 },
  { type: 'brick_building', label: 'Кирпичный дом', category: 'buildings', isCharacter: false, defaultScale: 1 },
  { type: 'stone_tunnel', label: 'Каменный туннель', category: 'buildings', isCharacter: false, defaultScale: 1 },
  { type: 'winter_billboard', label: 'Зимний билборд', category: 'buildings', isCharacter: false, defaultScale: 1 },
  { type: 'snowdrift_wall', label: 'Сугроб-стена', category: 'buildings', isCharacter: false, defaultScale: 1 },
  { type: 'waterfall_cliff', label: 'Замёрзший водопад', category: 'buildings', isCharacter: false, defaultScale: 1 },
  // Props & Pickups
  { type: 'pine_tree', label: 'Ель в снегу', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'festive_tree', label: 'Нарядная ёлка', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'lamppost', label: 'Уличный фонарь', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'candy_cane', label: 'Леденец-столб', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'gift_pile', label: 'Гора подарков', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'crate_gifts', label: 'Ящик с подарками', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'wooden_ramp', label: 'Деревянный трамплин', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'barrier', label: 'Дорожный барьер', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'high_gate', label: 'Высокие ворота', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'log_pile', label: 'Штабель брёвен', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'roadside_fence', label: 'Заборчик', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'cracked_ice', label: 'Треснувший лёд', category: 'props', isCharacter: false, defaultScale: 1 },
  { type: 'champagne', label: 'Бутылка шампанского', category: 'props', isCharacter: false, defaultScale: 1.4 },
  { type: 'frost_crystal', label: 'Кристалл мороза', category: 'props', isCharacter: false, defaultScale: 1.4 },
  { type: 'heart_pickup', label: 'Сердце жизни', category: 'props', isCharacter: false, defaultScale: 1.4 },
];

export const ASSET_CATEGORY_LABELS: Record<StudioAssetCategory, string> = {
  characters: 'Персонажи',
  vehicles: 'Транспорт',
  buildings: 'Здания',
  props: 'Предметы',
};

export const POSE_OPTIONS: { id: CharacterPoseId; label: string }[] = [
  { id: 'neutral', label: 'Обычная стойка' },
  { id: 'idle_guard', label: 'Охрана / дремота' },
  { id: 'sneak', label: 'Крадётся (шпион)' },
  { id: 'carry_sack', label: 'Держит мешок' },
  { id: 'angry_fist', label: 'Грозный кулак' },
  { id: 'wave', label: 'Машет рукой' },
  { id: 'jump_pose', label: 'В прыжке' },
  { id: 'crouch', label: 'Присел / прячется' },
  { id: 'surrender', label: 'Руки вверх' },
  { id: 'defeat_slump', label: 'Досада' },
  { id: 'victory_cheer', label: 'Победа!' },
];

export const ANIM_OPTIONS: { id: CharacterAnimId; label: string }[] = [
  { id: 'none', label: 'Статичная поза' },
  { id: 'idle', label: 'Дыхание (Idle)' },
  { id: 'walk', label: 'Спокойный шаг' },
  { id: 'run', label: 'Бег' },
  { id: 'sprint', label: 'Спринт погони' },
  { id: 'sneak_walk', label: 'Крадущийся шаг' },
  { id: 'jump', label: 'Прыжки' },
  { id: 'somersault', label: 'Сальто вперёд' },
  { id: 'climb', label: 'Карабкается' },
  { id: 'celebrate', label: 'Ликование' },
];

export const ACTION_OPTIONS: { id: CharacterActionId; label: string }[] = [
  { id: 'none', label: 'Нет действия' },
  { id: 'look_back', label: 'Оглядывается назад' },
  { id: 'alarm_react', label: 'Реакция на тревогу' },
  { id: 'grab_sack', label: 'Хватает мешок' },
  { id: 'brown_turbo', label: 'Турбо-рывок Лиса' },
  { id: 'point_forward', label: 'Указывает вперёд' },
  { id: 'shiver', label: 'Дрожь / испуг' },
];

export const USAGE_SLOT_OPTIONS: { id: CutsceneUsageSlot; label: string }[] = [
  { id: 'opening', label: 'Вступительная (начало игры)' },
  { id: 'pre_turbo', label: 'Перед турбо-рывком Лиса' },
  { id: 'stage_1_intro', label: 'Тур 1: Интро (Зимний город)' },
  { id: 'stage_2_intro', label: 'Тур 2: Интро (Альпийский лес)' },
  { id: 'stage_3_intro', label: 'Тур 3: Интро (Ночной город)' },
  { id: 'stage_4_intro', label: 'Тур 4: Интро (Ночной лес)' },
  { id: 'victory', label: 'Победа (Лис пойман)' },
  { id: 'defeat', label: 'Поражение (Лис сбежал)' },
  { id: 'custom', label: 'Отдельная / черновик' },
];

export const TIME_OF_DAY_OPTIONS: { id: TimeOfDayPreset; label: string; swatch: string }[] = [
  { id: 'dawn', label: 'Рассвет', swatch: '#f59e6c' },
  { id: 'day', label: 'Морозный день', swatch: '#60a5fa' },
  { id: 'sunset', label: 'Закат', swatch: '#e85d4c' },
  { id: 'twilight', label: 'Сумерки', swatch: '#4f46e5' },
  { id: 'midnight', label: 'Полночь', swatch: '#0f172a' },
  { id: 'aurora', label: 'Северное сияние', swatch: '#10b981' },
];

export const GROUND_PRESET_OPTIONS: { id: GroundPreset; label: string }[] = [
  { id: 'winter_road', label: 'Зимняя трасса' },
  { id: 'village_yard', label: 'Двор деревни' },
  { id: 'alpine_forest', label: 'Лесная поляна' },
  { id: 'snow_plain', label: 'Снежная пустошь' },
];

export function isCharacterAsset(type: StudioAssetType): boolean {
  const def = STUDIO_ASSET_CATALOG.find((a) => a.type === type);
  return def ? def.isCharacter : false;
}

export function getAssetLabel(type: StudioAssetType): string {
  return STUDIO_ASSET_CATALOG.find((a) => a.type === type)?.label ?? type;
}

export function createStudioId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultCutsceneDocument(): CutsceneDocument {
  return {
    version: 1,
    id: createStudioId('scene'),
    sceneNumber: 1,
    title: 'Ночная вылазка у терема',
    usageSlot: 'opening',
    duration: 12,
    updatedAt: new Date().toISOString(),
    environment: {
      timeOfDay: 'midnight',
      groundPreset: 'village_yard',
      snowIntensity: 0.65,
      fogDensity: 0.35,
      bloomStrength: 0.3,
      nvgEnabled: false,
      sepiaEnabled: false,
      alarmEnabled: false,
      filmGrainEnabled: true,
      letterboxEnabled: true,
    },
    entities: [
      {
        id: 'ent_fox',
        name: 'Хитрый Лис',
        assetType: 'fox',
        position: { x: -4.2, y: 0, z: 3.4 },
        rotationY: 0.52,
        scale: 1,
        pose: 'sneak',
        animation: 'sneak_walk',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: true,
        keyframes: [
          {
            id: 'kf_fox_0',
            time: 0,
            position: { x: -5.2, y: 0, z: 4.5 },
            rotationY: 0.65,
            scale: 1,
            pose: 'sneak',
            animation: 'sneak_walk',
            action: 'none',
            visible: true,
            hasGiftSack: false,
            easing: 'smooth',
          },
          {
            id: 'kf_fox_1',
            time: 4.5,
            position: { x: -0.8, y: 0, z: 1.2 },
            rotationY: 0.3,
            scale: 1,
            pose: 'carry_sack',
            animation: 'idle',
            action: 'grab_sack',
            visible: true,
            hasGiftSack: true,
            easing: 'smooth',
          },
          {
            id: 'kf_fox_2',
            time: 7.5,
            position: { x: 1.8, y: 0, z: -2.5 },
            rotationY: Math.PI * 0.9,
            scale: 1,
            pose: 'carry_sack',
            animation: 'sprint',
            action: 'look_back',
            visible: true,
            hasGiftSack: true,
            easing: 'smooth',
          },
          {
            id: 'kf_fox_3',
            time: 12,
            position: { x: 2.2, y: 0, z: -13.5 },
            rotationY: Math.PI,
            scale: 1,
            pose: 'carry_sack',
            animation: 'sprint',
            action: 'brown_turbo',
            visible: true,
            hasGiftSack: true,
            easing: 'smooth',
          },
        ],
      },
      {
        id: 'ent_santa',
        name: 'Дед Мороз',
        assetType: 'santa',
        position: { x: 4.2, y: 0, z: 3.2 },
        rotationY: -0.9,
        scale: 1,
        pose: 'idle_guard',
        animation: 'idle',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [
          {
            id: 'kf_santa_0',
            time: 0,
            position: { x: 4.5, y: 0, z: 3.4 },
            rotationY: -1.1,
            scale: 1,
            pose: 'idle_guard',
            animation: 'idle',
            action: 'none',
            visible: true,
            angryFace: false,
            easing: 'smooth',
          },
          {
            id: 'kf_santa_1',
            time: 5.8,
            position: { x: 4.2, y: 0, z: 3.0 },
            rotationY: -0.9,
            scale: 1,
            pose: 'angry_fist',
            animation: 'idle',
            action: 'alarm_react',
            visible: true,
            angryFace: true,
            easing: 'smooth',
          },
          {
            id: 'kf_santa_2',
            time: 12,
            position: { x: 2.0, y: 0, z: -7.5 },
            rotationY: Math.PI,
            scale: 1,
            pose: 'angry_fist',
            animation: 'sprint',
            action: 'point_forward',
            visible: true,
            angryFace: true,
            easing: 'smooth',
          },
        ],
      },
      {
        id: 'ent_cabin',
        name: 'Зимний домик',
        assetType: 'winter_cabin',
        position: { x: -9.5, y: 0, z: -5.5 },
        rotationY: 0.45,
        scale: 1.05,
        pose: 'neutral',
        animation: 'none',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [],
      },
      {
        id: 'ent_gifts',
        name: 'Гора подарков',
        assetType: 'gift_pile',
        position: { x: -0.6, y: 0, z: 0.2 },
        rotationY: 0.2,
        scale: 1.15,
        pose: 'neutral',
        animation: 'none',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [],
      },
      {
        id: 'ent_tree_1',
        name: 'Нарядная ёлка',
        assetType: 'festive_tree',
        position: { x: 7.2, y: 0, z: -3.6 },
        rotationY: 0,
        scale: 1.25,
        pose: 'neutral',
        animation: 'none',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [],
      },
      {
        id: 'ent_lamp_1',
        name: 'Уличный фонарь',
        assetType: 'lamppost',
        position: { x: 4.8, y: 0, z: -0.8 },
        rotationY: -0.8,
        scale: 1,
        pose: 'neutral',
        animation: 'none',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [],
      },
      {
        id: 'ent_champagne',
        name: 'Бутылка шампанского',
        assetType: 'champagne',
        position: { x: 1.4, y: 0.9, z: 1.4 },
        rotationY: 0,
        scale: 1.45,
        pose: 'neutral',
        animation: 'none',
        action: 'none',
        visible: true,
        angryFace: false,
        hasGiftSack: false,
        keyframes: [],
      },
    ],
    cameraKeyframes: [
      {
        id: 'cam_0',
        time: 0,
        position: { x: -1.5, y: 4.2, z: 12.2 },
        target: { x: -2.2, y: 1.6, z: 2.2 },
        fov: 48,
        rollDeg: 0,
        shake: 0,
        attachToEntityId: null,
        attachOffset: { x: 0, y: 2.2, z: 5.5 },
        lookAtEntityId: 'ent_fox',
        lookAtOffsetY: 1.4,
        easing: 'smooth',
        caption: 'Полночь в деревне Деда Мороза. Хитрый Лис крадётся к подаркам...',
        fxOverride: 'none',
      },
      {
        id: 'cam_1',
        time: 4.2,
        position: { x: -3.2, y: 2.1, z: 4.8 },
        target: { x: -0.6, y: 1.2, z: 0.4 },
        fov: 38,
        rollDeg: -4,
        shake: 0.08,
        attachToEntityId: null,
        attachOffset: { x: 0, y: 2.0, z: 4.5 },
        lookAtEntityId: 'ent_fox',
        lookAtOffsetY: 1.3,
        easing: 'smooth',
        caption: 'Цель обнаружена — мешок с подарками и шампанским!',
        fxOverride: 'nvg',
      },
      {
        id: 'cam_2',
        time: 6.2,
        position: { x: 1.6, y: 2.3, z: 5.4 },
        target: { x: 4.2, y: 1.9, z: 3.0 },
        fov: 34,
        rollDeg: 5,
        shake: 0.25,
        attachToEntityId: null,
        attachOffset: { x: 0, y: 2.0, z: 4.5 },
        lookAtEntityId: 'ent_santa',
        lookAtOffsetY: 1.85,
        easing: 'cut',
        caption: 'ТРЕВОГА! Дед Мороз замечает похитителя!',
        fxOverride: 'alarm',
      },
      {
        id: 'cam_3',
        time: 12,
        position: { x: 0.4, y: 3.6, z: -2.5 },
        target: { x: 2.0, y: 1.5, z: -9.0 },
        fov: 54,
        rollDeg: 0,
        shake: 0.14,
        attachToEntityId: 'ent_santa',
        attachOffset: { x: -0.8, y: 3.1, z: 5.8 },
        lookAtEntityId: 'ent_fox',
        lookAtOffsetY: 1.4,
        easing: 'smooth',
        caption: 'Погоня начинается!',
        fxOverride: 'none',
      },
    ],
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function applyEasing(t: number, easing: EasingKind): number {
  const u = clamp01(t);
  if (easing === 'cut') return u >= 1 ? 1 : 0;
  if (easing === 'linear') return u;
  return u * u * (3 - 2 * u);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function evaluateSingleEntity(entity: StudioEntity, time: number): EvaluatedEntityState {
  const kfs = [...entity.keyframes].sort((a, b) => a.time - b.time);
  if (kfs.length === 0) {
    return {
      id: entity.id,
      assetType: entity.assetType,
      position: { ...entity.position },
      rotationY: entity.rotationY,
      scale: entity.scale,
      pose: entity.pose,
      animation: entity.animation,
      action: entity.action,
      visible: entity.visible,
      angryFace: entity.angryFace,
      hasGiftSack: entity.hasGiftSack,
    };
  }
  if (time <= kfs[0].time) {
    const first = kfs[0];
    return {
      id: entity.id,
      assetType: entity.assetType,
      position: { ...first.position },
      rotationY: first.rotationY,
      scale: first.scale,
      pose: first.pose,
      animation: first.animation,
      action: first.action,
      visible: first.visible,
      angryFace: first.angryFace ?? entity.angryFace,
      hasGiftSack: first.hasGiftSack ?? entity.hasGiftSack,
    };
  }
  const last = kfs[kfs.length - 1];
  if (time >= last.time) {
    return {
      id: entity.id,
      assetType: entity.assetType,
      position: { ...last.position },
      rotationY: last.rotationY,
      scale: last.scale,
      pose: last.pose,
      animation: last.animation,
      action: last.action,
      visible: last.visible,
      angryFace: last.angryFace ?? entity.angryFace,
      hasGiftSack: last.hasGiftSack ?? entity.hasGiftSack,
    };
  }

  let prev = kfs[0];
  let next = kfs[1];
  for (let i = 0; i < kfs.length - 1; i++) {
    if (time >= kfs[i].time && time <= kfs[i + 1].time) {
      prev = kfs[i];
      next = kfs[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, next.time - prev.time);
  const alpha = applyEasing((time - prev.time) / span, next.easing);

  return {
    id: entity.id,
    assetType: entity.assetType,
    position: lerpVec3(prev.position, next.position, alpha),
    rotationY: lerpAngle(prev.rotationY, next.rotationY, alpha),
    scale: lerp(prev.scale, next.scale, alpha),
    pose: alpha >= 0.999 ? next.pose : prev.pose,
    animation: alpha >= 0.999 ? next.animation : prev.animation,
    action: alpha >= 0.999 ? next.action : prev.action,
    visible: alpha >= 0.999 ? next.visible : prev.visible,
    angryFace: (alpha >= 0.999 ? next.angryFace : prev.angryFace) ?? entity.angryFace,
    hasGiftSack: (alpha >= 0.999 ? next.hasGiftSack : prev.hasGiftSack) ?? entity.hasGiftSack,
  };
}

function resolveCameraKeyframeWorld(
  kf: CameraKeyframe,
  entitiesMap: Map<string, EvaluatedEntityState>,
): { position: Vec3Tuple; target: Vec3Tuple } {
  let pos: Vec3Tuple = { ...kf.position };
  if (kf.attachToEntityId) {
    const ent = entitiesMap.get(kf.attachToEntityId);
    if (ent) {
      pos = {
        x: ent.position.x + kf.attachOffset.x,
        y: ent.position.y + kf.attachOffset.y,
        z: ent.position.z + kf.attachOffset.z,
      };
    }
  }

  let target: Vec3Tuple = { ...kf.target };
  if (kf.lookAtEntityId) {
    const lookEnt = entitiesMap.get(kf.lookAtEntityId);
    if (lookEnt) {
      target = {
        x: lookEnt.position.x,
        y: lookEnt.position.y + kf.lookAtOffsetY,
        z: lookEnt.position.z,
      };
    }
  }
  return { position: pos, target };
}

export function evaluateCutsceneAtTime(
  doc: CutsceneDocument,
  rawTime: number,
): EvaluatedCutsceneFrame {
  const time = Math.max(0, Math.min(Math.max(0.5, doc.duration), rawTime));
  const entities = new Map<string, EvaluatedEntityState>();
  for (const entity of doc.entities) {
    entities.set(entity.id, evaluateSingleEntity(entity, time));
  }

  const camKfs = [...doc.cameraKeyframes].sort((a, b) => a.time - b.time);
  if (camKfs.length === 0) {
    return {
      time,
      entities,
      camera: {
        position: { x: 0, y: 5, z: 12 },
        target: { x: 0, y: 1.5, z: 0 },
        fov: 50,
        rollDeg: 0,
        shake: 0,
        caption: '',
        fxOverride: 'none',
        attachedEntityId: null,
      },
    };
  }

  if (time <= camKfs[0].time) {
    const k = camKfs[0];
    const resolved = resolveCameraKeyframeWorld(k, entities);
    return {
      time,
      entities,
      camera: {
        position: resolved.position,
        target: resolved.target,
        fov: k.fov,
        rollDeg: k.rollDeg,
        shake: k.shake,
        caption: k.caption,
        fxOverride: k.fxOverride,
        attachedEntityId: k.attachToEntityId,
      },
    };
  }

  const last = camKfs[camKfs.length - 1];
  if (time >= last.time) {
    const resolved = resolveCameraKeyframeWorld(last, entities);
    return {
      time,
      entities,
      camera: {
        position: resolved.position,
        target: resolved.target,
        fov: last.fov,
        rollDeg: last.rollDeg,
        shake: last.shake,
        caption: last.caption,
        fxOverride: last.fxOverride,
        attachedEntityId: last.attachToEntityId,
      },
    };
  }

  let prev = camKfs[0];
  let next = camKfs[1];
  for (let i = 0; i < camKfs.length - 1; i++) {
    if (time >= camKfs[i].time && time <= camKfs[i + 1].time) {
      prev = camKfs[i];
      next = camKfs[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.time - prev.time);
  const alpha = applyEasing((time - prev.time) / span, next.easing);
  const prevWorld = resolveCameraKeyframeWorld(prev, entities);
  const nextWorld = resolveCameraKeyframeWorld(next, entities);

  return {
    time,
    entities,
    camera: {
      position: lerpVec3(prevWorld.position, nextWorld.position, alpha),
      target: lerpVec3(prevWorld.target, nextWorld.target, alpha),
      fov: lerp(prev.fov, next.fov, alpha),
      rollDeg: lerp(prev.rollDeg, next.rollDeg, alpha),
      shake: lerp(prev.shake, next.shake, alpha),
      caption: alpha >= 0.999 ? next.caption : prev.caption,
      fxOverride: alpha >= 0.999 ? next.fxOverride : prev.fxOverride,
      attachedEntityId: alpha >= 0.5 ? next.attachToEntityId : prev.attachToEntityId,
    },
  };
}

export function buildDriveFileName(doc: CutsceneDocument): string {
  const num = String(Math.max(1, Math.floor(doc.sceneNumber || 1))).padStart(2, '0');
  const cleanTitle = (doc.title || 'cutscene')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'scene';
  return `Cutscene_${num}_${cleanTitle}_${doc.usageSlot}.santa-scene.json`;
}

export function serializeCutscene(doc: CutsceneDocument): string {
  const payload: CutsceneDocument = {
    ...doc,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

const VALID_SLOTS = new Set<CutsceneUsageSlot>(USAGE_SLOT_OPTIONS.map((o) => o.id));
const VALID_ASSETS = new Set<StudioAssetType>(STUDIO_ASSET_CATALOG.map((o) => o.type));
const VALID_TOD = new Set<TimeOfDayPreset>(TIME_OF_DAY_OPTIONS.map((o) => o.id));
const VALID_GROUND = new Set<GroundPreset>(GROUND_PRESET_OPTIONS.map((o) => o.id));

function safeNum(v: unknown, fallback: number, min = -1e4, max = 1e4): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function safeVec3(v: unknown, fallback: Vec3Tuple): Vec3Tuple {
  if (!v || typeof v !== 'object') return { ...fallback };
  const obj = v as Record<string, unknown>;
  return {
    x: safeNum(obj.x, fallback.x),
    y: safeNum(obj.y, fallback.y),
    z: safeNum(obj.z, fallback.z),
  };
}

export function parseCutsceneJson(raw: string): CutsceneDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Файл не является корректным JSON.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Неверный формат файла кат-сцены.');
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.entities) || !Array.isArray(obj.cameraKeyframes)) {
    throw new Error('В файле отсутствуют данные объектов или камеры.');
  }

  const defaults = createDefaultCutsceneDocument();
  const envRaw = (obj.environment && typeof obj.environment === 'object'
    ? obj.environment
    : {}) as Record<string, unknown>;

  const environment: StudioEnvironment = {
    timeOfDay: VALID_TOD.has(envRaw.timeOfDay as TimeOfDayPreset)
      ? (envRaw.timeOfDay as TimeOfDayPreset)
      : defaults.environment.timeOfDay,
    groundPreset: VALID_GROUND.has(envRaw.groundPreset as GroundPreset)
      ? (envRaw.groundPreset as GroundPreset)
      : defaults.environment.groundPreset,
    snowIntensity: safeNum(envRaw.snowIntensity, defaults.environment.snowIntensity, 0, 1),
    fogDensity: safeNum(envRaw.fogDensity, defaults.environment.fogDensity, 0, 1),
    bloomStrength: safeNum(envRaw.bloomStrength, defaults.environment.bloomStrength, 0, 1),
    nvgEnabled: Boolean(envRaw.nvgEnabled),
    sepiaEnabled: Boolean(envRaw.sepiaEnabled),
    alarmEnabled: Boolean(envRaw.alarmEnabled),
    filmGrainEnabled: envRaw.filmGrainEnabled !== false,
    letterboxEnabled: envRaw.letterboxEnabled !== false,
  };

  const entities: StudioEntity[] = obj.entities
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
    .map((e) => {
      const assetType = VALID_ASSETS.has(e.assetType as StudioAssetType)
        ? (e.assetType as StudioAssetType)
        : 'pine_tree';
      const kfsRaw = Array.isArray(e.keyframes) ? e.keyframes : [];
      const keyframes: EntityKeyframe[] = kfsRaw
        .filter((k): k is Record<string, unknown> => Boolean(k && typeof k === 'object'))
        .map((k) => ({
          id: typeof k.id === 'string' && k.id ? k.id : createStudioId('ekf'),
          time: safeNum(k.time, 0, 0, 600),
          position: safeVec3(k.position, { x: 0, y: 0, z: 0 }),
          rotationY: safeNum(k.rotationY, 0, -100, 100),
          scale: safeNum(k.scale, 1, 0.1, 12),
          pose: (typeof k.pose === 'string' ? k.pose : 'neutral') as CharacterPoseId,
          animation: (typeof k.animation === 'string' ? k.animation : 'none') as CharacterAnimId,
          action: (typeof k.action === 'string' ? k.action : 'none') as CharacterActionId,
          visible: k.visible !== false,
          angryFace: typeof k.angryFace === 'boolean' ? k.angryFace : undefined,
          hasGiftSack: typeof k.hasGiftSack === 'boolean' ? k.hasGiftSack : undefined,
          easing: (k.easing === 'linear' || k.easing === 'cut' ? k.easing : 'smooth') as EasingKind,
        }));

      return {
        id: typeof e.id === 'string' && e.id ? e.id : createStudioId('ent'),
        name: typeof e.name === 'string' && e.name.trim() ? e.name.slice(0, 64) : getAssetLabel(assetType),
        assetType,
        position: safeVec3(e.position, { x: 0, y: 0, z: 0 }),
        rotationY: safeNum(e.rotationY, 0, -100, 100),
        scale: safeNum(e.scale, 1, 0.1, 12),
        pose: (typeof e.pose === 'string' ? e.pose : 'neutral') as CharacterPoseId,
        animation: (typeof e.animation === 'string' ? e.animation : 'none') as CharacterAnimId,
        action: (typeof e.action === 'string' ? e.action : 'none') as CharacterActionId,
        visible: e.visible !== false,
        angryFace: Boolean(e.angryFace),
        hasGiftSack: Boolean(e.hasGiftSack),
        keyframes,
      };
    });

  const cameraKeyframes: CameraKeyframe[] = obj.cameraKeyframes
    .filter((k): k is Record<string, unknown> => Boolean(k && typeof k === 'object'))
    .map((k) => ({
      id: typeof k.id === 'string' && k.id ? k.id : createStudioId('ckf'),
      time: safeNum(k.time, 0, 0, 600),
      position: safeVec3(k.position, { x: 0, y: 4, z: 10 }),
      target: safeVec3(k.target, { x: 0, y: 1.5, z: 0 }),
      fov: safeNum(k.fov, 48, 15, 110),
      rollDeg: safeNum(k.rollDeg, 0, -45, 45),
      shake: safeNum(k.shake, 0, 0, 1),
      attachToEntityId: typeof k.attachToEntityId === 'string' && k.attachToEntityId ? k.attachToEntityId : null,
      attachOffset: safeVec3(k.attachOffset, { x: 0, y: 2.5, z: 5.5 }),
      lookAtEntityId: typeof k.lookAtEntityId === 'string' && k.lookAtEntityId ? k.lookAtEntityId : null,
      lookAtOffsetY: safeNum(k.lookAtOffsetY, 1.5, -5, 12),
      easing: (k.easing === 'linear' || k.easing === 'cut' ? k.easing : 'smooth') as EasingKind,
      caption: typeof k.caption === 'string' ? k.caption.slice(0, 220) : '',
      fxOverride: (
        k.fxOverride === 'nvg' || k.fxOverride === 'sepia' || k.fxOverride === 'alarm'
          ? k.fxOverride
          : 'none'
      ) as CameraKeyframe['fxOverride'],
    }));

  const usageSlot = VALID_SLOTS.has(obj.usageSlot as CutsceneUsageSlot)
    ? (obj.usageSlot as CutsceneUsageSlot)
    : 'custom';

  return {
    version: 1,
    id: typeof obj.id === 'string' && obj.id ? obj.id : createStudioId('scene'),
    sceneNumber: Math.max(1, Math.min(999, Math.round(safeNum(obj.sceneNumber, 1, 1, 999)))),
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 80) : 'Новая кат-сцена',
    usageSlot,
    duration: safeNum(obj.duration, 10, 2, 300),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    driveFileId: typeof obj.driveFileId === 'string' && obj.driveFileId ? obj.driveFileId : undefined,
    environment,
    entities,
    cameraKeyframes,
  };
}

export const SCENE_DURATION_PRESETS = [6, 10, 12, 15, 20, 30, 45, 60, 90, 120] as const;

function roundTime(t: number): number {
  return Math.round(t * 100) / 100;
}

/**
 * Updates total cutscene duration (2..300s).
 * When `scaleKeyframes` is true, proportionally scales every camera & entity keyframe timestamp
 * so pacing stretches/compresses smoothly; otherwise clamps out-of-range keyframes into [0, nextDuration].
 */
export function updateCutsceneDuration(
  doc: CutsceneDocument,
  rawNextDuration: number,
  scaleKeyframes = false,
): CutsceneDocument {
  const prevDuration = Math.max(2, doc.duration || 12);
  const nextDuration = Math.max(2, Math.min(300, roundTime(Number.isFinite(rawNextDuration) ? rawNextDuration : prevDuration)));
  const ratio = scaleKeyframes ? nextDuration / prevDuration : 1;

  const mapTime = (t: number): number => {
    const mapped = scaleKeyframes ? t * ratio : t;
    return Math.max(0, Math.min(nextDuration, roundTime(mapped)));
  };

  return {
    ...doc,
    duration: nextDuration,
    cameraKeyframes: doc.cameraKeyframes
      .map((ck) => ({ ...ck, time: mapTime(ck.time) }))
      .sort((a, b) => a.time - b.time),
    entities: doc.entities.map((ent) => ({
      ...ent,
      keyframes: ent.keyframes
        .map((ek) => ({ ...ek, time: mapTime(ek.time) }))
        .sort((a, b) => a.time - b.time),
    })),
  };
}

/**
 * Moves a specific camera keyframe to a new timestamp within [0, doc.duration] and re-sorts keyframes.
 */
export function moveCameraKeyframeTime(
  doc: CutsceneDocument,
  keyframeId: string,
  rawTime: number,
): CutsceneDocument {
  const clamped = Math.max(0, Math.min(doc.duration, roundTime(Number.isFinite(rawTime) ? rawTime : 0)));
  return {
    ...doc,
    cameraKeyframes: doc.cameraKeyframes
      .map((ck) => (ck.id === keyframeId ? { ...ck, time: clamped } : ck))
      .sort((a, b) => a.time - b.time),
  };
}

/**
 * Finds the previous (-1) or next (+1) camera keyframe relative to `currentTime`.
 */
export function getAdjacentCameraKeyframe(
  doc: CutsceneDocument,
  currentTime: number,
  direction: -1 | 1,
): CameraKeyframe | null {
  const sorted = [...doc.cameraKeyframes].sort((a, b) => a.time - b.time);
  if (sorted.length === 0) return null;
  const eps = 0.04;
  if (direction === 1) {
    return sorted.find((ck) => ck.time > currentTime + eps) ?? sorted[0];
  }
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].time < currentTime - eps) return sorted[i];
  }
  return sorted[sorted.length - 1];
}

