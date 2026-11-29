export type ThemeMode = 'light' | 'dark';
export const THEME_MODES: readonly ThemeMode[] = ['light', 'dark'];

export interface Theme {
  accent: string;
  mode: ThemeMode;
}

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const DEFAULT_THEME: Theme = { accent: '#2563eb', mode: 'light' };
