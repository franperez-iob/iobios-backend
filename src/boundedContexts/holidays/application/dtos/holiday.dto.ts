import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePublicHolidayDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdatePublicHolidayDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateSwapRequestDto {
  @IsNotEmpty()
  @IsString()
  publicHolidayId: string;

  @IsNotEmpty()
  @IsDateString()
  replacementDate: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class ReviewSwapRequestDto {
  @IsNotEmpty()
  @IsString()
  status: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  reviewNotes?: string;
}
