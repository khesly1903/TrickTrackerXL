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
import { InstructorsService } from './instructors.service';
import {
  CreateInstructorDto,
  ListInstructorsQueryDto,
  UpdateInstructorDto,
} from './dto/instructor.dto';
import {
  CreateInstructorLoginDto,
  ResetPasswordDto,
} from '../portal-logins/dto/portal-login.dto';
import { CurrentAcademy } from '../auth/decorators/current-academy.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('instructors')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('instructors')
export class InstructorsController {
  constructor(private readonly instructors: InstructorsService) {}

  @Get()
  list(
    @CurrentAcademy() academyId: string,
    @Query() query: ListInstructorsQueryDto,
  ) {
    return this.instructors.list(academyId, query);
  }

  @Get(':id')
  get(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.instructors.get(academyId, id);
  }

  @Post()
  create(
    @CurrentAcademy() academyId: string,
    @Body() dto: CreateInstructorDto,
  ) {
    return this.instructors.create(academyId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit profile, or archive / restore via isActive' })
  update(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInstructorDto,
  ) {
    return this.instructors.update(academyId, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete an instructor with no classes (else 409: archive)',
  })
  remove(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.instructors.remove(academyId, id);
  }

  @Post(':id/login')
  @ApiOperation({
    summary: 'Create the instructor-portal login (email + password)',
  })
  createLogin(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateInstructorLoginDto,
  ) {
    return this.instructors.createLogin(academyId, id, dto);
  }

  @Patch(':id/login')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set a new password (signs the instructor out everywhere)',
  })
  resetPassword(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
  ) {
    return this.instructors.resetPassword(academyId, id, dto.password);
  }

  @Delete(':id/login')
  @ApiOperation({
    summary: 'Remove the portal login (the instructor profile stays)',
  })
  removeLogin(
    @CurrentAcademy() academyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.instructors.removeLogin(academyId, id);
  }
}
