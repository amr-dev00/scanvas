import { isPlainObject, Validated } from './checker';

export const MAX_STYLE_BYTES = 8 * 1024;

/** QR designer settings are owned by the frontend; the server only checks shape and size. */
export function validateStyle(input: unknown, path = 'style'): Validated {
  if (!isPlainObject(input)) return { value: {}, errors: { [path]: 'invalid' }, uploads: [] };
  if (Buffer.byteLength(JSON.stringify(input), 'utf8') > MAX_STYLE_BYTES) {
    return { value: {}, errors: { [path]: 'too_large' }, uploads: [] };
  }
  return { value: input, errors: {}, uploads: [] };
}
