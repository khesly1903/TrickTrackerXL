import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { OptionalText } from '../../common/validators/optional-text.decorator';

export class CreateInstructorDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  surname: string;

  @ApiPropertyOptional({ nullable: true }) @OptionalText(40) phone?:
    string | null;
  @ApiPropertyOptional({ nullable: true }) @OptionalText(120) email?:
    string | null;
}

export class UpdateInstructorDto extends PartialType(CreateInstructorDto) {
  @ApiPropertyOptional({ description: 'false = archive' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ListInstructorsQueryDto {
  @ApiPropertyOptional({ description: 'Include archived instructors' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeArchived?: boolean;
}
