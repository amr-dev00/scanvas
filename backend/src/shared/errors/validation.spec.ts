import { IsEmail, MaxLength } from 'class-validator';
import { AppError } from './app-error';
import { validationPipe } from './validation';

class Dto {
  @IsEmail() email!: string;
  @MaxLength(3) name!: string;
}

describe('validationPipe', () => {
  it('throws VALIDATION_FAILED with a message per field', async () => {
    const pipe = validationPipe();
    await expect(
      pipe.transform({ email: 'nope', name: 'toolong' }, { type: 'body', metatype: Dto }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    try {
      await pipe.transform({ email: 'nope', name: 'toolong' }, { type: 'body', metatype: Dto });
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect(Object.keys((e as AppError).fields!)).toEqual(['email', 'name']);
    }
  });
});
