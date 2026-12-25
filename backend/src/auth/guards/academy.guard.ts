import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { DatabaseService } from '../../database/database.service';
import { AuthUser } from '../strategies/jwt.strategy';

/**
 * Runs after JwtAuthGuard on every non-public route. Re-checks that the user and
 * their academy are still active, so deactivating either takes effect at once
 * instead of when the 15-minute access token expires. Services scope every query
 * by `user.academyId` (see @CurrentAcademy).
 */
@Injectable()
export class AcademyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const user: AuthUser | undefined = context.switchToHttp().getRequest().user;
    if (!user?.academyId) throw new UnauthorizedException();

    const row = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        isActive: true,
        academyId: true,
        academy: { select: { isActive: true } },
      },
    });
    if (!row || !row.isActive || row.academyId !== user.academyId) {
      throw new UnauthorizedException();
    }
    if (!row.academy.isActive) {
      throw new ForbiddenException('This academy is deactivated.');
    }
    return true;
  }
}
