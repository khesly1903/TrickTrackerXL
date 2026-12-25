import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({
    description:
      'Refresh token of the session to end. Omit to log out of every session for this user.',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
