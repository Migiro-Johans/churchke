import { DeptRole, RequestStatus } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min
} from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  name!: string;

  @IsString()
  orgUnitId!: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  objectives?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  budget?: number;

  @IsOptional()
  @IsString()
  leaderId?: string;
}

export class UpdateDepartmentDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  objectives?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  budget?: number;

  @IsOptional()
  @IsString()
  leaderId?: string;
}

export class AddDepartmentMemberDto {
  @IsString()
  memberId!: string;

  @IsOptional()
  @IsEnum(DeptRole)
  role?: DeptRole;
}

export class CreateActivityDto {
  @IsString()
  title!: string;

  @IsInt()
  churchYear!: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDateString()
  activityDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budgetedAmount?: number;

  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;
}

export class UpdateActivityDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  actualAmount?: number;

  @IsOptional()
  @IsDateString()
  activityDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budgetedAmount?: number;
}
