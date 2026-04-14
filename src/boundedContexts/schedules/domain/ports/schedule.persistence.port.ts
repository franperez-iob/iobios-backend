import { Schedule } from '../entities/schedule.entity';

/**
 * Port: Schedule Persistence
 * Define the contract for persisting Schedule domain entities.
 * Implementations are adapters (e.g., TypeORM, MongoDB, etc).
 *
 * This represents the Hexagonal Architecture PORT pattern.
 * The domain model doesn't depend on specific persistence technology.
 */
export const SCHEDULE_PERSISTENCE_PORT = 'SCHEDULE_PERSISTENCE_PORT';

export interface ISchedulePersistencePort {
  findByEmployeeAndDate(
    employeeId: string,
    date: Date,
  ): Promise<Schedule | null>;
  findByEmployeeAndDateRange(
    employeeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<Schedule[]>;
  findByDateRange(startDate: Date, endDate: Date): Promise<Schedule[]>;
  save(schedule: Schedule): Promise<Schedule>;
  update(id: string, data: Partial<Schedule>): Promise<Schedule>;
  delete(id: string): Promise<void>;
}
