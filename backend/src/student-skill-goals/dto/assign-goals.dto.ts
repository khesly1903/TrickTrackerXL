import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID, Matches } from 'class-validator';

export class AssignGoalsDto {
  @ApiProperty({ example: '2026-11' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  monthKey: string;

  @ApiProperty({ description: 'StudentClassSkill ids of this enrollment.' })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  skillIds: string[];
}

export class AssignClassGoalsDto {
  @ApiProperty({ example: '2026-11' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  monthKey: string;

  @ApiProperty({
    description: 'CurriculumSkill ids to give every active student.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  curriculumSkillIds: string[];
}
