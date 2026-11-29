import { UniqueConstraintError } from 'sequelize';
import { isSlugCollision, randomSlug, SLUG_ALPHABET, SLUG_RE, withUniqueSlug } from './slug';

const collision = () => new UniqueConstraintError({ fields: { slug: 'taken' } });

describe('slugs', () => {
  it('are 7 characters from the lookalike-free alphabet', () => {
    for (let i = 0; i < 500; i++) expect(randomSlug()).toMatch(SLUG_RE);
    expect(SLUG_ALPHABET).toBe('23456789abcdefghjkmnpqrstuvwxyz');
    for (const ch of '01ilo') expect(SLUG_ALPHABET).not.toContain(ch);
    expect(SLUG_RE.test('abc1234')).toBe(false);
    expect(SLUG_RE.test('ABCDEFG')).toBe(false);
  });

  it('are random', () => {
    expect(new Set(Array.from({ length: 200 }, randomSlug)).size).toBe(200);
  });

  it('retries a collision and returns the first free slug', async () => {
    const generate = jest.fn().mockReturnValueOnce('aaaaaaa').mockReturnValueOnce('bbbbbbb');
    const tried: string[] = [];
    const result = await withUniqueSlug(
      async (slug) => {
        tried.push(slug);
        if (slug === 'aaaaaaa') throw collision();
        return slug;
      },
      isSlugCollision,
      generate,
    );
    expect(result).toBe('bbbbbbb');
    expect(tried).toEqual(['aaaaaaa', 'bbbbbbb']);
  });

  it('gives up after 5 collisions with SLUG_EXHAUSTED', async () => {
    const attempt = jest.fn().mockRejectedValue(collision());
    await expect(withUniqueSlug(attempt)).rejects.toMatchObject({ code: 'SLUG_EXHAUSTED' });
    expect(attempt).toHaveBeenCalledTimes(5);
  });

  it('rethrows any other error at once', async () => {
    const attempt = jest.fn().mockRejectedValue(new Error('db down'));
    await expect(withUniqueSlug(attempt)).rejects.toThrow('db down');
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('recognises a unique error on the slug column only', () => {
    expect(isSlugCollision(collision())).toBe(true);
    expect(isSlugCollision(new UniqueConstraintError({ fields: { email: 'x' } }))).toBe(false);
    expect(isSlugCollision(new Error('x'))).toBe(false);
  });
});
