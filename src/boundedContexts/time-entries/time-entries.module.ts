import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TimeEntryOrmEntity } from './infrastructure/persistence/entities/time-entry.orm-entity';
import { TimeEntryTypeOrmAdapter } from './infrastructure/persistence/adapters/time-entry.repository.adapter';
import { TimeEntryUseCases } from './application/use-cases/time-entry.use-cases';
import { TimeEntriesController } from './infrastructure/controllers/time-entries.controller';
import { TIME_ENTRY_PERSISTENCE_PORT } from './domain/ports/time-entry.persistence.port';
import { TimeEntryValidationService } from './application/services/time-entry-validation.service';
import { VacationsModule } from '../vacations/vacations.module';
import { SchedulesModule } from '../schedules/schedules.module';
import { EmployeesModule } from '../employees/employees.module';

/**
 * TimeEntries Bounded Context Module
 * Handles time tracking and time entries for projects.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([TimeEntryOrmEntity]),
    forwardRef(() => VacationsModule),
    forwardRef(() => SchedulesModule),
    forwardRef(() => EmployeesModule),
  ],
  controllers: [TimeEntriesController],
  providers: [
    TimeEntryUseCases,
    TimeEntryValidationService,
    { provide: TIME_ENTRY_PERSISTENCE_PORT, useClass: TimeEntryTypeOrmAdapter },
  ],
  exports: [TIME_ENTRY_PERSISTENCE_PORT],
})
export class TimeEntriesModule {}
