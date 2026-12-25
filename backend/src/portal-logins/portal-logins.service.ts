import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { DatabaseService } from '../database/database.service';

type Tx = Prisma.TransactionClient;

interface NewLogin {
  academyId: string;
  role: typeof Role.STUDENT | typeof Role.INSTRUCTOR;
  firstName: string;
  lastName: string;
  password: string;
  email?: string;
  username?: string;
}

/**
 * Portal logins (User rows) behind Student / Instructor profiles. Admins create
 * them and hand the password over; there is no email-based invite flow.
 */
@Injectable()
export class PortalLoginsService {
  constructor(private readonly prisma: DatabaseService) {}

  async create(tx: Tx, login: NewLogin) {
    const email = login.email?.trim().toLowerCase();
    const username = login.username?.trim().toLowerCase();
    const taken = await tx.user.findFirst({
      where: email ? { email } : { username },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException(
        email
          ? 'This email already has an account.'
          : 'This username is taken.',
      );
    }
    return tx.user.create({
      data: {
        academyId: login.academyId,
        role: login.role,
        email,
        username,
        firstName: login.firstName,
        lastName: login.lastName,
        passwordHash: await bcrypt.hash(login.password, 10),
      },
      select: { id: true },
    });
  }

  /** New password; signs the user out everywhere. */
  async setPassword(userId: string, password: string) {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: await bcrypt.hash(password, 10) },
      }),
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
    ]);
  }

  /** Deletes the login; the profile stays (its userId is set to null). */
  async remove(userId: string) {
    await this.prisma.user.delete({ where: { id: userId } });
  }

  /** Archived profiles can't sign in; restoring them re-enables the login. */
  async setActive(tx: Tx, userId: string | null, isActive: boolean) {
    if (!userId) return;
    await tx.user.update({ where: { id: userId }, data: { isActive } });
    if (!isActive) await tx.refreshToken.deleteMany({ where: { userId } });
  }

  /** Keep the login's display name in step with its profile. */
  async syncName(
    tx: Tx,
    userId: string | null,
    firstName: string,
    lastName: string,
  ) {
    if (!userId) return;
    await tx.user.update({
      where: { id: userId },
      data: { firstName, lastName },
    });
  }
}
