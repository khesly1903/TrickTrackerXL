import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { StudentSkillGoalsService } from '../student-skill-goals/student-skill-goals.service';
import { PortalService } from './portal.service';

// Student portal: read-only, always the caller's own data.
@ApiTags('portal')
@ApiBearerAuth()
@Roles(Role.STUDENT)
@Controller('portal')
export class PortalController {
  constructor(
    private readonly portal: PortalService,
    private readonly goals: StudentSkillGoalsService,
  ) {}

  @Get('student/me')
  @ApiOperation({ summary: 'My classes with curriculum and skill progress' })
  me(@CurrentUser() user: AuthUser) {
    return this.portal.getStudentPortal(user);
  }

  @Get('skills/:skillId/history')
  @ApiOperation({ summary: 'Change history of one of my skills' })
  skillHistory(
    @CurrentUser() user: AuthUser,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ) {
    return this.portal.getMySkillHistory(user, skillId);
  }

  @Get('me/badges')
  @ApiOperation({ summary: 'My badges and certificates' })
  myBadges(@CurrentUser() user: AuthUser) {
    return this.portal.getMyBadges(user);
  }

  @Get('badges/:awardId/certificate')
  @ApiOperation({ summary: 'Printable certificate of one of my awards' })
  certificate(
    @CurrentUser() user: AuthUser,
    @Param('awardId', ParseUUIDPipe) awardId: string,
  ) {
    return this.portal.getMyCertificate(user, awardId);
  }

  // Monthly goals: the goals service checks the enrollment is the caller's own.
  @Get('skill-goals/enrollment/:studentClassId')
  @ApiOperation({ summary: 'My monthly plan + history for a class' })
  goalMonth(
    @CurrentUser() user: AuthUser,
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
    @Query('month') month: string,
  ) {
    return this.goals.getMonth(studentClassId, user, month);
  }

  @Get('skill-goals/enrollment/:studentClassId/overview')
  @ApiOperation({ summary: 'My per-month goal overview for a class' })
  goalOverview(
    @CurrentUser() user: AuthUser,
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
  ) {
    return this.goals.getOverview(studentClassId, user);
  }
}
