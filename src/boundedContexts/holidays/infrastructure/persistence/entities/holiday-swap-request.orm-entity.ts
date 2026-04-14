import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SwapRequestStatus } from '../../../domain/entities/holiday.entity';
import { EmployeeOrmEntity } from '../../../../employees/infrastructure/persistence/entities/employee.orm-entity';
import { PublicHolidayOrmEntity } from './public-holiday.orm-entity';

@Entity('holiday_swap_requests')
export class HolidaySwapRequestOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  employeeId: string;

  @ManyToOne(() => EmployeeOrmEntity)
  @JoinColumn({ name: 'employeeId' })
  employee: EmployeeOrmEntity;

  @Column()
  publicHolidayId: string;

  @ManyToOne(() => PublicHolidayOrmEntity)
  @JoinColumn({ name: 'publicHolidayId' })
  publicHoliday: PublicHolidayOrmEntity;

  @Column({ type: 'date' })
  replacementDate: Date;

  @Column({ nullable: true, type: 'text' })
  reason: string | null;

  @Column({
    type: 'enum',
    enum: SwapRequestStatus,
    default: SwapRequestStatus.PENDING,
  })
  status: SwapRequestStatus;

  @Column({ nullable: true, type: 'varchar' })
  reviewedById: string | null;

  @ManyToOne(() => EmployeeOrmEntity, { nullable: true })
  @JoinColumn({ name: 'reviewedById' })
  reviewedBy: EmployeeOrmEntity | null;

  @Column({ nullable: true, type: 'text' })
  reviewNotes: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
