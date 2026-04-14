import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import {
  VacationStatus,
  VacationType,
  DeletionRequestStatus,
} from '../../../domain/entities/vacation.entity';
import { EmployeeOrmEntity } from '../../../../employees/infrastructure/persistence/entities/employee.orm-entity';

@Entity('vacations')
export class VacationOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  employeeId: string;

  @ManyToOne(() => EmployeeOrmEntity)
  @JoinColumn({ name: 'employeeId' })
  employee: EmployeeOrmEntity;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({
    type: 'enum',
    enum: VacationStatus,
    default: VacationStatus.PENDING,
  })
  status: VacationStatus;

  @Column({ type: 'enum', enum: VacationType, default: VacationType.HOLIDAY })
  type: VacationType;

  @Column({ nullable: true, type: 'varchar' })
  approvedById: string | null;

  @ManyToOne(() => EmployeeOrmEntity, { nullable: true })
  @JoinColumn({ name: 'approvedById' })
  approvedBy: EmployeeOrmEntity | null;

  @Column({ nullable: true, type: 'text' })
  notes: string | null;

  @Column({ nullable: true, type: 'text' })
  adminNotes: string | null;

  @Column({
    type: 'enum',
    enum: DeletionRequestStatus,
    default: DeletionRequestStatus.NONE,
  })
  deletionRequestStatus: DeletionRequestStatus;

  @Column({ nullable: true, type: 'text' })
  deletionRequestNotes: string | null;

  @Column({ nullable: true, type: 'varchar' })
  deletionApprovedById: string | null;

  @ManyToOne(() => EmployeeOrmEntity, { nullable: true })
  @JoinColumn({ name: 'deletionApprovedById' })
  deletionApprovedBy: EmployeeOrmEntity | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
