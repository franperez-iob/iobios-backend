import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ISchedulePersistencePort } from '../../../domain/ports/schedule.persistence.port';
import { Schedule } from '../../../domain/entities/schedule.entity';
import { ScheduleOrmEntity } from '../entities/schedule.orm-entity';

@Injectable()
export class ScheduleTypeOrmAdapter implements ISchedulePersistencePort {
  constructor(
    @InjectRepository(ScheduleOrmEntity)
    private readonly repo: Repository<ScheduleOrmEntity>,
  ) {}

  private toDomain(orm: ScheduleOrmEntity): Schedule {
    const s = new Schedule();
    Object.assign(s, orm);
    s.date = new Date(orm.date);
    return s;
  }

  async findByEmployeeAndDate(employeeId: string, date: Date | string): Promise<Schedule | null> {
    // Format date as YYYY-MM-DD string for proper date comparison
    const dateStr = date instanceof Date ? date.toISOString().split('T')[0] : String(date).split('T')[0];
    const orm = await this.repo.findOne({ 
      where: { 
        employeeId, 
        date: dateStr as any 
      } 
    });
    return orm ? this.toDomain(orm) : null;
  }

  async findByEmployeeAndDateRange(employeeId: string, startDate: Date, endDate: Date): Promise<Schedule[]> {
    const orms = await this.repo.find({
      where: { employeeId, date: Between(startDate, endDate) },
      order: { date: 'ASC' },
    });
    return orms.map(o => this.toDomain(o));
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<Schedule[]> {
    const orms = await this.repo.find({
      where: { date: Between(startDate, endDate) },
      relations: ['employee'],
      order: { date: 'ASC' },
    });
    return orms.map(o => this.toDomain(o));
  }

  async save(schedule: Schedule): Promise<Schedule> {
    const saved = await this.repo.save(schedule);
    return this.toDomain(saved);
  }

  async update(id: string, data: Partial<Schedule>): Promise<Schedule> {
    await this.repo.update(id, data as any);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
