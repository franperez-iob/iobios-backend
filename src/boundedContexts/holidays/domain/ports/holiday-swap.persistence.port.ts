import { HolidaySwapRequest, SwapRequestStatus } from '../entities/holiday.entity';

export const HOLIDAY_SWAP_PERSISTENCE_PORT = 'HOLIDAY_SWAP_PERSISTENCE_PORT';

export interface IHolidaySwapPersistencePort {
  findAll(): Promise<HolidaySwapRequest[]>;
  findById(id: string): Promise<HolidaySwapRequest | null>;
  findByEmployee(employeeId: string): Promise<HolidaySwapRequest[]>;
  findPending(): Promise<HolidaySwapRequest[]>;
  findByEmployeeAndHoliday(
    employeeId: string,
    publicHolidayId: string,
  ): Promise<HolidaySwapRequest | null>;
  findApprovedByEmployeeAndYear(
    employeeId: string,
    year: number,
  ): Promise<HolidaySwapRequest[]>;
  save(request: HolidaySwapRequest): Promise<HolidaySwapRequest>;
  update(
    id: string,
    data: Partial<HolidaySwapRequest>,
  ): Promise<HolidaySwapRequest>;
  delete(id: string): Promise<void>;
}
