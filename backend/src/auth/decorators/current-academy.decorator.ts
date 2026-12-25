import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** The signed-in user's academy id. Every domain query is scoped by it. */
export const CurrentAcademy = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string =>
    ctx.switchToHttp().getRequest().user.academyId,
);
