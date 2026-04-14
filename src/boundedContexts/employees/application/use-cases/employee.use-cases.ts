import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../domain/ports/employee.persistence.port';
import { Employee, EmployeeRole } from '../../domain/entities/employee.entity';
import { CreateEmployeeDto } from '../dtos/create-employee.dto';
import { UpdateEmployeeDto } from '../dtos/update-employee.dto';
import { EmployeeStatusService } from '../services/employee-status.service';
import { EmployeeWithStatusDto } from '../dtos/employee-with-status.dto';

@Injectable()
export class EmployeeUseCases {
  constructor(
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly statusService: EmployeeStatusService,
  ) {}

  async findAll(
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<EmployeeWithStatusDto[]> {
    const all = await this.employeeRepo.findAll();
    let employees: Employee[];

    if (requesterRole === EmployeeRole.ADMIN) {
      employees = all;
    } else {
      const requester = all.find((e) => e.id === requesterId);
      const visibleIds = new Set<string>();

      // Include self
      visibleIds.add(requesterId);

      // Include manager
      if (requester?.managerId) {
        visibleIds.add(requester.managerId);
      }

      // Include direct reports (if manager)
      if (requester?.isManager) {
        const reports = all.filter((e) => e.managerId === requesterId);
        reports.forEach((r) => visibleIds.add(r.id));
      }

      // Include colleagues (shared projects)
      const projectRows = await this.dataSource.query<{ projectId: string }[]>(
        `SELECT "projectId" FROM project_members WHERE "employeeId" = $1`,
        [requesterId],
      );
      const projectIds = projectRows.map((r) => r.projectId);

      if (projectIds.length > 0) {
        const colleagueRows = await this.dataSource.query<
          { employeeId: string }[]
        >(
          `SELECT DISTINCT "employeeId" FROM project_members WHERE "projectId" = ANY($1)`,
          [projectIds],
        );
        colleagueRows.forEach((r) => visibleIds.add(r.employeeId));
      }

      employees = all.filter((e) => visibleIds.has(e.id));
    }

    return this.statusService.toDtos(employees);
  }

  async findById(id: string): Promise<EmployeeWithStatusDto> {
    const employee = await this.employeeRepo.findById(id);
    if (!employee) throw new NotFoundException(`Employee ${id} not found`);
    return this.statusService.toDto(employee);
  }

  async create(dto: CreateEmployeeDto): Promise<Employee> {
    const existing = await this.employeeRepo.findByEmail(dto.email);
    if (existing) throw new ConflictException('Email already in use');

    const employee = new Employee();
    employee.firstName = dto.firstName;
    employee.lastName = dto.lastName;
    employee.email = dto.email;
    employee.password = await bcrypt.hash(dto.password, 10);
    employee.role = dto.role ?? EmployeeRole.EMPLOYEE;
    employee.isManager = dto.isManager ?? false;
    employee.department = (dto.department as any) ?? null;
    employee.position = (dto.position as any) ?? null;
    employee.managerId = dto.managerId ?? null;
    employee.isActive = true;

    if (employee.managerId) {
      const manager = await this.employeeRepo.findById(employee.managerId);
      if (manager && !manager.isManager) {
        await this.employeeRepo.update(manager.id, { isManager: true });
      }
    }

    return this.employeeRepo.save(employee);
  }

  async update(id: string, dto: UpdateEmployeeDto): Promise<Employee> {
    const employee = await this.findById(id);
    const oldManagerId = employee.managerId;

    const updated = await this.employeeRepo.update(id, dto);

    if (dto.managerId && dto.managerId !== oldManagerId) {
      const manager = await this.employeeRepo.findById(dto.managerId);
      if (manager && !manager.isManager) {
        await this.employeeRepo.update(manager.id, { isManager: true });
      }
    }

    // Optional: if oldManagerId exists, check if they still have reports, if not, could set isManager to false
    // But user said "en el momento que se les asigne como manager ese ismanager es true", didn't specify about removal.
    // Let's keep it simple for now as requested.

    return updated;
  }

  async deactivate(id: string): Promise<Employee> {
    await this.findById(id);
    return this.employeeRepo.update(id, { isActive: false });
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    return this.employeeRepo.delete(id);
  }
}
