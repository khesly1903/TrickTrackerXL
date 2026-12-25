import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  role: Role;
  academyId: string;
  type: 'access' | 'refresh';
  jti?: string;
}

export interface AuthUser {
  id: string;
  role: Role;
  academyId: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
    });
  }

  validate(payload: JwtPayload): AuthUser {
    // Refresh tokens must never authenticate a normal request.
    if (payload.type !== 'access') throw new UnauthorizedException();
    return {
      id: payload.sub,
      role: payload.role,
      academyId: payload.academyId,
    };
  }
}
