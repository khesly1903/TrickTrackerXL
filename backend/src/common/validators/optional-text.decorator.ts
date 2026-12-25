import { applyDecorators } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/** Optional free-text field; null or "" clears it (see cleanText). */
export function OptionalText(max = 200): PropertyDecorator {
  return applyDecorators(IsOptional(), IsString(), MaxLength(max));
}
