import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { ClassesService } from './classes.service';
import { TrackerStatsService } from './tracker-stats.service';
import {
  CreateClassDto,
  EnrollStudentsDto,
  ListClassesQueryDto,
  UpdateClassDto,
} from './dto/class.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentAcademy } from '../auth/decorators/current-academy.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

@ApiTags('classes')
@ApiBearerAuth()
@Controller('classes')
export class ClassesController {
  constructor(
    private readonly classes: ClassesService,
    private readonly trackerStats: TrackerStatsService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  @ApiOperation({ summary: 'All classes (admin) or my classes (instructor)' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListClassesQueryDto) {
    return this.classes.list(user, query);
  }

  // Must stay above ':id'.
  @Get('tracker-stats')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  @ApiOperation({
    summary: 'Per-class skill / trick mastery rates + curriculum size',
  })
  classTrackerStats(@CurrentUser() user: AuthUser) {
    return this.trackerStats.classStats(user);
  }

  @Get(':id/tracker-stats/students')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  @ApiOperation({ summary: 'Per-student progress in a class (tracker list)' })
  studentTrackerStats(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trackerStats.studentStats(user, id);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.INSTRUCTOR)
  @ApiOperation({ summary: 'Class with instructors and enrolled students' })
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.classes.get(user, id);
  }

  @Post()
  @Roles(Role.ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateClassDto) {
    return this.classes.create(user, dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Edit, set instructors, or archive / restore via isActive',
  })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassDto,
  ) {
    return this.classes.update(user, id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a class that never had students (else 409: archive)',
  })
  remove(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.classes.remove(academyId, id);
  }

  @Post(':id/students')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Enroll students (re-enrolling restores their progress)',
  })
  enroll(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnrollStudentsDto,
  ) {
    return this.classes.enroll(user, id, dto.studentIds);
  }

  @Delete(':id/students/:studentId')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a student from the class (progress is kept)',
  })
  unenroll(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.classes.unenroll(academyId, id, studentId);
  }
}
