import { Employee } from '../entities/employee.entity';

/**
 * Port: Employee Persistence
 * Define the contract for persisting Employee domain entities.
 * Implementations are adapters (e.g., TypeORM, MongoDB, etc).
 *
 * This represents the Hexagonal Architecture PORT pattern.
 * The domain model doesn't depend on specific persistence technology.
 */
export const EMPLOYEE_PERSISTENCE_PORT = 'EMPLOYEE_PERSISTENCE_PORT';

export interface IEmployeePersistencePort {
  findAll(): Promise<Employee[]>;
  findById(id: string): Promise<Employee | null>;
  findByEmail(email: string): Promise<Employee | null>;
  findByManager(managerId: string): Promise<Employee[]>;
  save(employee: Employee): Promise<Employee>;
  update(id: string, data: Partial<Employee>): Promise<Employee>;
  delete(id: string): Promise<void>;
}
