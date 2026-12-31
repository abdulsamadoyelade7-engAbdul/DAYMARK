import type { HabitColorId } from '../types/habit';

export interface HabitColorTheme {
  id: HabitColorId;
  label: string;
  /** Primary accent used for active checkboxes, today fill, and swatch dot */
  accent: string;
  /** Soft background tint when completed today or for past completed day tiles */
  softBg: string;
  /** Gentle border tint for completed cards and past completed tiles */
  softBorder: string;
  /** Subtle outer card wash when completed today */
  cardDoneBg: string;
  /** High-contrast dark ink text on softBg / cardDoneBg */
  inkText: string;
}

/**
 * Six warm, earthy stationery ink colors designed to harmonize with
 * Daymark's #F7F5F0 paper canvas and #242522 charcoal typography.
 */
export const HABIT_COLORS: HabitColorTheme[] = [
  {
    id: 'sage',
    label: 'Forest Sage',
    accent: '#426B55',
    softBg: '#E3EDE5',
    softBorder: '#BDD3C2',
    cardDoneBg: '#F4F9F5',
    inkText: '#2F503E',
  },
  {
    id: 'terracotta',
    label: 'Terracotta',
    accent: '#C77A5A',
    softBg: '#F6E8E2',
    softBorder: '#E5C3B5',
    cardDoneBg: '#FBF5F2',
    inkText: '#8C492E',
  },
  {
    id: 'ochre',
    label: 'Warm Ochre',
    accent: '#B58333',
    softBg: '#F6EEDB',
    softBorder: '#E2D0A4',
    cardDoneBg: '#FCF9F1',
    inkText: '#775318',
  },
  {
    id: 'slate',
    label: 'River Slate',
    accent: '#4A6B82',
    softBg: '#E3ECF2',
    softBorder: '#BED2E0',
    cardDoneBg: '#F4F8FA',
    inkText: '#30495C',
  },
  {
    id: 'plum',
    label: 'Muted Plum',
    accent: '#7A5972',
    softBg: '#EFE7ED',
    softBorder: '#D5C0D0',
    cardDoneBg: '#FAF6F9',
    inkText: '#573B50',
  },
  {
    id: 'cedar',
    label: 'Soft Cedar',
    accent: '#7B6652',
    softBg: '#EFEAE4',
    softBorder: '#D5C7B9',
    cardDoneBg: '#FAF8F5',
    inkText: '#534334',
  },
];

const COLOR_MAP: Record<HabitColorId, HabitColorTheme> = HABIT_COLORS.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<HabitColorId, HabitColorTheme>,
);

export function isHabitColorId(value: unknown): value is HabitColorId {
  return typeof value === 'string' && value in COLOR_MAP;
}

export function getHabitColor(colorId?: HabitColorId): HabitColorTheme {
  if (colorId && COLOR_MAP[colorId]) {
    return COLOR_MAP[colorId];
  }
  return COLOR_MAP.sage;
}
