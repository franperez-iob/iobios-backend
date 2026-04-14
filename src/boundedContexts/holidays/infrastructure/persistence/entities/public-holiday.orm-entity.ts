import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EmployeeOrmEntity } from '../../../../employees/infrastructure/persistence/entities/employee.orm-entity';

@Entity('public_holidays')
export class PublicHolidayOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'int' })
  year: number;

  @Column({ nullable: true, type: 'text' })
  description: string | null;

  @Column()
  createdById: string;

  @ManyToOne(() => EmployeeOrmEntity, { nullable: false })
  @JoinColumn({ name: 'createdById' })
  createdBy: EmployeeOrmEntity;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
