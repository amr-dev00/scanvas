import { validateEnv } from './env.validation';

// Final review I5: a missing or placeholder JWT secret must stop the app at start-up
describe('validateEnv', () => {
  const good = 'a'.repeat(40);

  it('accepts a strong secret', () => {
    expect(validateEnv({ JWT_ACCESS_SECRET: good, NODE_ENV: 'production' })).toMatchObject({ JWT_ACCESS_SECRET: good });
  });

  it('rejects a missing secret', () => {
    expect(() => validateEnv({ NODE_ENV: 'development' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects a short secret', () => {
    expect(() => validateEnv({ JWT_ACCESS_SECRET: 'short' })).toThrow(/at least 32/);
  });

  it('rejects the example placeholder', () => {
    expect(() => validateEnv({ JWT_ACCESS_SECRET: 'change-me-to-64-hex-chars-change-me-to-64-hex' })).toThrow(/placeholder/);
  });
});
