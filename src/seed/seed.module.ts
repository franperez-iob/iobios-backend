import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeedService } from './seed.service';
import { EmployeeOrmEntity } from '../boundedContexts/employees/infrastructure/persistence/entities/employee.orm-entity';
import { ProjectOrmEntity } from '../boundedContexts/projects/infrastructure/persistence/entities/project.orm-entity';
import { ProjectMemberOrmEntity } from '../boundedContexts/projects/infrastructure/persistence/entities/project-member.orm-entity';
import { VacationOrmEntity } from '../boundedContexts/vacations/infrastructure/persistence/entities/vacation.orm-entity';
import { NotificationOrmEntity } from '../boundedContexts/notifications/infrastructure/persistence/entities/notification.orm-entity';
import { PublicHolidayOrmEntity } from '../boundedContexts/holidays/infrastructure/persistence/entities/public-holiday.orm-entity';
import { ScheduleOrmEntity } from '../boundedContexts/schedules/infrastructure/persistence/entities/schedule.orm-entity';
import { TimeEntryOrmEntity } from '../boundedContexts/time-entries/infrastructure/persistence/entities/time-entry.orm-entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EmployeeOrmEntity,
      ProjectOrmEntity,
      ProjectMemberOrmEntity,
      VacationOrmEntity,
      NotificationOrmEntity,
      PublicHolidayOrmEntity,
      ScheduleOrmEntity,
      TimeEntryOrmEntity,
    ]),
  ],
  providers: [SeedService],
})
export class SeedModule {}
