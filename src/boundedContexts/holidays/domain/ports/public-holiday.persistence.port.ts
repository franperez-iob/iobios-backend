import { PublicHoliday } from '../entities/holiday.entity';

export const PUBLIC_HOLIDAY_PERSISTENCE_PORT = 'PUBLIC_HOLIDAY_PERSISTENCE_PORT';

export interface IPublicHolidayPersistencePort {
  findAll(): Promise<PublicHoliday[]>;
  findById(id: string): Promise<PublicHoliday | null>;
  findByYear(year: number): Promise<PublicHoliday[]>;
  save(holiday: PublicHoliday): Promise<PublicHoliday>;
  update(id: string, data: Partial<PublicHoliday>): Promise<PublicHoliday>;
  delete(id: string): Promise<void>;
}
