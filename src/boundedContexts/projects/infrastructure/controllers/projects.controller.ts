import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProjectUseCases } from '../../application/use-cases/project.use-cases';
import {
  CreateProjectDto,
  SetProjectMembersDto,
  UpdateProjectDto,
} from '../../application/dtos/create-project.dto';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import { Roles } from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly useCases: ProjectUseCases) {}

  @Get()
  findAll(
    @CurrentUser('id') requesterId: string,
    @CurrentUser('role') requesterRole: EmployeeRole,
  ) {
    return this.useCases.findAll(requesterId, requesterRole);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser('id') requesterId: string,
    @CurrentUser('role') requesterRole: EmployeeRole,
  ) {
    return this.useCases.findById(id, requesterId, requesterRole);
  }

  @Roles(EmployeeRole.ADMIN)
  @Post()
  create(@Body() dto: CreateProjectDto) {
    return this.useCases.create(dto);
  }

  @Roles(EmployeeRole.ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.useCases.update(id, dto);
  }

  @Roles(EmployeeRole.ADMIN)
  @Put(':id/members')
  setMembers(@Param('id') id: string, @Body() dto: SetProjectMembersDto) {
    return this.useCases.setMembers(id, dto);
  }

  @Get(':id/members')
  getMembers(
    @Param('id') id: string,
    @CurrentUser('id') requesterId: string,
    @CurrentUser('role') requesterRole: EmployeeRole,
  ) {
    return this.useCases.getMembers(id, requesterId, requesterRole);
  }

  @Roles(EmployeeRole.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.useCases.delete(id);
  }
}
