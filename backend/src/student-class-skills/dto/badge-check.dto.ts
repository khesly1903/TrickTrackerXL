import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID } from 'class-validator';

export class BadgeCheckDto {
  @ApiProperty({ description: 'Enrollment whose student is checked.' })
  @IsUUID()
  studentClassId: string;

  @ApiProperty({
    description:
      'ISO time to look back from — the server-side updatedAt of the first record saved.',
  })
  @IsDateString()
  since: string;
}
