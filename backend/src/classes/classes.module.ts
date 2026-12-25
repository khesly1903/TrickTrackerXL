import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { BadgesModule } from '../badges/badges.module';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
import { TrackerStatsService } from './tracker-stats.service';

@Module({
  imports: [DatabaseModule, BadgesModule],
  controllers: [ClassesController],
  providers: [ClassesService, TrackerStatsService],
  exports: [ClassesService],
})
export class ClassesModule {}
