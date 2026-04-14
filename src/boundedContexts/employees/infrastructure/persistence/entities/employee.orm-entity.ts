import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EmployeeRole } from '../../../domain/entities/employee.entity';

@Entity('employees')
export class EmployeeOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ unique: true })
  email: string;

  @Column({ nullable: true, type: 'varchar' })
  password: string | null;

  @Column({ type: 'enum', enum: EmployeeRole, default: EmployeeRole.EMPLOYEE })
  role: EmployeeRole;

  @Column({ default: false })
  isManager: boolean;

  @Column({ nullable: true, type: 'varchar' })
  department: string;

  @Column({ nullable: true, type: 'varchar' })
  position: string;

  @Column({ nullable: true, type: 'varchar' })
  managerId: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: 0 })
  vacationDaysUsed: number;

  @Column({ default: new Date().getFullYear() })
  vacationDaysYear: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
