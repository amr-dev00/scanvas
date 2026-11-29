import { randomInt } from 'crypto';
import { UniqueConstraintError } from 'sequelize';
import { AppError } from '../shared/errors/app-error';

/** No 0/o, 1/i/l: easy to read aloud and to type from a printed poster. */
export const SLUG_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const SLUG_LENGTH = 7;
export const SLUG_ATTEMPTS = 5;
export const SLUG_RE = new RegExp(`^[${SLUG_ALPHABET}]{${SLUG_LENGTH}}$`);

export function randomSlug(): string {
  let slug = '';
  for (let i = 0; i < SLUG_LENGTH; i++) slug += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)];
  return slug;
}

export function isSlugCollision(err: unknown): boolean {
  return err instanceof UniqueConstraintError && Object.prototype.hasOwnProperty.call(err.fields ?? {}, 'slug');
}

/** Runs `attempt` with fresh slugs until one is free. Each attempt must use its own transaction. */
export async function withUniqueSlug<T>(
  attempt: (slug: string) => Promise<T>,
  isCollision: (err: unknown) => boolean = isSlugCollision,
  generate: () => string = randomSlug,
): Promise<T> {
  for (let i = 0; i < SLUG_ATTEMPTS; i++) {
    try {
      return await attempt(generate());
    } catch (err) {
      if (!isCollision(err)) throw err;
    }
  }
  throw new AppError('SLUG_EXHAUSTED', 500, 'Could not create a short link. Please try again');
}
