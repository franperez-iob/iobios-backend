import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export class UpsertScheduleDto {
  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ example: '09:00' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'entryTime must be HH:MM' })
  entryTime?: string;

  @ApiPropertyOptional({ example: '14:00' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'lunchOutTime must be HH:MM' })
  lunchOutTime?: string;

  @ApiPropertyOptional({ example: '15:00' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'lunchBackTime must be HH:MM' })
  lunchBackTime?: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'exitTime must be HH:MM' })
  exitTime?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
