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
import { ProjectOrmEntity } from '../../../../projects/infrastructure/persistence/entities/project.orm-entity';

@Entity('time_entries')
export class TimeEntryOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  employeeId: string;

  @ManyToOne(() => EmployeeOrmEntity)
  @JoinColumn({ name: 'employeeId' })
  employee: EmployeeOrmEntity;

  @Column()
  projectId: string;

  @ManyToOne(() => ProjectOrmEntity)
  @JoinColumn({ name: 'projectId' })
  project: ProjectOrmEntity;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  hours: number;

  @Column({ nullable: true, type: 'text' })
  description: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
