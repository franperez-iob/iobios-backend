import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IProjectPersistencePort } from '../../../domain/ports/project.persistence.port';
import { Project } from '../../../domain/entities/project.entity';
import { ProjectOrmEntity } from '../entities/project.orm-entity';
import { ProjectMemberOrmEntity } from '../entities/project-member.orm-entity';

@Injectable()
export class ProjectTypeOrmAdapter implements IProjectPersistencePort {
  constructor(
    @InjectRepository(ProjectOrmEntity)
    private readonly repo: Repository<ProjectOrmEntity>,
    @InjectRepository(ProjectMemberOrmEntity)
    private readonly memberRepo: Repository<ProjectMemberOrmEntity>,
  ) {}

  private toDomain(orm: ProjectOrmEntity, memberIds: string[] = []): Project {
    const p = new Project();
    Object.assign(p, orm);
    p.memberIds = memberIds;
    return p;
  }

  async findAll(): Promise<Project[]> {
    const orms = await this.repo.find({ order: { name: 'ASC' } });
    const allMembers = await this.memberRepo.find();
    const byProject = new Map<string, string[]>();
    for (const m of allMembers) {
      if (!byProject.has(m.projectId)) byProject.set(m.projectId, []);
      byProject.get(m.projectId)!.push(m.employeeId);
    }
    return orms.map((o) => this.toDomain(o, byProject.get(o.id) ?? []));
  }

  async findById(id: string): Promise<Project | null> {
    const orm = await this.repo.findOne({ where: { id } });
    if (!orm) return null;
    const members = await this.memberRepo.find({ where: { projectId: id } });
    return this.toDomain(
      orm,
      members.map((m) => m.employeeId),
    );
  }

  async save(project: Project): Promise<Project> {
    const saved = await this.repo.save(project);
    return this.toDomain(saved, []);
  }

  async update(id: string, data: Partial<Project>): Promise<Project> {
    await this.repo.update(id, data as any);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    const members = await this.memberRepo.find({ where: { projectId: id } });
    return this.toDomain(
      updated,
      members.map((m) => m.employeeId),
    );
  }

  async delete(id: string): Promise<void> {
    await this.memberRepo.delete({ projectId: id });
    await this.repo.delete(id);
  }

  async findMemberIds(projectId: string): Promise<string[]> {
    const members = await this.memberRepo.find({ where: { projectId } });
    return members.map((m) => m.employeeId);
  }

  async findProjectIdsByEmployee(employeeId: string): Promise<string[]> {
    const members = await this.memberRepo.find({ where: { employeeId } });
    return members.map((m) => m.projectId);
  }

  async setMembers(projectId: string, employeeIds: string[]): Promise<void> {
    await this.memberRepo.delete({ projectId });
    if (employeeIds.length > 0) {
      const entities = employeeIds.map((employeeId) =>
        this.memberRepo.create({ projectId, employeeId }),
      );
      await this.memberRepo.save(entities);
    }
  }
}
