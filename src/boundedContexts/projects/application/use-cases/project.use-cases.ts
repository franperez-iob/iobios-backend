import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IProjectPersistencePort,
  PROJECT_PERSISTENCE_PORT,
} from '../../domain/ports/project.persistence.port';
import { Project } from '../../domain/entities/project.entity';
import {
  CreateProjectDto,
  SetProjectMembersDto,
  UpdateProjectDto,
} from '../dtos/create-project.dto';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';

@Injectable()
export class ProjectUseCases {
  constructor(
    @Inject(PROJECT_PERSISTENCE_PORT)
    private readonly projectRepo: IProjectPersistencePort,
  ) {}

  async findAll(
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<Project[]> {
    const all = await this.projectRepo.findAll();
    if (requesterRole === EmployeeRole.ADMIN) return all;
    const projectIds =
      await this.projectRepo.findProjectIdsByEmployee(requesterId);
    const allowed = new Set(projectIds);
    return all.filter((p) => allowed.has(p.id));
  }

  async findById(
    id: string,
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<Project> {
    const project = await this.projectRepo.findById(id);
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    if (requesterRole !== EmployeeRole.ADMIN) {
      const projectIds =
        await this.projectRepo.findProjectIdsByEmployee(requesterId);
      if (!projectIds.includes(id))
        throw new ForbiddenException('Access to this project is not allowed');
    }
    return project;
  }

  async create(dto: CreateProjectDto): Promise<Project> {
    const project = new Project();
    project.name = dto.name;
    project.description = dto.description ?? null;
    project.client = dto.client ?? null;
    project.color = dto.color ?? '#7C3AED';
    project.isActive = true;
    project.ownerId = dto.ownerId;
    const saved = await this.projectRepo.save(project);
    if (dto.memberIds?.length) {
      await this.projectRepo.setMembers(saved.id, dto.memberIds);
      saved.memberIds = dto.memberIds;
    }
    return saved;
  }

  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.projectRepo.findById(id);
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return this.projectRepo.update(id, dto);
  }

  async setMembers(
    projectId: string,
    dto: SetProjectMembersDto,
  ): Promise<void> {
    const project = await this.projectRepo.findById(projectId);
    if (!project) throw new NotFoundException(`Project ${projectId} not found`);
    await this.projectRepo.setMembers(projectId, dto.memberIds);
  }

  async getMembers(
    projectId: string,
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<string[]> {
    await this.findById(projectId, requesterId, requesterRole);
    return this.projectRepo.findMemberIds(projectId);
  }

  async delete(id: string): Promise<void> {
    const project = await this.projectRepo.findById(id);
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return this.projectRepo.delete(id);
  }
}
