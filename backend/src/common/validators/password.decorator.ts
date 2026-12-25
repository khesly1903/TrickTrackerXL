import { applyDecorators } from '@nestjs/common';
import { IsString, MinLength, Matches } from 'class-validator';

/**
 * Shared password policy for account creation / password changes:
 * at least 8 characters, with at least one letter and one digit.
 * Not applied to login (legacy passwords may predate this policy).
 */
export function IsStrongPassword(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    MinLength(8, { message: 'Password must be at least 8 characters long.' }),
    Matches(/(?=.*[A-Za-z])(?=.*\d)/, {
      message: 'Password must contain at least one letter and one number.',
    }),
  );
}
