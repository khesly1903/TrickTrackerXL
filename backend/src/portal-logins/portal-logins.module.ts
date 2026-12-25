import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PortalLoginsService } from './portal-logins.service';

@Module({
  imports: [DatabaseModule],
  providers: [PortalLoginsService],
  exports: [PortalLoginsService],
})
export class PortalLoginsModule {}
