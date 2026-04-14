import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IVacationPersistencePort,
  VACATION_PERSISTENCE_PORT,
} from '../../domain/ports/vacation.persistence.port';
import {
  Vacation,
  VacationStatus,
  DeletionRequestStatus,
} from '../../domain/entities/vacation.entity';
import { VacationType } from '../../domain/entities/vacation.entity';
import { CreateVacationDto, ReviewVacationDto } from '../dtos/vacation.dto';
import {
  IEmployeePersistencePort,
  EMPLOYEE_PERSISTENCE_PORT,
} from '../../../employees/domain/ports/employee.persistence.port';
import {
  IProjectPersistencePort,
  PROJECT_PERSISTENCE_PORT,
} from '../../../projects/domain/ports/project.persistence.port';
import { EmployeeRole } from '../../../employees/domain/entities/employee.entity';
import { NotificationUseCases } from '../../../notifications/application/use-cases/notification.use-cases';
import { NotificationType } from '../../../notifications/domain/entities/notification.entity';

@Injectable()
export class VacationUseCases {
  constructor(
    @Inject(VACATION_PERSISTENCE_PORT)
    private readonly vacationRepo: IVacationPersistencePort,
    @Inject(EMPLOYEE_PERSISTENCE_PORT)
    private readonly employeeRepo: IEmployeePersistencePort,
    @Inject(PROJECT_PERSISTENCE_PORT)
    private readonly projectRepo: IProjectPersistencePort,
    private readonly notificationUseCases: NotificationUseCases,
  ) {}

  async findAll(
    reviewerId: string,
    reviewerRole: EmployeeRole,
  ): Promise<Vacation[]> {
    const all = await this.vacationRepo.findAll();
    if (reviewerRole === EmployeeRole.ADMIN) return all;

    const reviewer = await this.employeeRepo.findById(reviewerId);
    if (!reviewer || !reviewer.isManager) return [];

    const reports = await this.employeeRepo.findByManager(reviewerId);
    const reportIds = new Set(reports.map((e) => e.id));
    return all.filter((v) => reportIds.has(v.employeeId));
  }

  async findPending(
    reviewerId: string,
    reviewerRole: EmployeeRole,
  ): Promise<Vacation[]> {
    const pending = await this.vacationRepo.findPending();
    if (reviewerRole === EmployeeRole.ADMIN) return pending;

    const reviewer = await this.employeeRepo.findById(reviewerId);
    if (!reviewer || !reviewer.isManager) return [];

    const reports = await this.employeeRepo.findByManager(reviewerId);
    const reportIds = new Set(reports.map((e) => e.id));
    return pending.filter((v) => reportIds.has(v.employeeId));
  }

  async findByEmployee(employeeId: string): Promise<Vacation[]> {
    return this.vacationRepo.findByEmployee(employeeId);
  }

  async findByEmployeeWithPermission(
    employeeId: string,
    requesterId: string,
    requesterRole: EmployeeRole,
  ): Promise<Vacation[]> {
    // Admins can see anyone's vacations
    if (requesterRole === EmployeeRole.ADMIN) {
      return this.vacationRepo.findByEmployee(employeeId);
    }

    // Employees can see their own vacations
    if (employeeId === requesterId) {
      return this.vacationRepo.findByEmployee(employeeId);
    }

    const requester = await this.employeeRepo.findById(requesterId);
    if (!requester) {
      throw new ForbiddenException('User not found');
    }

    // Managers can see their direct reports' vacations
    if (requester.isManager) {
      const employee = await this.employeeRepo.findById(employeeId);
      if (employee?.managerId === requesterId) {
        return this.vacationRepo.findByEmployee(employeeId);
      }
    }

    // Employees can see their manager's vacations
    if (requester.managerId === employeeId) {
      return this.vacationRepo.findByEmployee(employeeId);
    }

    // Anyone can see vacations of people who share a project
    const requesterProjects =
      await this.projectRepo.findProjectIdsByEmployee(requesterId);
    const targetProjects =
      await this.projectRepo.findProjectIdsByEmployee(employeeId);
    const shareProject = requesterProjects.some((p) =>
      targetProjects.includes(p),
    );
    if (shareProject) {
      return this.vacationRepo.findByEmployee(employeeId);
    }

    throw new ForbiddenException(
      "You do not have permission to view this employee's absences",
    );
  }

  async create(employeeId: string, dto: CreateVacationDto): Promise<Vacation> {
    const employee = await this.employeeRepo.findById(employeeId);
    if (!employee)
      throw new NotFoundException(`Employee ${employeeId} not found`);
    if (!employee.managerId) {
      throw new BadRequestException(
        'You must have a manager assigned before submitting an absence request',
      );
    }

    const vacation = new Vacation();
    vacation.employeeId = employeeId;
    vacation.startDate = new Date(dto.startDate);
    vacation.endDate = new Date(dto.endDate);
    vacation.status = VacationStatus.PENDING;
    vacation.type = dto.type ?? VacationType.HOLIDAY;
    vacation.notes = dto.notes ?? null;
    vacation.adminNotes = null;
    vacation.approvedById = null;
    const saved = await this.vacationRepo.save(vacation);

    // Notify manager about new vacation request
    const fmtEs = (d: string) => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    const fmtEn = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    await this.notificationUseCases.create(
      employee.managerId,
      NotificationType.VACATION_REQUESTED,
      JSON.stringify({ es: 'Nueva solicitud de ausencia', en: 'New absence request' }),
      JSON.stringify({
        es: `${employee.fullName} ha solicitado tiempo libre del ${fmtEs(dto.startDate)} al ${fmtEs(dto.endDate)}`,
        en: `${employee.fullName} has requested time off from ${fmtEn(dto.startDate)} to ${fmtEn(dto.endDate)}`,
      }),
      saved.id,
    );

    return saved;
  }

  async review(
    id: string,
    reviewerId: string,
    reviewerRole: EmployeeRole,
    dto: ReviewVacationDto,
  ): Promise<Vacation> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);

    if (reviewerRole !== EmployeeRole.ADMIN) {
      const reviewer = await this.employeeRepo.findById(reviewerId);
      if (!reviewer || !reviewer.isManager) {
        throw new ForbiddenException(
          'Only admins or managers can review vacations',
        );
      }
      const employee = await this.employeeRepo.findById(vacation.employeeId);
      if (!employee || employee.managerId !== reviewerId) {
        throw new ForbiddenException(
          'You can only review vacations for your direct reports',
        );
      }
    }

    const result = await this.vacationRepo.update(id, {
      status: dto.status,
      approvedById: reviewerId,
      adminNotes: dto.adminNotes ?? null,
    });

    // Update employee vacation days if approving
    if (dto.status === VacationStatus.APPROVED) {
      const employee = await this.employeeRepo.findById(vacation.employeeId);
      if (employee) {
        const workingDays = this.calculateWorkingDays(
          vacation.startDate,
          vacation.endDate,
        );
        const currentYear = new Date().getFullYear();

        // Reset days if year changed
        const vacationYear = new Date(vacation.startDate).getFullYear();
        if (employee.vacationDaysYear !== vacationYear) {
          employee.vacationDaysUsed = workingDays;
          employee.vacationDaysYear = vacationYear;
        } else {
          employee.vacationDaysUsed += workingDays;
        }

        await this.employeeRepo.update(vacation.employeeId, employee);
      }
    }

    // Notify employee about review result
    const notifType = dto.status === VacationStatus.APPROVED
      ? NotificationType.VACATION_APPROVED
      : NotificationType.VACATION_REJECTED;
    const titleEs = dto.status === VacationStatus.APPROVED ? 'Solicitud de ausencia aprobada' : 'Solicitud de ausencia rechazada';
    const titleEn = dto.status === VacationStatus.APPROVED ? 'Absence request approved' : 'Absence request rejected';
    const msgEs = dto.status === VacationStatus.APPROVED ? 'Tu solicitud de ausencia ha sido aprobada' : 'Tu solicitud de ausencia ha sido rechazada';
    const msgEn = dto.status === VacationStatus.APPROVED ? 'Your absence request has been approved' : 'Your absence request has been rejected';
    await this.notificationUseCases.create(
      vacation.employeeId,
      notifType,
      JSON.stringify({ es: titleEs, en: titleEn }),
      JSON.stringify({ es: msgEs, en: msgEn }),
      id,
    );

    return result;
  }

  private calculateWorkingDays(
    startDate: Date | string,
    endDate: Date | string,
  ): number {
    const start = new Date(startDate);
    const end = new Date(endDate);
    let count = 0;
    const current = new Date(start);

    while (current <= end) {
      const day = current.getDay();
      if (day !== 0 && day !== 6) count++; // Skip Sunday (0) and Saturday (6)
      current.setDate(current.getDate() + 1);
    }
    return count;
  }

  async requestDeletion(
    id: string,
    requesterId: string,
    notes?: string,
    deletionDate?: string,
  ): Promise<Vacation> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);

    // Only the employee who created the vacation can request deletion
    if (vacation.employeeId !== requesterId) {
      throw new ForbiddenException(
        'You can only request deletion of your own vacations',
      );
    }

    // Only approved vacations can be deleted
    if (vacation.status !== VacationStatus.APPROVED) {
      throw new BadRequestException('Only approved vacations can be deleted');
    }

    // ✅ PARTIAL DELETION LOGIC
    // If deletionDate is provided, split the vacation period
    if (deletionDate) {
      const dateToDelete = new Date(deletionDate);
      const vacStart = new Date(vacation.startDate);
      const vacEnd = new Date(vacation.endDate);

      // Check if deletion date falls within vacation period
      if (dateToDelete >= vacStart && dateToDelete <= vacEnd) {
        // Case 1: The user wants to delete ONLY a specific day within the range
        // Example: Vacation Aug 1-15, wants to delete day 7
        // Result: Create two new vacations (1-6 and 8-15) and mark the original for deletion

        const beforeDate = new Date(dateToDelete);
        beforeDate.setDate(beforeDate.getDate() - 1); // Day before

        const afterDate = new Date(dateToDelete);
        afterDate.setDate(afterDate.getDate() + 1); // Day after

        // ✅ Create vacation for the days BEFORE the day to delete (if any)
        if (beforeDate >= vacStart) {
          const vacationBefore = new Vacation();
          vacationBefore.employeeId = vacation.employeeId;
          vacationBefore.startDate = vacation.startDate;
          vacationBefore.endDate = beforeDate;
          vacationBefore.status = VacationStatus.APPROVED;
          vacationBefore.type = vacation.type;
          vacationBefore.approvedById = vacation.approvedById;
          vacationBefore.notes = vacation.notes ? `${vacation.notes} (partial - before deletion of ${deletionDate})` : null;
          vacationBefore.adminNotes = null;
          vacationBefore.deletionRequestStatus = DeletionRequestStatus.NONE;
          vacationBefore.deletionRequestNotes = null;
          vacationBefore.deletionApprovedById = null;
          await this.vacationRepo.save(vacationBefore);
        }

        // ✅ Create vacation for the days AFTER the day to delete (if any)
        if (afterDate <= vacEnd) {
          const vacationAfter = new Vacation();
          vacationAfter.employeeId = vacation.employeeId;
          vacationAfter.startDate = afterDate;
          vacationAfter.endDate = vacation.endDate;
          vacationAfter.status = VacationStatus.APPROVED;
          vacationAfter.type = vacation.type;
          vacationAfter.approvedById = vacation.approvedById;
          vacationAfter.notes = vacation.notes ? `${vacation.notes} (partial - after deletion of ${deletionDate})` : null;
          vacationAfter.adminNotes = null;
          vacationAfter.deletionRequestStatus = DeletionRequestStatus.NONE;
          vacationAfter.deletionRequestNotes = null;
          vacationAfter.deletionApprovedById = null;
          await this.vacationRepo.save(vacationAfter);
        }

        // ✅ Mark the original vacation for deletion
        // The admin will know this can be fully deleted
        return this.vacationRepo.update(id, {
          deletionRequestStatus: DeletionRequestStatus.PENDING,
          deletionRequestNotes: notes 
            ? `Requested to delete specific day: ${deletionDate}. ${notes}`
            : `Requested to delete specific day: ${deletionDate}`,
        });
      }
    }

    // If no deletionDate or it falls outside the range, mark the entire vacation for deletion
    return this.vacationRepo.update(id, {
      deletionRequestStatus: DeletionRequestStatus.PENDING,
      deletionRequestNotes: notes ?? null,
    });
  }

  async approveDeletion(
    id: string,
    approverId: string,
    approverRole: EmployeeRole,
  ): Promise<void> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);

    if (vacation.deletionRequestStatus !== DeletionRequestStatus.PENDING) {
      throw new BadRequestException(
        'This vacation does not have a pending deletion request',
      );
    }

    // Only admin or the manager of the employee can approve deletion
    if (approverRole !== EmployeeRole.ADMIN) {
      const approver = await this.employeeRepo.findById(approverId);
      if (!approver || !approver.isManager) {
        throw new ForbiddenException(
          'Only admins or managers can approve deletion requests',
        );
      }
      const employee = await this.employeeRepo.findById(vacation.employeeId);
      if (!employee || employee.managerId !== approverId) {
        throw new ForbiddenException(
          'You can only approve deletion requests for your direct reports',
        );
      }
    }

    // Decrement vacation days before deleting
    const employee = await this.employeeRepo.findById(vacation.employeeId);
    if (employee) {
      const workingDays = this.calculateWorkingDays(
        vacation.startDate,
        vacation.endDate,
      );
      employee.vacationDaysUsed = Math.max(
        0,
        employee.vacationDaysUsed - workingDays,
      );
      await this.employeeRepo.update(vacation.employeeId, employee);
    }

    // Delete the vacation
    await this.vacationRepo.delete(id);
  }

  async rejectDeletion(
    id: string,
    rejectorId: string,
    rejectorRole: EmployeeRole,
  ): Promise<Vacation> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);

    if (vacation.deletionRequestStatus !== DeletionRequestStatus.PENDING) {
      throw new BadRequestException(
        'This vacation does not have a pending deletion request',
      );
    }

    // Only admin or the manager of the employee can reject deletion
    if (rejectorRole !== EmployeeRole.ADMIN) {
      const rejector = await this.employeeRepo.findById(rejectorId);
      if (!rejector || !rejector.isManager) {
        throw new ForbiddenException(
          'Only admins or managers can reject deletion requests',
        );
      }
      const employee = await this.employeeRepo.findById(vacation.employeeId);
      if (!employee || employee.managerId !== rejectorId) {
        throw new ForbiddenException(
          'You can only reject deletion requests for your direct reports',
        );
      }
    }

    return this.vacationRepo.update(id, {
      deletionRequestStatus: DeletionRequestStatus.REJECTED,
    });
  }

  async cancelRequest(id: string, employeeId: string): Promise<void> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);
    if (vacation.employeeId !== employeeId) {
      throw new ForbiddenException('You can only cancel your own requests');
    }
    if (vacation.status !== VacationStatus.PENDING) {
      throw new BadRequestException('Can only cancel pending requests');
    }
    return this.vacationRepo.delete(id);
  }

  async cancelDeletionRequest(
    id: string,
    employeeId: string,
  ): Promise<Vacation> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);
    if (vacation.employeeId !== employeeId) {
      throw new ForbiddenException(
        'You can only cancel your own deletion requests',
      );
    }
    if (vacation.deletionRequestStatus !== DeletionRequestStatus.PENDING) {
      throw new BadRequestException(
        'Can only cancel pending deletion requests',
      );
    }
    return this.vacationRepo.update(id, {
      deletionRequestStatus: DeletionRequestStatus.NONE,
    });
  }

  async delete(id: string): Promise<void> {
    const vacation = await this.vacationRepo.findById(id);
    if (!vacation)
      throw new NotFoundException(`Vacation request ${id} not found`);
    return this.vacationRepo.delete(id);
  }

  async getQuotaInfo(
    employeeId: string,
  ): Promise<{ used: number; remaining: number; max: number }> {
    const MAX_DAYS = 25;
    const employee = await this.employeeRepo.findById(employeeId);
    if (!employee)
      throw new NotFoundException(`Employee ${employeeId} not found`);

    const currentYear = new Date().getFullYear();

    // Reset quota if year changed
    if (employee.vacationDaysYear !== currentYear) {
      employee.vacationDaysUsed = 0;
      employee.vacationDaysYear = currentYear;
      await this.employeeRepo.update(employeeId, employee);
    }

    return {
      used: employee.vacationDaysUsed,
      remaining: Math.max(0, MAX_DAYS - employee.vacationDaysUsed),
      max: MAX_DAYS,
    };
  }

  async syncAllEmployeeQuotas(): Promise<{ synced: number }> {
    const MAX_DAYS = 25;
    const currentYear = new Date().getFullYear();

    // Get all employees
    const allEmployees = (await this.employeeRepo.findAll?.()) || [];

    // For each employee, recalculate their vacation days
    let syncedCount = 0;
    for (const employee of allEmployees) {
      const vacations = await this.vacationRepo.findByEmployee(employee.id);

      // Count only APPROVED vacations in the current year
      let usedDays = 0;
      for (const vacation of vacations) {
        if (vacation.status !== VacationStatus.APPROVED) continue;
        if (vacation.deletionRequestStatus === DeletionRequestStatus.APPROVED)
          continue;

        const startYear = new Date(vacation.startDate).getFullYear();
        const endYear = new Date(vacation.endDate).getFullYear();
        if (startYear !== currentYear || endYear !== currentYear) continue;

        usedDays += this.calculateWorkingDays(
          vacation.startDate,
          vacation.endDate,
        );
      }

      if (
        employee.vacationDaysUsed !== usedDays ||
        employee.vacationDaysYear !== currentYear
      ) {
        employee.vacationDaysUsed = usedDays;
        employee.vacationDaysYear = currentYear;
        await this.employeeRepo.update(employee.id, employee);
        syncedCount++;
      }
    }

    return { synced: syncedCount };
  }
}
