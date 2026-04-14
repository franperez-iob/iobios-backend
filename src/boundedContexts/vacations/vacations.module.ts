import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VacationOrmEntity } from './infrastructure/persistence/entities/vacation.orm-entity';
import { VacationTypeOrmAdapter } from './infrastructure/persistence/adapters/vacation.repository.adapter';
import { VacationUseCases } from './application/use-cases/vacation.use-cases';
import { VacationsController } from './infrastructure/controllers/vacations.controller';
import { VACATION_PERSISTENCE_PORT } from './domain/ports/vacation.persistence.port';
import { EmployeesModule } from '../employees/employees.module';
import { ProjectsModule } from '../projects/projects.module';
import { NotificationsModule } from '../notifications/notifications.module';

/**
 * Vacations Bounded Context Module
 * Handles vacation requests, approvals, and validation.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([VacationOrmEntity]),
    forwardRef(() => EmployeesModule),
    ProjectsModule,
    NotificationsModule,
  ],
  controllers: [VacationsController],
  providers: [
    VacationUseCases,
    { provide: VACATION_PERSISTENCE_PORT, useClass: VacationTypeOrmAdapter },
  ],
  exports: [VACATION_PERSISTENCE_PORT],
})
export class VacationsModule {}
