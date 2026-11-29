import { Allow, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../auth/dto/transforms';

export class CreateStyleDto {
  @Trim()
  @IsString({ message: 'Name is required' })
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(60)
  name!: string;

  @Allow()
  style?: unknown;
}
