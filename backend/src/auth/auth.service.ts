import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID, timingSafeEqual } from 'crypto';
import { Role } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { JwtPayload } from './strategies/jwt.strategy';
import { RegisterDto } from './dto/register.dto';

const REFRESH_SECRET = () =>
  process.env.JWT_REFRESH_SECRET ?? process.env.JWT_SECRET;

// SHA-256 of the whole token (bcrypt would only look at the first 72 bytes,
// which are the same for every refresh JWT of a user).
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const USER_SELECT = {
  id: true,
  role: true,
  academyId: true,
  firstName: true,
  lastName: true,
  email: true,
  username: true,
  academy: { select: { name: true } },
} as const;

type SessionUser = {
  id: string;
  role: Role;
  academyId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  username: string | null;
  academy: { name: string };
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  /** Creates the academy and its first admin, then signs the admin in. */
  async register(dto: RegisterDto) {
    if (process.env.REGISTRATION_ENABLED === 'false') {
      throw new ForbiddenException('Registration is disabled.');
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email already in use.');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.$transaction(async (tx) => {
      const academy = await tx.academy.create({
        data: {
          name: dto.academyName.trim(),
          ...(dto.timezone ? { timezone: dto.timezone } : {}),
        },
      });
      return tx.user.create({
        data: {
          academyId: academy.id,
          role: Role.ADMIN,
          email,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
        },
        select: USER_SELECT,
      });
    });

    return this.startSession(user);
  }

  /** Email for admins / instructors, username for students. */
  async validateUser(identifier: string, password: string) {
    const id = identifier.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: id.includes('@') ? { email: id } : { username: id },
      select: {
        ...USER_SELECT,
        passwordHash: true,
        isActive: true,
        academy: { select: { name: true, isActive: true } },
      },
    });
    if (!user || !user.isActive || !user.academy.isActive) return null;

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return null;

    const { passwordHash: _ph, isActive: _a, ...safeUser } = user;
    return safeUser;
  }

  async login(user: SessionUser) {
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return this.startSession(user);
  }

  /**
   * Log out a single session (when the refresh token is provided) or every
   * session for the user (fallback). Invalid/foreign tokens are ignored.
   */
  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      try {
        const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
          secret: REFRESH_SECRET(),
        });
        if (payload.jti) {
          await this.prisma.refreshToken.deleteMany({
            where: { id: payload.jti, userId },
          });
          return;
        }
      } catch {
        // fall through to clearing all sessions
      }
    }
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
  }

  async refreshTokens(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: REFRESH_SECRET(),
      });
    } catch {
      throw new ForbiddenException('Access denied.');
    }

    // Reject access tokens presented at the refresh endpoint.
    if (payload.type !== 'refresh' || !payload.jti) {
      throw new ForbiddenException('Access denied.');
    }

    const session = await this.prisma.refreshToken.findUnique({
      where: { id: payload.jti },
    });
    if (
      !session ||
      session.userId !== payload.sub ||
      session.expiresAt < new Date()
    ) {
      throw new ForbiddenException('Access denied.');
    }

    const expected = Buffer.from(session.tokenHash);
    const actual = Buffer.from(hashToken(refreshToken));
    const tokenMatches =
      expected.length === actual.length && timingSafeEqual(expected, actual);
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        ...USER_SELECT,
        isActive: true,
        academy: { select: { name: true, isActive: true } },
      },
    });

    // Rotate: the used session row is always dropped (also on token reuse /
    // tampering or a deactivated account), a fresh one is issued on success.
    await this.prisma.refreshToken
      .delete({ where: { id: session.id } })
      .catch(() => {});

    if (!tokenMatches || !user || !user.isActive || !user.academy.isActive) {
      throw new ForbiddenException('Access denied.');
    }

    const { isActive: _a, ...sessionUser } = user;
    return this.startSession(sessionUser);
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_SELECT,
    });
    if (!user) throw new UnauthorizedException();
    return this.toAuthUser(user);
  }

  private toAuthUser(user: SessionUser) {
    const { academy, ...rest } = user;
    return { ...rest, academyName: academy.name };
  }

  /**
   * Issue a new access+refresh pair and persist the refresh session (one row per
   * device). Also opportunistically purges this user's expired sessions.
   */
  private async startSession(user: SessionUser) {
    const jti = randomUUID();
    const base = { sub: user.id, role: user.role, academyId: user.academyId };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { ...base, type: 'access' } satisfies JwtPayload,
        {
          expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as any,
        },
      ),
      this.jwtService.signAsync(
        { ...base, type: 'refresh', jti } satisfies JwtPayload,
        {
          expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as any,
          secret: REFRESH_SECRET(),
        },
      ),
    ]);

    const decoded = this.jwtService.decode<{ exp?: number }>(refreshToken);
    const expiresAt = decoded?.exp
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        id: jti,
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
      },
    });
    await this.prisma.refreshToken
      .deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } })
      .catch(() => {});

    return { accessToken, refreshToken, user: this.toAuthUser(user) };
  }
}
