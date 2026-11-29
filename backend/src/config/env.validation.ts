const MIN_SECRET_LENGTH = 32;

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const secret = config.JWT_ACCESS_SECRET;
  if (typeof secret !== 'string' || !secret) {
    throw new Error('JWT_ACCESS_SECRET is required');
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_ACCESS_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  if (secret.startsWith('change-me')) {
    throw new Error('JWT_ACCESS_SECRET is still the .env.example placeholder; generate one with: openssl rand -hex 32');
  }
  return config;
}
