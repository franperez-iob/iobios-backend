import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IVacationPersistencePort } from '../../../domain/ports/vacation.persistence.port';
import { Vacation } from '../../../domain/entities/vacation.entity';
import { VacationOrmEntity } from '../entities/vacation.orm-entity';
import { VacationStatus } from '../../../domain/entities/vacation.entity';

@Injectable()
export class VacationTypeOrmAdapter implements IVacationPersistencePort {
  constructor(
    @InjectRepository(VacationOrmEntity)
    private readonly repo: Repository<VacationOrmEntity>,
  ) {}

  private toDomain(orm: VacationOrmEntity): Vacation {
    const v = new Vacation();
    Object.assign(v, orm);
    v.startDate = new Date(orm.startDate);
    v.endDate = new Date(orm.endDate);
    return v;
  }

  async findAll(): Promise<Vacation[]> {
    const orms = await this.repo.find({
      relations: ['employee', 'approvedBy'],
      order: { createdAt: 'DESC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async findById(id: string): Promise<Vacation | null> {
    const orm = await this.repo.findOne({
      where: { id },
      relations: ['employee', 'approvedBy'],
    });
    return orm ? this.toDomain(orm) : null;
  }

  async findByEmployee(employeeId: string): Promise<Vacation[]> {
    const orms = await this.repo.find({
      where: { employeeId },
      relations: ['employee', 'approvedBy'],
      order: { createdAt: 'DESC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async findPending(): Promise<Vacation[]> {
    const orms = await this.repo.find({
      where: { status: VacationStatus.PENDING },
      relations: ['employee', 'approvedBy'],
      order: { createdAt: 'ASC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async findApprovedByEmployeeAndDate(
    employeeId: string,
    date: Date,
  ): Promise<Vacation[]> {
    // Format date as YYYY-MM-DD string for proper date comparison
    const dateStr = date instanceof Date ? date.toISOString().split('T')[0] : String(date).split('T')[0];

    const orms = await this.repo
      .createQueryBuilder('v')
      .where('v.employeeId = :employeeId', { employeeId })
      .andWhere('v.status = :status', { status: VacationStatus.APPROVED })
      .andWhere('CAST(v.startDate as DATE) <= :dateStr', { dateStr })
      .andWhere('CAST(v.endDate as DATE) >= :dateStr', { dateStr })
      .getMany();
    return orms.map((o) => this.toDomain(o));
  }

  async findApprovedByDateRange(
    startDate: Date,
    endDate: Date,
  ): Promise<Vacation[]> {
    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];

    const orms = await this.repo
      .createQueryBuilder('v')
      .where('v.status = :status', { status: VacationStatus.APPROVED })
      .andWhere('CAST(v.startDate as DATE) <= :endStr', { endStr })
      .andWhere('CAST(v.endDate as DATE) >= :startStr', { startStr })
      .getMany();
    return orms.map((o) => this.toDomain(o));
  }

  async save(vacation: Vacation): Promise<Vacation> {
    const saved = await this.repo.save(vacation);
    return this.toDomain(saved);
  }

  async update(id: string, data: Partial<Vacation>): Promise<Vacation> {
    await this.repo.update(id, data as any);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
