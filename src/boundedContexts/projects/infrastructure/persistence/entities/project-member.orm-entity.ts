import { Entity, PrimaryColumn } from 'typeorm';

@Entity('project_members')
export class ProjectMemberOrmEntity {
  @PrimaryColumn('uuid')
  projectId: string;

  @PrimaryColumn('uuid')
  employeeId: string;
}
