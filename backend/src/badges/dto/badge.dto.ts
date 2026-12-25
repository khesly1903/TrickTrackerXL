import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  BadgeAudience,
  BadgeGoalType,
  BadgeKind,
  BadgeScope,
} from '@prisma/client';

import { MAX_BADGE_DIFFICULTY } from '../badge-difficulty';
import { CERTIFICATE_COLOR_SET_KEYS } from '../certificate-color-sets';

export const CERTIFICATE_CORNER_STYLES = [
  'FLOURISH',
  'LAUREL',
  'DECO',
  'SASH',
  'NOTCHED',
  'SWOOSH',
  'STEPPED',
];
export const CERTIFICATE_CORNER_SIZES = ['SMALL', 'MEDIUM', 'LARGE'];
export const CERTIFICATE_SLOTS = [
  'TOP_LEFT',
  'TOP_CENTER',
  'TOP_RIGHT',
  'BOTTOM_LEFT',
  'BOTTOM_CENTER',
  'BOTTOM_RIGHT',
];
// Date and signature only go along the bottom.
export const CERTIFICATE_BOTTOM_SLOTS = [
  'BOTTOM_LEFT',
  'BOTTOM_CENTER',
  'BOTTOM_RIGHT',
];

export const BADGE_SHAPES = ['CIRCLE', 'SHIELD', 'HEXAGON', 'STAR', 'SQUARE'];

export class BadgeGoalDto {
  @ApiProperty({ enum: BadgeGoalType })
  @IsEnum(BadgeGoalType)
  type: BadgeGoalType;

  @ApiProperty({
    description:
      'MASTERED_PERCENT { percent, itemType, withinDays?, perStage? } · SKILL_MASTERED { skillId } · MIN_LEVEL { level } · MEASUREMENT_AT_LEAST { skillId, value }',
    example: { percent: 65, itemType: 'ALL', withinDays: 60 },
  })
  @IsObject()
  params: Record<string, unknown>;
}

export class CreateBadgeDto {
  @ApiProperty({ example: 'Super Achiever' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ enum: BadgeAudience, default: BadgeAudience.STUDENT })
  @IsEnum(BadgeAudience)
  @IsOptional()
  audience?: BadgeAudience;

  @ApiPropertyOptional({ enum: BadgeKind, default: BadgeKind.BADGE })
  @IsEnum(BadgeKind)
  @IsOptional()
  kind?: BadgeKind;

  @ApiProperty({ enum: BadgeScope })
  @IsEnum(BadgeScope)
  scope: BadgeScope;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Limit STAGE/CLASS badges to one curriculum (null = any)',
  })
  @ValidateIf((o: CreateBadgeDto) => o.curriculumId != null)
  @IsUUID()
  curriculumId?: string | null;

  @ApiPropertyOptional({ example: 'trophy' })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  icon?: string;

  @ApiPropertyOptional({ enum: BADGE_SHAPES, default: 'CIRCLE' })
  @IsIn(BADGE_SHAPES)
  @ValidateIf((o: CreateBadgeDto) => o.shape !== undefined)
  shape?: string;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Ribbon line under the medal; {stage} {level} {class} {month} placeholders',
    example: 'Stage {stage} · Level {level}',
  })
  @ValidateIf((o: CreateBadgeDto) => o.ribbonText != null)
  @IsString()
  @MaxLength(60)
  ribbonText?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Badge artwork as a small data URL (PNG/JPEG/WebP, ≤ ~60 KB — resized in the browser) replacing the icon',
  })
  // "" clears like null.
  @ValidateIf((o: CreateBadgeDto) => o.imageData != null && o.imageData !== '')
  @Matches(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
  @MaxLength(80_000)
  imageData?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Certificate body; {student} {badge} {stage} {level} {class} {month} {date} placeholders',
  })
  @ValidateIf((o: CreateBadgeDto) => o.certificateText != null)
  @IsString()
  @MaxLength(600)
  certificateText?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o: CreateBadgeDto) => o.signerName != null)
  @IsString()
  @MaxLength(80)
  signerName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o: CreateBadgeDto) => o.signerTitle != null)
  @IsString()
  @MaxLength(80)
  signerTitle?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Optional second signature.',
  })
  @ValidateIf((o: CreateBadgeDto) => o.signer2Name != null)
  @IsString()
  @MaxLength(80)
  signer2Name?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @ValidateIf((o: CreateBadgeDto) => o.signer2Title != null)
  @IsString()
  @MaxLength(80)
  signer2Title?: string | null;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: MAX_BADGE_DIFFICULTY,
    default: 0,
    description:
      'Ease of earning, 1 = easiest … 5 = hardest, 0 = not set (sorts last). Sets the medal colour.',
  })
  @IsInt()
  @Min(0)
  @Max(MAX_BADGE_DIFFICULTY)
  @IsOptional()
  difficulty?: number;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_COLOR_SET_KEYS,
    description:
      "Certificates without a curriculum: their own colour group (the curriculum's group wins otherwise).",
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_COLOR_SET_KEYS)
  colorSet?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Certificates: level of the colour group, 1 = lowest. Sets the colour.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  @Max(20)
  colorLevel?: number | null;

  @ApiPropertyOptional({
    description:
      'Certificates: metallic "shine" gradient instead of a flat colour.',
  })
  @IsBoolean()
  @IsOptional()
  shine?: boolean;

  @ApiPropertyOptional({
    description:
      'Certificates: ribboned rosette seal on the bottom-right corner.',
  })
  @IsBoolean()
  @IsOptional()
  showSeal?: boolean;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Certificates: seal metal as its base hex (gold #c9a84c, silver #a8a9ad, bronze #b0793d); null = gold.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @Matches(/^#[0-9a-fA-F]{6}$/)
  sealColor?: string | null;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Certificates: seal ribbon tails as 1–3 vertical stripes (#rrggbb each); [] = the seal metal.',
  })
  @IsArray()
  @ArrayMaxSize(3)
  @Matches(/^#[0-9a-fA-F]{6}$/, { each: true })
  @IsOptional()
  sealRibbon?: string[];

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Certificates: seal picture from the uploads (data URL) instead of the drawn rosette; null = rosette.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @Matches(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
  @MaxLength(80_000)
  sealImage?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_CORNER_STYLES,
    description: 'Certificates: corner ornament; null = none.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_CORNER_STYLES)
  cornerStyle?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_CORNER_SIZES,
    description: 'Certificates: corner ornament size; null = MEDIUM.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_CORNER_SIZES)
  cornerSize?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Certificates: Sash / Swoosh band colour (#rrggbb); null = near-black.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @Matches(/^#[0-9a-fA-F]{6}$/)
  cornerBandColor?: string | null;

  @ApiPropertyOptional({ description: 'Certificates: print the medal.' })
  @IsOptional()
  @IsBoolean()
  showMedal?: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_SLOTS,
    description: 'Certificates: where the medal sits; null = BOTTOM_CENTER.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_SLOTS)
  medalPosition?: string | null;

  @ApiPropertyOptional({ description: 'Certificates: print the date.' })
  @IsOptional()
  @IsBoolean()
  showDate?: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_BOTTOM_SLOTS,
    description: 'Certificates: where the date sits; null = BOTTOM_LEFT.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_BOTTOM_SLOTS)
  datePosition?: string | null;

  @ApiPropertyOptional({ description: 'Certificates: print the signature(s).' })
  @IsOptional()
  @IsBoolean()
  showSignature?: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_BOTTOM_SLOTS,
    description:
      'Certificates: where the signature(s) sit; null = BOTTOM_RIGHT.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_BOTTOM_SLOTS)
  signaturePosition?: string | null;

  @ApiPropertyOptional({
    description:
      'Certificates: two signers in separate places (only while the medal is not in the bottom row).',
  })
  @IsOptional()
  @IsBoolean()
  signatureSplit?: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: CERTIFICATE_BOTTOM_SLOTS,
    description:
      'Certificates: second signature place when split; null = first free.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(CERTIFICATE_BOTTOM_SLOTS)
  signature2Position?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    enum: ['LIGHT', 'DARK'],
    description:
      'Certificates: academy logo as the medal (LIGHT / DARK logo); null = icon or image.',
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsIn(['LIGHT', 'DARK'])
  medalLogo?: string | null;

  @ApiProperty({ type: [BadgeGoalDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BadgeGoalDto)
  goals: BadgeGoalDto[];
}

export class UpdateBadgeDto extends PartialType(CreateBadgeDto) {
  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class ManualAwardDto {
  @ApiProperty()
  @IsUUID()
  studentId: string;

  @ApiPropertyOptional({ description: 'Required for STAGE / CLASS badges' })
  @IsUUID()
  @IsOptional()
  studentClassId?: string;

  @ApiPropertyOptional({ description: 'Required for STAGE badges' })
  @IsUUID()
  @IsOptional()
  stageId?: string;
}

export class CreateBadgeImageDto {
  @ApiProperty({
    description:
      'Artwork as a small data URL (PNG/JPEG/WebP, resized in the browser)',
  })
  @Matches(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
  @MaxLength(80_000)
  imageData: string;
}
