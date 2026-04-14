import { Project } from '../entities/project.entity';

/**
 * Port: Project Persistence
 * Define the contract for persisting Project domain entities.
 * Implementations are adapters (e.g., TypeORM, MongoDB, etc).
 *
 * This represents the Hexagonal Architecture PORT pattern.
 * The domain model doesn't depend on specific persistence technology.
 */
export const PROJECT_PERSISTENCE_PORT = 'PROJECT_PERSISTENCE_PORT';

export interface IProjectPersistencePort {
  findAll(): Promise<Project[]>;
  findById(id: string): Promise<Project | null>;
  save(project: Project): Promise<Project>;
  update(id: string, data: Partial<Project>): Promise<Project>;
  delete(id: string): Promise<void>;
  findMemberIds(projectId: string): Promise<string[]>;
  findProjectIdsByEmployee(employeeId: string): Promise<string[]>;
  setMembers(projectId: string, employeeIds: string[]): Promise<void>;
}
