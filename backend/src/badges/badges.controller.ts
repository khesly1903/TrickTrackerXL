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
import { BadgesService } from './badges.service';
import {
  CreateBadgeDto,
  CreateBadgeImageDto,
  ManualAwardDto,
  UpdateBadgeDto,
} from './dto/badge.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { Roles } from '../auth/decorators/roles.decorator';

// Ported from squadXL (keep in sync). Admin only; no monthly evaluation route.
// The tracker's "earned" check is POST /student-class-skills/badge-check.
@ApiTags('badges')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('badges')
export class BadgesController {
  constructor(private readonly service: BadgesService) {}

  @ApiOperation({
    summary: 'List badge definitions with goals and award counts',
  })
  @ApiOkResponse({ description: 'Badge definitions.' })
  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.service.findAll(user.academyId!);
  }

  @ApiOperation({ summary: 'Uploaded badge artwork, newest first' })
  @ApiOkResponse({ description: 'Images with how many badges use each.' })
  @Get('images')
  findImages(@CurrentUser() user: AuthUser) {
    return this.service.findImages(user.academyId!);
  }

  @ApiOperation({ summary: 'Add artwork to the upload library (deduplicated)' })
  @ApiCreatedResponse({ description: 'Image.' })
  @Post('images')
  addImage(@Body() dto: CreateBadgeImageDto, @CurrentUser() user: AuthUser) {
    return this.service.addImage(dto.imageData, user.academyId!);
  }

  @ApiOperation({
    summary: 'Remove artwork from the library (badges using it keep it)',
  })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiNotFoundResponse({ description: 'Not found.' })
  @Delete('images/:imageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeImage(
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.service.removeImage(imageId, user.academyId!);
  }

  @ApiOperation({ summary: 'List awarded badges' })
  @ApiQuery({ name: 'studentId', required: false })
  @ApiQuery({ name: 'definitionId', required: false })
  @ApiQuery({ name: 'includeRevoked', required: false, type: Boolean })
  @ApiOkResponse({ description: 'Awards, newest first (max 500).' })
  @Get('awards')
  findAwards(
    @CurrentUser() user: AuthUser,
    @Query('studentId') studentId?: string,
    @Query('definitionId') definitionId?: string,
    @Query('includeRevoked') includeRevoked?: string,
  ) {
    return this.service.findAwards(user.academyId!, {
      studentId,
      definitionId,
      includeRevoked: includeRevoked === 'true',
    });
  }

  @ApiOperation({ summary: 'Printable certificate data for an award' })
  @ApiOkResponse({ description: '{ award, recipientName, academy }' })
  @ApiNotFoundResponse({ description: 'Award not found or revoked.' })
  @Get('awards/:awardId/certificate')
  certificate(
    @Param('awardId', ParseUUIDPipe) awardId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.getCertificate(awardId, user.academyId!, null);
  }

  @ApiOperation({ summary: 'Get a badge definition' })
  @ApiNotFoundResponse({ description: 'Badge not found.' })
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.findOne(id, user.academyId!);
  }

  @ApiOperation({
    summary: 'Create a badge (awarded from now on — no retroactive evaluation)',
  })
  @ApiCreatedResponse({ description: 'Badge created.' })
  @Post()
  create(@Body() dto: CreateBadgeDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user.academyId!);
  }

  @ApiOperation({ summary: 'Update a badge (goals are replaced when sent)' })
  @ApiOkResponse({ description: 'Badge updated.' })
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBadgeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.update(id, dto, user.academyId!);
  }

  @ApiOperation({ summary: 'Delete a badge that was never awarded' })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiConflictResponse({ description: 'Already awarded — deactivate instead.' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.service.remove(id, user.academyId!);
  }

  @ApiOperation({ summary: 'Award a badge by hand (or restore a revoked one)' })
  @ApiCreatedResponse({ description: 'Award.' })
  @ApiConflictResponse({ description: 'Already awarded.' })
  @Post(':id/awards')
  award(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ManualAwardDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.awardManually(id, dto, user);
  }

  @ApiOperation({
    summary: 'Revoke an award (kept, so it is never auto-awarded again)',
  })
  @ApiOkResponse({ description: 'Award.' })
  @Patch('awards/:awardId/revoke')
  revoke(
    @Param('awardId', ParseUUIDPipe) awardId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.setRevoked(awardId, true, user);
  }

  @ApiOperation({ summary: 'Restore a revoked award' })
  @ApiOkResponse({ description: 'Award.' })
  @Patch('awards/:awardId/restore')
  restore(
    @Param('awardId', ParseUUIDPipe) awardId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.setRevoked(awardId, false, user);
  }
}
