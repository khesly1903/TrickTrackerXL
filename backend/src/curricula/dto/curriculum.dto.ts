import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  ValidateIf,
  Min,
  ValidateNested,
} from 'class-validator';
import { CurriculumLockMode, MeasureUnit, SkillType } from '@prisma/client';
import { CERTIFICATE_COLOR_SET_KEYS } from '../../badges/certificate-color-sets';

export class CreateCurriculumDto {
  @ApiProperty({ example: 'Tumbling Foundations' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateCurriculumDto extends PartialType(CreateCurriculumDto) {
  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({
    enum: CurriculumLockMode,
    description:
      'STRICT blocks raising locked items, SOFT only warns, OFF ignores rules.',
  })
  @IsEnum(CurriculumLockMode)
  @IsOptional()
  lockMode?: CurriculumLockMode;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_COLOR_SET_KEYS,
    description:
      "Certificate colour group; the curriculum's certificates pick a level of it. null = none.",
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_COLOR_SET_KEYS)
  certificateColorSet?: string | null;
}

export class CreateCurriculumStageDto {
  @ApiProperty({ example: 'Stage 1' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateCurriculumStageDto extends PartialType(
  CreateCurriculumStageDto,
) {
  @ApiPropertyOptional({
    description:
      "% of the previous stage's items that must be Mastered to unlock (0 = always open)",
    example: 70,
  })
  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  unlockPercent?: number;
}

export class CreateCurriculumSkillItemDto {
  @ApiProperty({ example: 'Cartwheel' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ enum: SkillType })
  @IsEnum(SkillType)
  type: SkillType;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({
    enum: MeasureUnit,
    nullable: true,
    description:
      'Makes this a measured item (e.g. handstand hold in SECONDS); null = not measured',
  })
  @ValidateIf((o: CreateCurriculumSkillItemDto) => o.measureUnit != null)
  @IsEnum(MeasureUnit)
  measureUnit?: MeasureUnit | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Measured items: a recorded value at or above this marks the item Mastered; null = no target',
    example: 30,
  })
  @ValidateIf((o: CreateCurriculumSkillItemDto) => o.targetValue != null)
  @IsNumber()
  @Min(0)
  @Max(100000)
  targetValue?: number | null;
}

export class AddCurriculumSkillsDto {
  @ApiProperty({ type: [CreateCurriculumSkillItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateCurriculumSkillItemDto)
  skills: CreateCurriculumSkillItemDto[];
}

export class UpdateCurriculumSkillDto extends PartialType(
  CreateCurriculumSkillItemDto,
) {}

export class ReorderDto {
  @ApiProperty({ description: 'Ids in their new order', type: [String] })
  @IsArray()
  @IsUUID('all', { each: true })
  ids: string[];
}

export class SetClassCurriculumDto {
  @ApiProperty({
    nullable: true,
    description:
      'Curriculum to link (null unlinks). Replacing an existing one deletes all skill progress of the class.',
  })
  // Required key: a missing field must never be read as "unlink" (that wipes progress).
  @ValidateIf((o: SetClassCurriculumDto) => o.curriculumId !== null)
  @IsUUID()
  curriculumId: string | null;
}
