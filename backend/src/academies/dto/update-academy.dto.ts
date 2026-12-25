import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

// Small data URL (resized in the browser). SVG is fine: logos are only shown
// through <img>, where scripts inside never run.
const LOGO_PATTERN =
  /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

export class UpdateAcademyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: 'Europe/Istanbul' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  timezone?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Data URL, or null to remove',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(90_000)
  @Matches(LOGO_PATTERN, {
    message: 'Logo must be a PNG, JPEG, WebP or SVG image.',
  })
  logoUrl?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Logo for dark backgrounds (data URL), or null to remove',
  })
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(90_000)
  @Matches(LOGO_PATTERN, {
    message: 'Logo must be a PNG, JPEG, WebP or SVG image.',
  })
  logoDarkUrl?: string | null;
}
