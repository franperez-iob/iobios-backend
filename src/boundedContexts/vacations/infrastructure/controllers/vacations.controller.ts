import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { VacationUseCases } from '../../application/use-cases/vacation.use-cases';
import {
  CreateVacationDto,
  ReviewVacationDto,
} from '../../application/dtos/vacation.dto';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import { Roles } from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

@ApiTags('vacations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('vacations')
export class VacationsController {
  constructor(private readonly useCases: VacationUseCases) {}

  @Get('me')
  getMyVacations(@CurrentUser('id') userId: string) {
    return this.useCases.findByEmployee(userId);
  }

  @Get('me/quota')
  getMyQuota(@CurrentUser('id') userId: string) {
    return this.useCases.getQuotaInfo(userId);
  }

  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Get('employee/:id')
  getByEmployee(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.findByEmployeeWithPermission(id, userId, role);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateVacationDto) {
    return this.useCases.create(userId, dto);
  }

  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Get()
  findAll(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.findAll(userId, role);
  }

  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Get('pending')
  findPending(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: EmployeeRole,
  ) {
    return this.useCases.findPending(userId, role);
  }

  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Patch(':id/review')
  review(
    @Param('id') id: string,
    @CurrentUser('id') reviewerId: string,
    @CurrentUser('role') reviewerRole: EmployeeRole,
    @Body() dto: ReviewVacationDto,
  ) {
    return this.useCases.review(id, reviewerId, reviewerRole, dto);
  }

  @Patch(':id/request-deletion')
  requestDeletion(
    @Param('id') id: string,
    @CurrentUser('id') requesterId: string,
    @Body() dto?: { deletionRequestNotes?: string; deletionDate?: string },
  ) {
    return this.useCases.requestDeletion(
      id,
      requesterId,
      dto?.deletionRequestNotes,
      dto?.deletionDate,
    );
  }

  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Patch(':id/approve-deletion')
  approveDeletion(
    @Param('id') id: string,
    @CurrentUser('id') approverId: string,
    @CurrentUser('role') approverRole: EmployeeRole,
  ) {
    return this.useCases.approveDeletion(id, approverId, approverRole);
  }

  @Roles(EmployeeRole.ADMIN, EmployeeRole.EMPLOYEE)
  @Patch(':id/reject-deletion')
  rejectDeletion(
    @Param('id') id: string,
    @CurrentUser('id') rejectorId: string,
    @CurrentUser('role') rejectorRole: EmployeeRole,
  ) {
    return this.useCases.rejectDeletion(id, rejectorId, rejectorRole);
  }

  @Patch(':id/cancel')
  cancelRequest(
    @Param('id') id: string,
    @CurrentUser('id') employeeId: string,
  ) {
    return this.useCases.cancelRequest(id, employeeId);
  }

  @Patch(':id/cancel-deletion-request')
  cancelDeletionRequest(
    @Param('id') id: string,
    @CurrentUser('id') employeeId: string,
  ) {
    return this.useCases.cancelDeletionRequest(id, employeeId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.useCases.delete(id);
  }
}
