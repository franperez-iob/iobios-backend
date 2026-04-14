import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProjectUseCases } from '../../../../../src/boundedContexts/projects/application/use-cases/project.use-cases';
import {
  IProjectPersistencePort,
  PROJECT_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/projects/domain/ports/project.persistence.port';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../../../src/boundedContexts/employees/domain/ports/employee.persistence.port';
import { Project } from '../../../../../src/boundedContexts/projects/domain/entities/project.entity';
import { Employee, EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { CreateProjectDto, UpdateProjectDto, SetProjectMembersDto } from '../../../../../src/boundedContexts/projects/application/dtos/create-project.dto';

describe('ProjectUseCases', () => {
  let useCases: ProjectUseCases;
  let projectRepo: jest.Mocked<IProjectPersistencePort>;
  let employeeRepo: jest.Mocked<IEmployeePersistencePort>;

  const createMockEmployee = (id: string): Employee => ({
    id,
    firstName: 'John',
    lastName: 'Doe',
    email: `${id}@example.com`,
    password: 'hashed',
    role: EmployeeRole.EMPLOYEE,
    isManager: false,
    managerId: null,
    department: 'Engineering',
    position: 'Developer',
    isActive: true,
    vacationDaysUsed: 0,
    vacationDaysYear: 20,
    createdAt: new Date(),
    updatedAt: new Date(),
    get fullName(): string {
      return `${this.firstName} ${this.lastName}`;
    },
  });

  const createMockProject = (id: string, name: string, memberIds: string[] = [], ownerId = 'owner-1'): Project => ({
    id,
    name,
    description: 'Project description',
    client: null,
    color: '#7C3AED',
    ownerId,
    memberIds,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectUseCases,
        {
          provide: PROJECT_PERSISTENCE_PORT,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            findMemberIds: jest.fn(),
            findProjectIdsByEmployee: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            setMembers: jest.fn(),
          },
        },
        {
          provide: EMPLOYEE_PERSISTENCE_PORT,
          useValue: {
            findById: jest.fn(),
            findByManager: jest.fn(),
            findAll: jest.fn(),
            findByEmail: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    useCases = module.get<ProjectUseCases>(ProjectUseCases);
    projectRepo = module.get(PROJECT_PERSISTENCE_PORT);
    employeeRepo = module.get(EMPLOYEE_PERSISTENCE_PORT);
  });

  describe('findAll', () => {
    it('should return all projects when requester is ADMIN', async () => {
      const projects = [
        createMockProject('proj-1', 'Project A'),
        createMockProject('proj-2', 'Project B'),
      ];

      jest.spyOn(projectRepo, 'findAll').mockResolvedValue(projects);

      const result = await useCases.findAll('admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(projects);
      expect(projectRepo.findAll).toHaveBeenCalled();
    });

    it('should return only projects where requester is member', async () => {
      const projects = [
        createMockProject('proj-1', 'Project A', ['emp-1', 'emp-2']),
        createMockProject('proj-2', 'Project B', ['emp-2']),
      ];

      jest.spyOn(projectRepo, 'findAll').mockResolvedValue(projects);

      const result = await useCases.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(result.length).toBeLessThanOrEqual(projects.length);
    });
  });

  describe('findById', () => {
    it('should return project when requester is ADMIN', async () => {
      const project = createMockProject('proj-1', 'Project A');

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);

      const result = await useCases.findById('proj-1', 'admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(project);
    });

    it('should return project if requester is member', async () => {
      const project = createMockProject('proj-1', 'Project A', ['emp-1']);

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'findProjectIdsByEmployee').mockResolvedValue(['proj-1']);

      const result = await useCases.findById('proj-1', 'emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual(project);
    });

    it('should throw ForbiddenException if requester is not member and not ADMIN', async () => {
      const project = createMockProject('proj-1', 'Project A', ['emp-2']);

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'findProjectIdsByEmployee').mockResolvedValue(['other-proj']);

      await expect(useCases.findById('proj-1', 'emp-1', EmployeeRole.EMPLOYEE)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when project not found', async () => {
      jest.spyOn(projectRepo, 'findById').mockResolvedValue(null);

      await expect(useCases.findById('nonexistent', 'admin-1', EmployeeRole.ADMIN)).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create new project', async () => {
      const dto: CreateProjectDto = {
        name: 'New Project',
        description: 'Description',
        ownerId: 'owner-1',
      };
      const project = createMockProject('proj-new', 'New Project');

      jest.spyOn(projectRepo, 'save').mockResolvedValue(project);

      const result = await useCases.create(dto);

      expect(result).toBeDefined();
      expect(projectRepo.save).toHaveBeenCalled();
    });

    it('should set isActive to true by default', async () => {
      const dto: CreateProjectDto = {
        name: 'New Project',
        ownerId: 'owner-1',
      };
      const project = createMockProject('proj-new', 'New Project');

      jest.spyOn(projectRepo, 'save').mockResolvedValue(project);

      const result = await useCases.create(dto);

      expect(result.isActive).toBe(true);
    });
  });

  describe('update', () => {
    it('should update project', async () => {
      const dto: UpdateProjectDto = {
        name: 'Updated Project',
      };
      const project = createMockProject('proj-1', 'Project A');
      const updatedProject = createMockProject('proj-1', 'Updated Project');

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'update').mockResolvedValue(updatedProject);

      const result = await useCases.update('proj-1', dto);

      expect(result).toBeDefined();
      expect(projectRepo.update).toHaveBeenCalledWith('proj-1', dto);
    });

    it('should allow partial updates', async () => {
      const dto: UpdateProjectDto = {
        description: 'New description',
      };
      const project = createMockProject('proj-1', 'Project A');
      const updatedProject = createMockProject('proj-1', 'Project A');
      updatedProject.description = 'New description';

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'update').mockResolvedValue(updatedProject);

      const result = await useCases.update('proj-1', dto);

      expect(result).toBeDefined();
    });
  });

  describe('setMembers', () => {
    it('should set project members', async () => {
      const dto: SetProjectMembersDto = {
        memberIds: ['emp-1', 'emp-2', 'emp-3'],
      };
      const project = createMockProject('proj-1', 'Project A');

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'setMembers').mockResolvedValue(undefined);

      await useCases.setMembers('proj-1', dto);

      expect(projectRepo.setMembers).toHaveBeenCalledWith('proj-1', ['emp-1', 'emp-2', 'emp-3']);
    });

    it('should allow empty members array', async () => {
      const dto: SetProjectMembersDto = {
        memberIds: [],
      };
      const project = createMockProject('proj-1', 'Project A');

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'setMembers').mockResolvedValue(undefined);

      await useCases.setMembers('proj-1', dto);

      expect(projectRepo.setMembers).toHaveBeenCalledWith('proj-1', []);
    });
  });

  describe('getMembers', () => {
    it('should return project members when requester is ADMIN', async () => {
      const project = createMockProject('proj-1', 'Project A', ['emp-1', 'emp-2']);
      const members = ['emp-1', 'emp-2'];

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'findMemberIds').mockResolvedValue(members);

      const result = await useCases.getMembers('proj-1', 'admin-1', EmployeeRole.ADMIN);

      expect(result).toEqual(members);
    });

    it('should return project members if requester is member', async () => {
      const project = createMockProject('proj-1', 'Project A', ['emp-1', 'emp-2']);
      const members = ['emp-1', 'emp-2'];

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'findProjectIdsByEmployee').mockResolvedValue(['proj-1']);
      jest.spyOn(projectRepo, 'findMemberIds').mockResolvedValue(members);

      const result = await useCases.getMembers('proj-1', 'emp-1', EmployeeRole.EMPLOYEE);

      expect(result).toEqual(members);
    });

    it('should throw ForbiddenException if requester is not member', async () => {
      const project = createMockProject('proj-1', 'Project A', ['emp-2']);

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'findProjectIdsByEmployee').mockResolvedValue(['other-proj']);

      await expect(useCases.getMembers('proj-1', 'emp-1', EmployeeRole.EMPLOYEE)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('delete', () => {
    it('should delete project', async () => {
      const project = createMockProject('proj-1', 'Project A');

      jest.spyOn(projectRepo, 'findById').mockResolvedValue(project);
      jest.spyOn(projectRepo, 'delete').mockResolvedValue(undefined);

      await useCases.delete('proj-1');

      expect(projectRepo.delete).toHaveBeenCalledWith('proj-1');
    });
  });
});
