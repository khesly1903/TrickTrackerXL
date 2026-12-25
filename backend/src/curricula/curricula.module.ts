import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import {
  ClassCurriculumController,
  CurriculaController,
} from './curricula.controller';
import { CurriculaService } from './curricula.service';

@Module({
  imports: [DatabaseModule],
  controllers: [CurriculaController, ClassCurriculumController],
  providers: [CurriculaService],
  exports: [CurriculaService],
})
export class CurriculaModule {}
