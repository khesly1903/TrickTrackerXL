import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PortalLoginsModule } from '../portal-logins/portal-logins.module';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({
  imports: [DatabaseModule, PortalLoginsModule],
  controllers: [StudentsController],
  providers: [StudentsService],
  exports: [StudentsService],
})
export class StudentsModule {}
