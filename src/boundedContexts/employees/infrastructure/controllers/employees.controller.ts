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
import {
  ApiBearerAuth,
  ApiTags,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { EmployeeUseCases } from '../../application/use-cases/employee.use-cases';
import { CreateEmployeeDto } from '../../application/dtos/create-employee.dto';
import { UpdateEmployeeDto } from '../../application/dtos/update-employee.dto';
import { EmployeeWithStatusDto } from '../../application/dtos/employee-with-status.dto';
import { JwtAuthGuard } from '../../../auth/infrastructure/adapters/jwt-auth.guard';
import { RolesGuard } from '../../../auth/infrastructure/adapters/roles.guard';
import { Roles } from '../../../auth/infrastructure/adapters/roles.decorator';
import { CurrentUser } from '../../../auth/infrastructure/adapters/current-user.decorator';
import { EmployeeRole } from '../../domain/entities/employee.entity';

@ApiTags('employees')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private readonly useCases: EmployeeUseCases) {}

  @ApiOperation({
    summary: 'Get all employees visible to the user (with today status)',
  })
  @ApiOkResponse({ type: [EmployeeWithStatusDto] })
  @Get()
  findAll(
    @CurrentUser('id') requesterId: string,
    @CurrentUser('role') requesterRole: EmployeeRole,
  ) {
    return this.useCases.findAll(requesterId, requesterRole);
  }

  @ApiOperation({ summary: 'Get a single employee by ID (with today status)' })
  @ApiOkResponse({ type: EmployeeWithStatusDto })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.useCases.findById(id);
  }

  @Roles(EmployeeRole.ADMIN)
  @Post()
  create(@Body() dto: CreateEmployeeDto) {
    return this.useCases.create(dto);
  }

  @Roles(EmployeeRole.ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateEmployeeDto) {
    return this.useCases.update(id, dto);
  }

  @Roles(EmployeeRole.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.useCases.delete(id);
  }
}
