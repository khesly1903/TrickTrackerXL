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
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurriculaService } from './curricula.service';
import {
  AddCurriculumSkillsDto,
  CreateCurriculumDto,
  CreateCurriculumStageDto,
  ReorderDto,
  SetClassCurriculumDto,
  UpdateCurriculumDto,
  UpdateCurriculumSkillDto,
  UpdateCurriculumStageDto,
} from './dto/curriculum.dto';
import { CurrentAcademy } from '../auth/decorators/current-academy.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('curricula')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.INSTRUCTOR)
@Controller('curricula')
export class CurriculaController {
  constructor(private readonly service: CurriculaService) {}

  @ApiOperation({ summary: 'List curricula with their stage/skill tree' })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  @ApiOkResponse({ description: 'Curricula with counts and linked classes.' })
  @Get()
  findAll(
    @CurrentAcademy() academyId: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.service.findAll(academyId, includeInactive === 'true');
  }

  @ApiOperation({
    summary:
      'Every live skill/trick in the academy with its curriculum and stage (for add-item suggestions)',
  })
  @ApiOkResponse({ description: 'Items, curriculum and stage order.' })
  @Get('item-library')
  itemLibrary(@CurrentAcademy() academyId: string) {
    return this.service.itemLibrary(academyId);
  }

  @ApiOperation({ summary: 'Get a curriculum with its stage/skill tree' })
  @ApiOkResponse({ description: 'Curriculum.' })
  @ApiNotFoundResponse({ description: 'Curriculum not found.' })
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.findOne(id, academyId);
  }

  @ApiOperation({ summary: 'Create a curriculum' })
  @ApiCreatedResponse({ description: 'Curriculum created.' })
  @ApiConflictResponse({ description: 'Name already used.' })
  @Roles(Role.ADMIN)
  @Post()
  create(
    @Body() dto: CreateCurriculumDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.create(dto, academyId);
  }

  @ApiOperation({ summary: 'Rename / describe / (de)activate a curriculum' })
  @ApiOkResponse({ description: 'Curriculum updated.' })
  @Roles(Role.ADMIN)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCurriculumDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.update(id, dto, academyId);
  }

  @ApiOperation({ summary: 'Delete a curriculum not linked to any class' })
  @ApiNoContentResponse({ description: 'Curriculum deleted.' })
  @ApiConflictResponse({ description: 'Still linked to classes.' })
  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAcademy() academyId: string,
  ) {
    await this.service.remove(id, academyId);
  }

  // ─── Stages ───────────────────────────────────────────────────────────────

  @ApiOperation({ summary: 'Add a stage (appended last)' })
  @ApiCreatedResponse({ description: 'Returns the updated curriculum.' })
  @Roles(Role.ADMIN)
  @Post(':id/stages')
  addStage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCurriculumStageDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.addStage(id, dto, academyId);
  }

  @ApiOperation({ summary: 'Reorder stages' })
  @ApiOkResponse({ description: 'Returns the updated curriculum.' })
  @Roles(Role.ADMIN)
  @Put(':id/stages/order')
  reorderStages(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.reorderStages(id, dto.ids, academyId);
  }

  @ApiOperation({ summary: 'Update a stage' })
  @ApiOkResponse({ description: 'Returns the updated curriculum.' })
  @Roles(Role.ADMIN)
  @Patch('stages/:stageId')
  updateStage(
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Body() dto: UpdateCurriculumStageDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.updateStage(stageId, dto, academyId);
  }

  @ApiOperation({ summary: 'Student records affected by removing a stage' })
  @ApiOkResponse({ description: '{ studentRecordCount, progressCount }' })
  @Get('stages/:stageId/impact')
  stageImpact(
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.stageImpact(stageId, academyId);
  }

  @ApiOperation({
    summary: 'Remove a stage (archived when students have progress on it)',
  })
  @ApiOkResponse({ description: '{ archived, curriculum }' })
  @Roles(Role.ADMIN)
  @Delete('stages/:stageId')
  removeStage(
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.removeStage(stageId, academyId);
  }

  // ─── Skills ───────────────────────────────────────────────────────────────

  @ApiOperation({
    summary: 'Add skills/tricks to a stage (propagated to linked classes)',
  })
  @ApiCreatedResponse({
    description:
      '{ addedCount, skippedCount, propagatedToEnrollments, curriculum }',
  })
  @Roles(Role.ADMIN)
  @Post('stages/:stageId/skills')
  addSkills(
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Body() dto: AddCurriculumSkillsDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.addSkills(stageId, dto.skills, academyId);
  }

  @ApiOperation({ summary: 'Reorder skills/tricks inside a stage' })
  @ApiOkResponse({ description: 'Returns the updated curriculum.' })
  @Roles(Role.ADMIN)
  @Put('stages/:stageId/skills/order')
  reorderSkills(
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Body() dto: ReorderDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.reorderSkills(stageId, dto.ids, academyId);
  }

  @ApiOperation({ summary: 'Update a skill/trick' })
  @ApiOkResponse({ description: 'Returns the updated curriculum.' })
  @Roles(Role.ADMIN)
  @Patch('skills/:skillId')
  updateSkill(
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body() dto: UpdateCurriculumSkillDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.updateSkill(skillId, dto, academyId);
  }

  @ApiOperation({ summary: 'Student records affected by removing a skill' })
  @ApiOkResponse({ description: '{ studentRecordCount, progressCount }' })
  @Get('skills/:skillId/impact')
  skillImpact(
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.skillImpact(skillId, academyId);
  }

  @ApiOperation({
    summary: 'Remove a skill (archived when students have progress on it)',
  })
  @ApiOkResponse({ description: '{ archived, curriculum }' })
  @Roles(Role.ADMIN)
  @Delete('skills/:skillId')
  removeSkill(
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.removeSkill(skillId, academyId);
  }
}

@ApiTags('curricula')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('classes/:classId')
export class ClassCurriculumController {
  constructor(private readonly service: CurriculaService) {}

  @ApiOperation({
    summary: 'What changing this class curriculum would delete',
  })
  @ApiOkResponse({
    description:
      '{ curriculumId, activeEnrollmentCount, progressCount, studentsWithProgress }',
  })
  @Get('curriculum-impact')
  impact(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.classCurriculumImpact(classId, academyId);
  }

  @ApiOperation({
    summary:
      'Link a curriculum to a class. Replacing an existing one deletes all skill progress of the class.',
  })
  @ApiOkResponse({ description: '{ wipedRows }' })
  @Roles(Role.ADMIN)
  @Patch('curriculum')
  setCurriculum(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Body() dto: SetClassCurriculumDto,
    @CurrentAcademy() academyId: string,
  ) {
    return this.service.setClassCurriculum(
      classId,
      dto.curriculumId,
      academyId,
    );
  }
}
