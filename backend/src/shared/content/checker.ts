export type FieldErrors = Record<string, string>;
export type UrlScheme = 'http:' | 'https:' | 'tel:' | 'mailto:';

export const ALL_SCHEMES: readonly UrlScheme[] = ['http:', 'https:', 'tel:', 'mailto:'];
export const WEB_SCHEMES: readonly UrlScheme[] = ['http:', 'https:'];
export const HTTPS_ONLY: readonly UrlScheme[] = ['https:'];
export const MAX_URL_LENGTH = 2048;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Whitespace and control characters: browsers silently drop some of them, which can hide a scheme.
const UNSAFE_CHARS = /[\s\u0000-\u001f\u007f-\u009f]/;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSafeUrl(value: unknown, schemes: readonly UrlScheme[] = ALL_SCHEMES): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) return false;
  if (UNSAFE_CHARS.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (!schemes.includes(url.protocol as UrlScheme)) return false;
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    // The value is stored as typed, and a browser resolves "https:menu.example.com" against our own domain.
    if (!/^https?:\/\//i.test(value)) return false;
    if (!url.hostname || url.username || url.password) return false;
  }
  return true;
}

/** Drops keys whose value is undefined, so stored JSON only holds what was given. */
export function compact<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

export type UploadExpect = 'pdf' | 'image';

export interface UploadRef {
  path: string;
  id: string;
  expect: UploadExpect;
}

export interface Validated<T = Record<string, unknown>> {
  value: T;
  errors: FieldErrors;
  uploads: UploadRef[];
}

export interface StrOptions {
  required?: boolean;
  max: number;
  pattern?: RegExp;
  /** false keeps surrounding spaces, for values a device compares exactly. */
  trim?: boolean;
}

export interface UrlOptions {
  required?: boolean;
  schemes?: readonly UrlScheme[];
  prefix?: string;
}

export interface ListOptions {
  max: number;
  required?: boolean;
}

const isBlank = (v: unknown): boolean => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/** Collects field errors (first error per path wins) and the uploads a value refers to. */
export class Checker {
  readonly errors: FieldErrors = {};
  readonly uploads: UploadRef[] = [];

  fail(path: string, code: string): void {
    if (!(path in this.errors)) this.errors[path] = code;
  }

  scope(value: unknown, path: string, required = true): Scope | null {
    if (value === undefined || value === null) {
      if (required) this.fail(path, 'required');
      return null;
    }
    if (!isPlainObject(value)) {
      this.fail(path, 'invalid');
      return null;
    }
    return new Scope(this, value, path);
  }

  result<T>(value: T): Validated<T> {
    return { value, errors: this.errors, uploads: this.uploads };
  }

  string(path: string, raw: unknown, opts: StrOptions): string | undefined {
    if (isBlank(raw)) return this.missing(path, opts.required);
    if (typeof raw !== 'string') return this.invalid(path);
    const value = opts.trim === false ? raw : raw.trim();
    if (value.length > opts.max) return this.invalid(path, 'too_long');
    if (opts.pattern && !opts.pattern.test(value)) return this.invalid(path);
    return value;
  }

  url(path: string, raw: unknown, opts: UrlOptions = {}): string | undefined {
    if (isBlank(raw)) return this.missing(path, opts.required);
    const value = typeof raw === 'string' ? raw.trim() : raw;
    if (!isSafeUrl(value, opts.schemes) || (opts.prefix && !value.startsWith(opts.prefix))) {
      return this.invalid(path, 'invalid_url');
    }
    return value;
  }

  upload(path: string, raw: unknown, expect: UploadExpect, required = false): string | undefined {
    if (isBlank(raw)) return this.missing(path, required);
    if (!isUuid(raw)) return this.invalid(path);
    const id = raw.toLowerCase();
    this.uploads.push({ path, id, expect });
    return id;
  }

  private missing(path: string, required?: boolean): undefined {
    if (required) this.fail(path, 'required');
    return undefined;
  }

  private invalid(path: string, code = 'invalid'): undefined {
    this.fail(path, code);
    return undefined;
  }
}

/** Reads the fields of one object; every error is reported at `<path>.<field>`. */
export class Scope {
  constructor(
    private readonly checker: Checker,
    private readonly src: Record<string, unknown>,
    readonly path: string,
  ) {}

  key(name: string): string {
    return `${this.path}.${name}`;
  }

  has(name: string): boolean {
    return !isBlank(this.src[name]);
  }

  fail(name: string, code: string): void {
    this.checker.fail(this.key(name), code);
  }

  str(name: string, opts: StrOptions): string | undefined {
    return this.checker.string(this.key(name), this.src[name], opts);
  }

  url(name: string, opts: UrlOptions = {}): string | undefined {
    return this.checker.url(this.key(name), this.src[name], opts);
  }

  upload(name: string, expect: UploadExpect, required = false): string | undefined {
    return this.checker.upload(this.key(name), this.src[name], expect, required);
  }

  bool(name: string): boolean | undefined {
    const v = this.src[name];
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'boolean') {
      this.fail(name, 'invalid');
      return undefined;
    }
    return v;
  }

  num(name: string, opts: { min: number; max: number; required?: boolean }): number | undefined {
    const v = this.src[name];
    if (isBlank(v)) {
      if (opts.required) this.fail(name, 'required');
      return undefined;
    }
    if (typeof v !== 'number' || !Number.isFinite(v) || v < opts.min || v > opts.max) {
      this.fail(name, 'invalid');
      return undefined;
    }
    return v;
  }

  oneOf<T extends string>(name: string, options: readonly T[], required = false): T | undefined {
    const v = this.src[name];
    if (isBlank(v)) {
      if (required) this.fail(name, 'required');
      return undefined;
    }
    if (typeof v !== 'string' || !options.includes(v as T)) {
      this.fail(name, 'invalid');
      return undefined;
    }
    return v as T;
  }

  list(name: string, opts: ListOptions): unknown[] {
    const v = this.src[name];
    if (v === undefined || v === null) {
      if (opts.required) this.fail(name, 'required');
      return [];
    }
    if (!Array.isArray(v)) {
      this.fail(name, 'invalid');
      return [];
    }
    if (v.length > opts.max) {
      this.fail(name, 'too_many');
      return [];
    }
    if (opts.required && v.length === 0) this.fail(name, 'required');
    return v;
  }

  /** Opens every element of a list as an object and maps it with `read`. */
  each<T>(name: string, opts: ListOptions, read: (item: Scope) => T | null | undefined): T[] {
    const out: T[] = [];
    this.list(name, opts).forEach((raw, i) => {
      const item = this.checker.scope(raw, `${this.key(name)}.${i}`);
      const value = item ? read(item) : undefined;
      if (value !== null && value !== undefined) out.push(value);
    });
    return out;
  }

  strList(name: string, opts: { max: number; item: StrOptions }): string[] {
    const out: string[] = [];
    this.list(name, { max: opts.max }).forEach((raw, i) => {
      const value = this.checker.string(`${this.key(name)}.${i}`, raw, { ...opts.item, required: true });
      if (value !== undefined) out.push(value);
    });
    return out;
  }

  uploadList(name: string, expect: UploadExpect, max: number): string[] {
    const out: string[] = [];
    this.list(name, { max }).forEach((raw, i) => {
      const id = this.checker.upload(`${this.key(name)}.${i}`, raw, expect, true);
      if (id !== undefined) out.push(id);
    });
    return out;
  }
}
