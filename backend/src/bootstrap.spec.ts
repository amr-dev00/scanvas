import { configureApp } from './bootstrap';

// Final review I2: the proxy hop count must come from config, not a hard-coded 1
function trustProxyFor(value: string | undefined) {
  const settings: Record<string, unknown> = {};
  const app: any = {
    set: (k: string, v: unknown) => { settings[k] = v; },
    use: () => {}, setGlobalPrefix: () => {}, useGlobalPipes: () => {}, useGlobalFilters: () => {}, enableCors: () => {},
  };
  const old = process.env.TRUST_PROXY;
  if (value === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = value;
  try {
    configureApp(app);
  } finally {
    if (old === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = old;
  }
  return settings['trust proxy'];
}

describe('configureApp trust proxy', () => {
  it('defaults to one proxy hop', () => {
    expect(trustProxyFor(undefined)).toBe(1);
  });

  it('uses the configured hop count', () => {
    expect(trustProxyFor('2')).toBe(2);
  });

  it('can turn proxy trust off', () => {
    expect(trustProxyFor('0')).toBe(false);
  });
});
