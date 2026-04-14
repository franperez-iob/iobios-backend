import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IHolidaySwapPersistencePort } from '../../../domain/ports/holiday-swap.persistence.port';
import { HolidaySwapRequest, SwapRequestStatus } from '../../../domain/entities/holiday.entity';
import { HolidaySwapRequestOrmEntity } from '../entities/holiday-swap-request.orm-entity';

@Injectable()
export class HolidaySwapTypeOrmAdapter implements IHolidaySwapPersistencePort {
  constructor(
    @InjectRepository(HolidaySwapRequestOrmEntity)
    private readonly repo: Repository<HolidaySwapRequestOrmEntity>,
  ) {}

  private toDomain(orm: HolidaySwapRequestOrmEntity): HolidaySwapRequest {
    const r = new HolidaySwapRequest();
    Object.assign(r, orm);
    r.replacementDate = new Date(orm.replacementDate);
    return r;
  }

  async findAll(): Promise<HolidaySwapRequest[]> {
    const orms = await this.repo.find({
      relations: ['employee', 'publicHoliday', 'reviewedBy'],
      order: { createdAt: 'DESC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async findById(id: string): Promise<HolidaySwapRequest | null> {
    const orm = await this.repo.findOne({
      where: { id },
      relations: ['employee', 'publicHoliday', 'reviewedBy'],
    });
    return orm ? this.toDomain(orm) : null;
  }

  async findByEmployee(employeeId: string): Promise<HolidaySwapRequest[]> {
    const orms = await this.repo.find({
      where: { employeeId },
      relations: ['employee', 'publicHoliday', 'reviewedBy'],
      order: { createdAt: 'DESC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async findPending(): Promise<HolidaySwapRequest[]> {
    const orms = await this.repo.find({
      where: { status: SwapRequestStatus.PENDING },
      relations: ['employee', 'publicHoliday', 'reviewedBy'],
      order: { createdAt: 'ASC' },
    });
    return orms.map((o) => this.toDomain(o));
  }

  async findByEmployeeAndHoliday(
    employeeId: string,
    publicHolidayId: string,
  ): Promise<HolidaySwapRequest | null> {
    const orm = await this.repo.findOne({
      where: { employeeId, publicHolidayId },
      order: { createdAt: 'DESC' },
    });
    return orm ? this.toDomain(orm) : null;
  }

  async findApprovedByEmployeeAndYear(
    employeeId: string,
    year: number,
  ): Promise<HolidaySwapRequest[]> {
    const orms = await this.repo
      .createQueryBuilder('r')
      .where('r.employeeId = :employeeId', { employeeId })
      .andWhere('r.status = :status', { status: SwapRequestStatus.APPROVED })
      .andWhere('EXTRACT(YEAR FROM r.replacementDate) = :year', { year })
      .getMany();
    return orms.map((o) => this.toDomain(o));
  }

  async save(request: HolidaySwapRequest): Promise<HolidaySwapRequest> {
    const orm = this.repo.create({
      employeeId: request.employeeId,
      publicHolidayId: request.publicHolidayId,
      replacementDate: request.replacementDate,
      reason: request.reason,
      status: request.status,
      reviewedById: request.reviewedById,
      reviewNotes: request.reviewNotes,
    });
    const saved = await this.repo.save(orm);
    return this.toDomain(saved);
  }

  async update(
    id: string,
    data: Partial<HolidaySwapRequest>,
  ): Promise<HolidaySwapRequest> {
    await this.repo.update(id, data);
    const updated = await this.repo.findOneOrFail({
      where: { id },
      relations: ['employee', 'publicHoliday', 'reviewedBy'],
    });
    return this.toDomain(updated);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
