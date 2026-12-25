import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { BadgesModule } from '../badges/badges.module';
import { StudentSkillGoalsModule } from '../student-skill-goals/student-skill-goals.module';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

@Module({
  imports: [DatabaseModule, BadgesModule, StudentSkillGoalsModule],
  controllers: [PortalController],
  providers: [PortalService],
})
export class PortalModule {}
