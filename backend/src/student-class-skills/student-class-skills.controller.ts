import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { StudentClassSkillsService } from './student-class-skills.service';
import { UpdateStudentClassSkillDto } from './dto/update-student-class-skill.dto';
import { BadgeCheckDto } from './dto/badge-check.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';

// Admins track every class; instructors the classes they teach (enforced in the service).
@ApiTags('student-class-skills')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.INSTRUCTOR)
@Controller('student-class-skills')
export class StudentClassSkillsController {
  constructor(private readonly skills: StudentClassSkillsService) {}

  @ApiOperation({
    summary: 'Re-sync: add missing live curriculum items to an enrollment',
  })
  @Post('populate/:studentClassId')
  populate(
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.skills.populateForEnrollment(studentClassId, user);
  }

  @ApiOperation({
    summary:
      "Evaluate badges for the enrollment's student now and return awards earned since `since`",
  })
  @Post('badge-check')
  @HttpCode(HttpStatus.OK)
  badgeCheck(@Body() dto: BadgeCheckDto, @CurrentUser() user: AuthUser) {
    return this.skills.badgeCheck(
      dto.studentClassId,
      new Date(dto.since),
      user,
    );
  }

  @ApiOperation({ summary: 'All skills and their status for an enrollment' })
  @Get('enrollment/:studentClassId')
  findAllByEnrollment(
    @Param('studentClassId', ParseUUIDPipe) studentClassId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.skills.findAllByEnrollment(studentClassId, user);
  }

  @ApiOperation({
    summary: 'Update status / note / measurement (always writes history)',
  })
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentClassSkillDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.skills.update(id, dto, user);
  }

  @ApiOperation({ summary: 'Full update history of a progress row' })
  @Get(':id/history')
  findHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.skills.findHistory(id, user);
  }
}
