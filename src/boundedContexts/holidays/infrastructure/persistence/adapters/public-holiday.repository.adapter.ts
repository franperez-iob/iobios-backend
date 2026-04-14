import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IPublicHolidayPersistencePort } from '../../../domain/ports/public-holiday.persistence.port';
import { PublicHoliday } from '../../../domain/entities/holiday.entity';
import { PublicHolidayOrmEntity } from '../entities/public-holiday.orm-entity';

@Injectable()
export class PublicHolidayTypeOrmAdapter implements IPublicHolidayPersistencePort {
  constructor(
    @InjectRepository(PublicHolidayOrmEntity)
    private readonly repo: Repository<PublicHolidayOrmEntity>,
  ) {}

  private toDomain(orm: PublicHolidayOrmEntity): PublicHoliday {
    const h = new PublicHoliday();
    Object.assign(h, orm);
    h.date = new Date(orm.date);
    return h;
  }

  async findAll(): Promise<PublicHoliday[]> {
    const orms = await this.repo.find({ order: { date: 'ASC' } });
    return orms.map((o) => this.toDomain(o));
  }

  async findById(id: string): Promise<PublicHoliday | null> {
    const orm = await this.repo.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async findByYear(year: number): Promise<PublicHoliday[]> {
    const orms = await this.repo.find({ where: { year }, order: { date: 'ASC' } });
    return orms.map((o) => this.toDomain(o));
  }

  async save(holiday: PublicHoliday): Promise<PublicHoliday> {
    const orm = this.repo.create({
      name: holiday.name,
      date: holiday.date,
      year: holiday.year,
      description: holiday.description,
      createdById: holiday.createdById,
    });
    const saved = await this.repo.save(orm);
    return this.toDomain(saved);
  }

  async update(id: string, data: Partial<PublicHoliday>): Promise<PublicHoliday> {
    await this.repo.update(id, data);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
