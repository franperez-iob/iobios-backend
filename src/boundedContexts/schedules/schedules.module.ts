import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleOrmEntity } from './infrastructure/persistence/entities/schedule.orm-entity';
import { ScheduleTypeOrmAdapter } from './infrastructure/persistence/adapters/schedule.repository.adapter';
import { ScheduleUseCases } from './application/use-cases/schedule.use-cases';
import { SchedulesController } from './infrastructure/controllers/schedules.controller';
import { SCHEDULE_PERSISTENCE_PORT } from './domain/ports/schedule.persistence.port';
import { VacationsModule } from '../vacations/vacations.module';

/**
 * Schedules Bounded Context Module
 * Handles work schedules and availability.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ScheduleOrmEntity]), forwardRef(() => VacationsModule)],
  controllers: [SchedulesController],
  providers: [
    ScheduleUseCases,
    { provide: SCHEDULE_PERSISTENCE_PORT, useClass: ScheduleTypeOrmAdapter },
  ],
  exports: [SCHEDULE_PERSISTENCE_PORT],
})
export class SchedulesModule {}
