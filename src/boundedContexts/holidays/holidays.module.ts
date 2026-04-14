import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublicHolidayOrmEntity } from './infrastructure/persistence/entities/public-holiday.orm-entity';
import { HolidaySwapRequestOrmEntity } from './infrastructure/persistence/entities/holiday-swap-request.orm-entity';
import { PublicHolidayTypeOrmAdapter } from './infrastructure/persistence/adapters/public-holiday.repository.adapter';
import { HolidaySwapTypeOrmAdapter } from './infrastructure/persistence/adapters/holiday-swap.repository.adapter';
import { HolidayUseCases } from './application/use-cases/holiday.use-cases';
import { HolidaysController } from './infrastructure/controllers/holidays.controller';
import { PUBLIC_HOLIDAY_PERSISTENCE_PORT } from './domain/ports/public-holiday.persistence.port';
import { HOLIDAY_SWAP_PERSISTENCE_PORT } from './domain/ports/holiday-swap.persistence.port';
import { EmployeesModule } from '../employees/employees.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PublicHolidayOrmEntity,
      HolidaySwapRequestOrmEntity,
    ]),
    forwardRef(() => EmployeesModule),
    NotificationsModule,
  ],
  controllers: [HolidaysController],
  providers: [
    HolidayUseCases,
    { provide: PUBLIC_HOLIDAY_PERSISTENCE_PORT, useClass: PublicHolidayTypeOrmAdapter },
    { provide: HOLIDAY_SWAP_PERSISTENCE_PORT, useClass: HolidaySwapTypeOrmAdapter },
  ],
  exports: [PUBLIC_HOLIDAY_PERSISTENCE_PORT, HOLIDAY_SWAP_PERSISTENCE_PORT],
})
export class HolidaysModule {}
