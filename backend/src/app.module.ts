import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { AcademiesModule } from './academies/academies.module';
import { ClassesModule } from './classes/classes.module';
import { StudentsModule } from './students/students.module';
import { InstructorsModule } from './instructors/instructors.module';
import { CurriculaModule } from './curricula/curricula.module';
import { StudentClassSkillsModule } from './student-class-skills/student-class-skills.module';
import { StudentSkillGoalsModule } from './student-skill-goals/student-skill-goals.module';
import { BadgesModule } from './badges/badges.module';
import { PortalModule } from './portal/portal.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { AcademyGuard } from './auth/guards/academy.guard';
import { RolesGuard } from './auth/guards/roles.guard';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    DatabaseModule,
    AuthModule,
    AcademiesModule,
    ClassesModule,
    StudentsModule,
    InstructorsModule,
    CurriculaModule,
    StudentClassSkillsModule,
    StudentSkillGoalsModule,
    BadgesModule,
    PortalModule,
  ],
  controllers: [AppController],
  providers: [
    // Order matters: authenticate → check user/academy still active → role.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AcademyGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
