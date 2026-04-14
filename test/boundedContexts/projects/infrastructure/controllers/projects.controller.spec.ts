import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsController } from '../../../../../src/boundedContexts/projects/infrastructure/controllers/projects.controller';
import { ProjectUseCases } from '../../../../../src/boundedContexts/projects/application/use-cases/project.use-cases';
import { EmployeeRole } from '../../../../../src/boundedContexts/employees/domain/entities/employee.entity';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('ProjectsController', () => {
  let controller: ProjectsController;
  let useCases: jest.Mocked<ProjectUseCases>;

  const mockProject = {
    id: 'proj-1',
    name: 'Project Alpha',
    description: 'Main project',
    client: 'Acme Corp',
    color: '#FF5733',
    ownerId: 'emp-1',
    memberIds: ['emp-1', 'emp-2'],
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProjectsController],
      providers: [
        {
          provide: ProjectUseCases,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            setMembers: jest.fn(),
            getMembers: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ProjectsController>(ProjectsController);
    useCases = module.get(ProjectUseCases);
  });

  describe('findAll', () => {
    it('should return all projects with role-based filtering', async () => {
      const projects = [mockProject];
      jest.spyOn(useCases, 'findAll').mockResolvedValue(projects);

      const result = await controller.findAll('emp-1', EmployeeRole.ADMIN);

      expect(result).toEqual(projects);
      expect(useCases.findAll).toHaveBeenCalledWith(
        'emp-1',
        EmployeeRole.ADMIN,
      );
    });

    it('should respect role-based visibility', async () => {
      const projects = [mockProject];
      jest.spyOn(useCases, 'findAll').mockResolvedValue(projects);

      await controller.findAll('emp-1', EmployeeRole.EMPLOYEE);

      expect(useCases.findAll).toHaveBeenCalledWith(
        'emp-1',
        EmployeeRole.EMPLOYEE,
      );
    });
  });

  describe('findOne', () => {
    it('should return single project by ID', async () => {
      jest.spyOn(useCases, 'findById').mockResolvedValue(mockProject);

      const result = await controller.findOne(
        'proj-1',
        'emp-1',
        EmployeeRole.ADMIN,
      );

      expect(result).toEqual(mockProject);
      expect(useCases.findById).toHaveBeenCalledWith(
        'proj-1',
        'emp-1',
        EmployeeRole.ADMIN,
      );
    });

    it('should throw NotFoundException for non-existent project', async () => {
      jest
        .spyOn(useCases, 'findById')
        .mockRejectedValue(new NotFoundException('Project not found'));

      await expect(
        controller.findOne('invalid-id', 'emp-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create new project', async () => {
      const createDto = {
        name: 'New Project',
        description: 'Project description',
        ownerId: 'emp-1',
      };

      jest.spyOn(useCases, 'create').mockResolvedValue(mockProject);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockProject);
      expect(useCases.create).toHaveBeenCalledWith(createDto);
    });

    it('should reject invalid project data', async () => {
      jest
        .spyOn(useCases, 'create')
        .mockRejectedValue(
          new BadRequestException('Project name is required'),
        );

      const invalidDto = { name: '', ownerId: 'emp-1' };

      await expect(controller.create(invalidDto as any)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('should update project', async () => {
      const updateDto = { name: 'Updated Project' };
      const updated = { ...mockProject, name: 'Updated Project' };

      jest.spyOn(useCases, 'update').mockResolvedValue(updated);

      const result = await controller.update('proj-1', updateDto);

      expect(result).toEqual(updated);
      expect(useCases.update).toHaveBeenCalledWith('proj-1', updateDto);
    });

    it('should throw NotFoundException for non-existent project', async () => {
      jest
        .spyOn(useCases, 'update')
        .mockRejectedValue(new NotFoundException('Project not found'));

      await expect(
        controller.update('invalid-id', { name: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('setMembers', () => {
    it('should set project members', async () => {
      const setMembersDto = { memberIds: ['emp-1', 'emp-2', 'emp-3'] };

      jest.spyOn(useCases, 'setMembers').mockResolvedValue(undefined);

      const result = await controller.setMembers('proj-1', setMembersDto);

      expect(result).toBeUndefined();
      expect(useCases.setMembers).toHaveBeenCalledWith('proj-1', setMembersDto);
    });

    it('should throw if project not found', async () => {
      jest
        .spyOn(useCases, 'setMembers')
        .mockRejectedValue(new NotFoundException('Project not found'));

      await expect(
        controller.setMembers('invalid-id', { memberIds: ['emp-1'] }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getMembers', () => {
    it('should return project members', async () => {
      const members = [
        {
          id: 'emp-1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
        },
        {
          id: 'emp-2',
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane@example.com',
        },
      ];

      jest.spyOn(useCases, 'getMembers').mockResolvedValue(members as any);

      const result = await controller.getMembers(
        'proj-1',
        'emp-1',
        EmployeeRole.ADMIN,
      );

      expect(result).toEqual(members);
      expect(useCases.getMembers).toHaveBeenCalledWith(
        'proj-1',
        'emp-1',
        EmployeeRole.ADMIN,
      );
    });

    it('should throw NotFoundException if project not found', async () => {
      jest
        .spyOn(useCases, 'getMembers')
        .mockRejectedValue(new NotFoundException('Project not found'));

      await expect(
        controller.getMembers('invalid-id', 'emp-1', EmployeeRole.ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete project', async () => {
      jest.spyOn(useCases, 'delete').mockResolvedValue(undefined);

      await controller.remove('proj-1');

      expect(useCases.delete).toHaveBeenCalledWith('proj-1');
    });

    it('should throw NotFoundException for non-existent project', async () => {
      jest
        .spyOn(useCases, 'delete')
        .mockRejectedValue(new NotFoundException('Project not found'));

      await expect(controller.remove('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
