import { PastoralRequestType, RequestStatus } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreatePastoralRequestDto {
  @IsEnum(PastoralRequestType)
  type!: PastoralRequestType;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  details?: string;

  @IsOptional()
  @IsDateString()
  preferredDate?: string;
}

export class UpdatePastoralRequestDto {
  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @IsOptional()
  @IsString()
  assignedToUserId?: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  resolutionNote?: string;
}
