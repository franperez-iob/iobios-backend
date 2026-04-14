import { TimeEntry } from '../entities/time-entry.entity';

/**
 * Port: TimeEntry Persistence
 * Define the contract for persisting TimeEntry domain entities.
 * Implementations are adapters (e.g., TypeORM, MongoDB, etc).
 *
 * This represents the Hexagonal Architecture PORT pattern.
 * The domain model doesn't depend on specific persistence technology.
 */
export const TIME_ENTRY_PERSISTENCE_PORT = 'TIME_ENTRY_PERSISTENCE_PORT';

export interface ITimeEntryPersistencePort {
  findByEmployee(employeeId: string): Promise<TimeEntry[]>;
  findByProject(projectId: string): Promise<TimeEntry[]>;
  findByEmployeeAndDate(employeeId: string, date: Date): Promise<TimeEntry[]>;
  findByEmployeeAndDateRange(
    employeeId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<TimeEntry[]>;
  findByProjectAndDateRange(
    projectId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<TimeEntry[]>;
  findByDateRange(startDate: Date, endDate: Date): Promise<TimeEntry[]>;
  findById(id: string): Promise<TimeEntry | null>;
  save(entry: TimeEntry): Promise<TimeEntry>;
  update(id: string, data: Partial<TimeEntry>): Promise<TimeEntry>;
  delete(id: string): Promise<void>;
}
