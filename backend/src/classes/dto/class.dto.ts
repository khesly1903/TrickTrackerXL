import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { OptionalText } from '../../common/validators/optional-text.decorator';

export class CreateClassDto {
  @ApiProperty({ example: 'Beginners A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ nullable: true, example: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  levelNumber?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 'Mon & Wed 17:00' })
  @OptionalText(120)
  scheduleText?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  instructorIds?: string[];
}

export class UpdateClassDto extends PartialType(CreateClassDto) {
  @ApiPropertyOptional({ description: 'false = archive' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ListClassesQueryDto {
  @ApiPropertyOptional({ description: 'Include archived classes (admin)' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeArchived?: boolean;
}

export class EnrollStudentsDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  studentIds: string[];
}
