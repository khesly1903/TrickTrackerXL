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
import { StudentsService } from './students.service';
import {
  CreateStudentDto,
  ListStudentsQueryDto,
  UpdateStudentDto,
} from './dto/student.dto';
import {
  CreateStudentLoginDto,
  ResetPasswordDto,
} from '../portal-logins/dto/portal-login.dto';
import { CurrentAcademy } from '../auth/decorators/current-academy.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('students')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('students')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get()
  list(
    @CurrentAcademy() academyId: string,
    @Query() query: ListStudentsQueryDto,
  ) {
    return this.students.list(academyId, query);
  }

  @Get(':id')
  get(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.get(academyId, id);
  }

  @Post()
  create(@CurrentAcademy() academyId: string, @Body() dto: CreateStudentDto) {
    return this.students.create(academyId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit profile, or archive / restore via isActive' })
  update(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.students.update(academyId, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a student who was never enrolled (else 409: archive)',
  })
  remove(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.remove(academyId, id);
  }

  @Post(':id/login')
  @ApiOperation({
    summary: 'Create the student-portal login (username + password)',
  })
  createLogin(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateStudentLoginDto,
  ) {
    return this.students.createLogin(academyId, id, dto);
  }

  @Patch(':id/login')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set a new password (signs the student out everywhere)',
  })
  resetPassword(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
  ) {
    return this.students.resetPassword(academyId, id, dto.password);
  }

  @Delete(':id/login')
  @ApiOperation({
    summary: 'Remove the portal login (the student profile stays)',
  })
  removeLogin(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.students.removeLogin(academyId, id);
  }
}
