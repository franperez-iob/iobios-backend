import { Vacation } from '../entities/vacation.entity';

/**
 * Port: Vacation Persistence
 * Define the contract for persisting Vacation domain entities.
 * Implementations are adapters (e.g., TypeORM, MongoDB, etc).
 *
 * This represents the Hexagonal Architecture PORT pattern.
 * The domain model doesn't depend on specific persistence technology.
 */
export const VACATION_PERSISTENCE_PORT = 'VACATION_PERSISTENCE_PORT';

export interface IVacationPersistencePort {
  findAll(): Promise<Vacation[]>;
  findById(id: string): Promise<Vacation | null>;
  findByEmployee(employeeId: string): Promise<Vacation[]>;
  findPending(): Promise<Vacation[]>;
  findApprovedByEmployeeAndDate(
    employeeId: string,
    date: Date,
  ): Promise<Vacation[]>;
  findApprovedByDateRange(startDate: Date, endDate: Date): Promise<Vacation[]>;
  save(vacation: Vacation): Promise<Vacation>;
  update(id: string, data: Partial<Vacation>): Promise<Vacation>;
  delete(id: string): Promise<void>;
}
