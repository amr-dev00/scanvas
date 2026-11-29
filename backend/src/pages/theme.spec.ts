import { DEFAULT_THEME } from './page.types';
import { validateTheme } from './theme';

describe('page theme', () => {
  it('defaults when missing', () => {
    expect(validateTheme(undefined)).toEqual({ value: DEFAULT_THEME, errors: {}, uploads: [] });
  });

  it('accepts a hex accent and a mode', () => {
    expect(validateTheme({ accent: '#FF5500', mode: 'dark' }).value).toEqual({ accent: '#ff5500', mode: 'dark' });
  });

  it('rejects anything that is not a plain hex colour', () => {
    expect(validateTheme({ accent: 'red;}</style><script>', mode: 'neon' }).errors).toEqual({
      'page.theme.accent': 'too_long', 'page.theme.mode': 'invalid',
    });
    expect(validateTheme({ accent: '#12345g' }).errors).toEqual({ 'page.theme.accent': 'invalid' });
    expect(validateTheme('dark').errors).toEqual({ 'page.theme': 'invalid' });
  });
});
