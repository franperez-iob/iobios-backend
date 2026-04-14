import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { AuthModule } from './boundedContexts/auth/auth.module';
import { SchedulesModule } from './boundedContexts/schedules/schedules.module';
import { ProjectsModule } from './boundedContexts/projects/projects.module';
import { TimeEntriesModule } from './boundedContexts/time-entries/time-entries.module';
import { VacationsModule } from './boundedContexts/vacations/vacations.module';
import { EmployeesModule } from './boundedContexts/employees/employees.module';
import { NotificationsModule } from './boundedContexts/notifications/notifications.module';
import { SeedModule } from './seed/seed.module';
import { HolidaysModule } from './boundedContexts/holidays/holidays.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthModule,
    SchedulesModule,
    ProjectsModule,
    TimeEntriesModule,
    VacationsModule,
    EmployeesModule,
    NotificationsModule,
    HolidaysModule,
    SeedModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
