import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AcademiesController } from './academies.controller';
import { AcademiesService } from './academies.service';

@Module({
  imports: [DatabaseModule],
  controllers: [AcademiesController],
  providers: [AcademiesService],
})
export class AcademiesModule {}
