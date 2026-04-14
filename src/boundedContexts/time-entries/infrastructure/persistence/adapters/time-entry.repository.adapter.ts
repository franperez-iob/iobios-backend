import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ITimeEntryPersistencePort } from '../../../domain/ports/time-entry.persistence.port';
import { TimeEntry } from '../../../domain/entities/time-entry.entity';
import { TimeEntryOrmEntity } from '../entities/time-entry.orm-entity';

@Injectable()
export class TimeEntryTypeOrmAdapter implements ITimeEntryPersistencePort {
  constructor(
    @InjectRepository(TimeEntryOrmEntity)
    private readonly repo: Repository<TimeEntryOrmEntity>,
  ) {}

  private toDomain(orm: TimeEntryOrmEntity): TimeEntry {
    const t = new TimeEntry();
    Object.assign(t, orm);
    t.hours = Number(orm.hours);
    t.date = new Date(orm.date);
    return t;
  }

  async findByEmployee(employeeId: string): Promise<TimeEntry[]> {
    const orms = await this.repo.find({ where: { employeeId }, relations: ['project'], order: { date: 'DESC' } });
    return orms.map(o => this.toDomain(o));
  }

  async findByProject(projectId: string): Promise<TimeEntry[]> {
    const orms = await this.repo.find({ where: { projectId }, relations: ['employee'], order: { date: 'DESC' } });
    return orms.map(o => this.toDomain(o));
  }

  async findByEmployeeAndDate(employeeId: string, date: Date): Promise<TimeEntry[]> {
    // Parse the date to only compare the date part, ignoring time
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    
    const orms = await this.repo.find({
      where: { employeeId, date: Between(start, end) },
      relations: ['project'],
      order: { date: 'ASC' },
    });
    return orms.map(o => this.toDomain(o));
  }

  async findByEmployeeAndDateRange(employeeId: string, startDate: Date, endDate: Date): Promise<TimeEntry[]> {
    const orms = await this.repo.find({
      where: { employeeId, date: Between(startDate, endDate) },
      relations: ['project'],
      order: { date: 'ASC' },
    });
    return orms.map(o => this.toDomain(o));
  }

  async findByProjectAndDateRange(projectId: string, startDate: Date, endDate: Date): Promise<TimeEntry[]> {
    const orms = await this.repo.find({
      where: { projectId, date: Between(startDate, endDate) },
      relations: ['employee'],
      order: { date: 'ASC' },
    });
    return orms.map(o => this.toDomain(o));
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<TimeEntry[]> {
    const orms = await this.repo.find({
      where: { date: Between(startDate, endDate) },
      relations: ['employee', 'project'],
      order: { date: 'ASC' },
    });
    return orms.map(o => this.toDomain(o));
  }

  async findById(id: string): Promise<TimeEntry | null> {
    const orm = await this.repo.findOne({ where: { id }, relations: ['employee', 'project'] });
    return orm ? this.toDomain(orm) : null;
  }

  async save(entry: TimeEntry): Promise<TimeEntry> {
    const saved = await this.repo.save(entry);
    return this.toDomain(saved);
  }

  async update(id: string, data: Partial<TimeEntry>): Promise<TimeEntry> {
    await this.repo.update(id, data as any);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
