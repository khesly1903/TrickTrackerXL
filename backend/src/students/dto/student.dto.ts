import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { OptionalText } from '../../common/validators/optional-text.decorator';

export class CreateStudentDto {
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

  @ApiPropertyOptional({ example: '2015-04-23', nullable: true })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @IsDateString({ strict: true })
  dob?: string | null;

  @ApiPropertyOptional({ nullable: true }) @OptionalText(40) phone?:
    string | null;
  @ApiPropertyOptional({ nullable: true }) @OptionalText(120) email?:
    string | null;
  @ApiPropertyOptional({ nullable: true }) @OptionalText(120) guardianName?:
    string | null;
  @ApiPropertyOptional({ nullable: true }) @OptionalText(40) guardianPhone?:
    string | null;
  @ApiPropertyOptional({ nullable: true }) @OptionalText(2000) notes?:
    string | null;
}

export class UpdateStudentDto extends PartialType(CreateStudentDto) {
  @ApiPropertyOptional({ description: 'false = archive' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ListStudentsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Include archived students' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeArchived?: boolean;
}
