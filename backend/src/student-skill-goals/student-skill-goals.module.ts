import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { StudentSkillGoalsController } from './student-skill-goals.controller';
import { StudentSkillGoalsService } from './student-skill-goals.service';

@Module({
  imports: [DatabaseModule],
  controllers: [StudentSkillGoalsController],
  providers: [StudentSkillGoalsService],
  exports: [StudentSkillGoalsService],
})
export class StudentSkillGoalsModule {}
