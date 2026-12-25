import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsStrongPassword } from '../../common/validators/password.decorator';

/** Self-serve signup: creates the academy and its first admin in one step. */
export class RegisterDto {
  @ApiProperty({ example: 'Flip Gymnastics' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  academyName: string;

  @ApiPropertyOptional({ example: 'Europe/Istanbul' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  firstName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  lastName: string;

  @ApiProperty({ example: 'admin@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Min 8 chars, at least one letter and one number',
  })
  @IsStrongPassword()
  password: string;
}
