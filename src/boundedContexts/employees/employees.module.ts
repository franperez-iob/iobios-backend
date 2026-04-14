import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeOrmEntity } from './infrastructure/persistence/entities/employee.orm-entity';
import { EmployeeTypeOrmAdapter } from './infrastructure/persistence/adapters/employee.repository.adapter';
import { EmployeeUseCases } from './application/use-cases/employee.use-cases';
import { EmployeesController } from './infrastructure/controllers/employees.controller';
import { TeamController } from './infrastructure/controllers/team.controller';
import { EMPLOYEE_PERSISTENCE_PORT } from './domain/ports/employee.persistence.port';
import { EmployeeStatusService } from './application/services/employee-status.service';
import { EmployeeVisibilityService } from './domain/services/employee-visibility.service';
import { SchedulesModule } from '../schedules/schedules.module';
import { TimeEntriesModule } from '../time-entries/time-entries.module';
import { VacationsModule } from '../vacations/vacations.module';

/**
 * Employees Bounded Context Module
 * Handles employee management, roles, and access control.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([EmployeeOrmEntity]),
    forwardRef(() => SchedulesModule),
    forwardRef(() => TimeEntriesModule),
    forwardRef(() => VacationsModule),
  ],
  controllers: [EmployeesController, TeamController],
  providers: [
    EmployeeUseCases,
    EmployeeStatusService,
    EmployeeVisibilityService,
    // Port → Adapter (Hexagonal Architecture)
    { provide: EMPLOYEE_PERSISTENCE_PORT, useClass: EmployeeTypeOrmAdapter },
  ],
  exports: [
    EMPLOYEE_PERSISTENCE_PORT,
    EmployeeStatusService,
    EmployeeVisibilityService,
  ],
})
export class EmployeesModule {}
