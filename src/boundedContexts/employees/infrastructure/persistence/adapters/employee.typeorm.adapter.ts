import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IEmployeePersistencePort } from '../../../domain/ports/employee.persistence.port';
import { Employee } from '../../../domain/entities/employee.entity';
import { EmployeeOrmEntity } from '../entities/employee.orm-entity';

/**
 * Employee TypeORM Adapter
 *
 * Implements the IEmployeePersistencePort interface using TypeORM.
 * This is an ADAPTER in Hexagonal Architecture - it adapts the port to a specific technology.
 *
 * The domain layer never depends on this class. It only depends on the port interface.
 * This allows swapping implementations (TypeORM → MongoDB, etc) without changing domain logic.
 */
@Injectable()
export class EmployeeTypeOrmAdapter implements IEmployeePersistencePort {
  constructor(
    @InjectRepository(EmployeeOrmEntity)
    private readonly repo: Repository<EmployeeOrmEntity>,
  ) {}

  /**
   * Maps ORM entity to domain model
   * Separates database representation from domain model
   */
  private toDomain(orm: EmployeeOrmEntity): Employee {
    const e = new Employee();
    Object.assign(e, orm);
    return e;
  }

  async findAll(): Promise<Employee[]> {
    const orms = await this.repo.find({ order: { firstName: 'ASC' } });
    return orms.map((o) => this.toDomain(o));
  }

  async findById(id: string): Promise<Employee | null> {
    const orm = await this.repo.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async findByEmail(email: string): Promise<Employee | null> {
    const orm = await this.repo.findOne({ where: { email } });
    return orm ? this.toDomain(orm) : null;
  }

  async findByManager(managerId: string): Promise<Employee[]> {
    const orms = await this.repo.find({
      where: { managerId },
      order: { firstName: 'ASC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async save(employee: Employee): Promise<Employee> {
    const saved = await this.repo.save(employee);
    return this.toDomain(saved);
  }

  async update(id: string, data: Partial<Employee>): Promise<Employee> {
    await this.repo.update(id, data as any);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
