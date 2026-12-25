import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { StudentSkillGoalsService } from './student-skill-goals.service';
import { AssignClassGoalsDto, AssignGoalsDto } from './dto/assign-goals.dto';

// Admins plan for every class; instructors for the classes they teach.
@ApiTags('student-skill-goals')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.INSTRUCTOR)
@Controller('student-skill-goals')
export class StudentSkillGoalsController {
  constructor(private readonly goals: StudentSkillGoalsService) {}

  @ApiOperation({
    summary: "An enrollment's monthly plan: goals, month history and summary",
  })
  @Get('enrollment/:studentClassId')
  getMonth(
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
    @Query('month') month: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.goals.getMonth(studentClassId, user, month);
  }

  @ApiOperation({
    summary: 'Per-month goal/progress overview for an enrollment',
  })
  @Get('enrollment/:studentClassId/overview')
  getOverview(
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.goals.getOverview(studentClassId, user);
  }

  @ApiOperation({ summary: 'Assign skills/tricks as goals for a month' })
  @Post('enrollment/:studentClassId')
  assign(
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
    @Body() dto: AssignGoalsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.goals.assign(studentClassId, user, dto.monthKey, dto.skillIds);
  }

  @ApiOperation({
    summary: "Each active student's goals for a month in a class",
  })
  @Get('class/:classId')
  classMonth(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query('month') month: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.goals.classMonth(classId, user, month);
  }

  @ApiOperation({ summary: 'Assign the same goals to every active student' })
  @Post('class/:classId')
  assignToClass(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Body() dto: AssignClassGoalsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.goals.assignToClass(
      classId,
      user,
      dto.monthKey,
      dto.curriculumSkillIds,
    );
  }

  @ApiOperation({ summary: 'Remove a goal (kept in the month history)' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.goals.remove(id, user);
  }
}
