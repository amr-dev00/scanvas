import { Checker, Validated } from '../shared/content/checker';
import { DEFAULT_THEME, HEX_COLOR_RE, Theme, THEME_MODES } from './page.types';

export function validateTheme(input: unknown): Validated<Theme> {
  const checker = new Checker();
  if (input === undefined || input === null) return checker.result({ ...DEFAULT_THEME });
  const s = checker.scope(input, 'page.theme');
  return checker.result({
    accent: s?.str('accent', { max: 7, pattern: HEX_COLOR_RE })?.toLowerCase() ?? DEFAULT_THEME.accent,
    mode: s?.oneOf('mode', THEME_MODES) ?? DEFAULT_THEME.mode,
  });
}
