import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, Matches } from 'class-validator';
import { IsStrongPassword } from '../../common/validators/password.decorator';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Min 8 chars, at least one letter and one number',
  })
  @IsStrongPassword()
  password: string;
}

export class CreateStudentLoginDto extends ResetPasswordDto {
  @ApiProperty({
    example: 'ada.l',
    description: '3–30 chars: letters, digits, . _ -',
  })
  @Matches(/^[A-Za-z0-9._-]{3,30}$/, {
    message:
      'Username must be 3–30 characters: letters, numbers, dot, underscore or dash.',
  })
  username: string;
}

export class CreateInstructorLoginDto extends ResetPasswordDto {
  @ApiProperty({ example: 'coach@example.com' })
  @IsEmail()
  email: string;
}
