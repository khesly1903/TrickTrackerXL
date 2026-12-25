import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

// squadXL also takes `updatedById` from the client; here it is always the caller.
export class UpdateStudentClassSkillDto {
  @ApiPropertyOptional({
    description:
      'Skill progress: 0 unset (not assessed), 1 Just started, 2 Getting there, 3 Mastered',
    example: 3,
  })
  @IsInt()
  @Min(0)
  @Max(3)
  @IsOptional()
  status?: number;

  @ApiPropertyOptional({
    description: 'Optional instructor note for this skill',
    example: 'Needs more practice on landing',
  })
  @IsString()
  @MaxLength(2000)
  @IsOptional()
  note?: string;

  @ApiPropertyOptional({
    description:
      'Measured items only: a recorded value (seconds / reps / meters)',
    example: 95,
  })
  @IsNumber()
  @Min(0)
  @Max(100000)
  @IsOptional()
  value?: number;
}
