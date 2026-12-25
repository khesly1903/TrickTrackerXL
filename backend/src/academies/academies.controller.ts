import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AcademiesService } from './academies.service';
import { UpdateAcademyDto } from './dto/update-academy.dto';
import { CurrentAcademy } from '../auth/decorators/current-academy.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('academies')
@ApiBearerAuth()
@Controller('academies')
export class AcademiesController {
  constructor(private readonly academiesService: AcademiesService) {}

  @Get('me')
  @ApiOperation({ summary: "The signed-in user's academy" })
  getMine(@CurrentAcademy() academyId: string) {
    return this.academiesService.getMine(academyId);
  }

  @Patch('me')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update academy name, timezone or logo (admin)' })
  updateMine(
    @CurrentAcademy() academyId: string,
    @Body() dto: UpdateAcademyDto,
  ) {
    return this.academiesService.updateMine(academyId, dto);
  }
}
