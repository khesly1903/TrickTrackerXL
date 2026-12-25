import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PortalLoginsModule } from '../portal-logins/portal-logins.module';
import { InstructorsController } from './instructors.controller';
import { InstructorsService } from './instructors.service';

@Module({
  imports: [DatabaseModule, PortalLoginsModule],
  controllers: [InstructorsController],
  providers: [InstructorsService],
  exports: [InstructorsService],
})
export class InstructorsModule {}
