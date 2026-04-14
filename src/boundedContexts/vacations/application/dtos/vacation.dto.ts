import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  VacationStatus,
  VacationType,
} from '../../domain/entities/vacation.entity';

export class CreateVacationDto {
  @ApiProperty({ example: '2024-07-01' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2024-07-15' })
  @IsDateString()
  endDate: string;

  @ApiProperty({ enum: VacationType, default: VacationType.HOLIDAY })
  @IsEnum(VacationType)
  type: VacationType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReviewVacationDto {
  @ApiProperty({ enum: [VacationStatus.APPROVED, VacationStatus.REJECTED] })
  @IsEnum([VacationStatus.APPROVED, VacationStatus.REJECTED])
  status: VacationStatus.APPROVED | VacationStatus.REJECTED;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  adminNotes?: string;
}
