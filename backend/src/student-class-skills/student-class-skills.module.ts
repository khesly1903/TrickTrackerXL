import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { BadgesModule } from '../badges/badges.module';
import { StudentClassSkillsController } from './student-class-skills.controller';
import { StudentClassSkillsService } from './student-class-skills.service';

@Module({
  imports: [DatabaseModule, BadgesModule],
  controllers: [StudentClassSkillsController],
  providers: [StudentClassSkillsService],
  exports: [StudentClassSkillsService],
})
export class StudentClassSkillsModule {}
