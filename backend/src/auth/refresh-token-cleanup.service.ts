import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DatabaseService } from '../database/database.service';

/**
 * Purges expired refresh-token sessions. Live sessions are also cleaned per-user
 * on each token issue; this catches rows for users who never log in again.
 */
@Injectable()
export class RefreshTokenCleanupService implements OnModuleInit {
  private readonly logger = new Logger(RefreshTokenCleanupService.name);

  constructor(private readonly prisma: DatabaseService) {}

  onModuleInit() {
    void this.purge();
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async purge(): Promise<void> {
    try {
      const result = await this.prisma.refreshToken.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });
      if (result.count > 0) {
        this.logger.log(
          `Purged ${result.count} expired refresh-token session(s).`,
        );
      }
    } catch (err) {
      this.logger.warn(`Refresh-token purge failed: ${(err as Error).message}`);
    }
  }
}
