import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { EmployeeOrmEntity } from '../../../../employees/infrastructure/persistence/entities/employee.orm-entity';

@Entity('schedules')
export class ScheduleOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  employeeId: string;

  @ManyToOne(() => EmployeeOrmEntity)
  @JoinColumn({ name: 'employeeId' })
  employee: EmployeeOrmEntity;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'time', nullable: true })
  entryTime: string | null;

  @Column({ type: 'time', nullable: true })
  lunchOutTime: string | null;

  @Column({ type: 'time', nullable: true })
  lunchBackTime: string | null;

  @Column({ type: 'time', nullable: true })
  exitTime: string | null;

  @Column({ nullable: true, type: 'text' })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
