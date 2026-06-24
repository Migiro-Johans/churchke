import { Gender } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateMemberDto {
  @IsString()
  orgUnitId!: string;

  @IsString()
  memberNumber!: string;

  @IsString()
  fullName!: string;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  occupation?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  emergencyContact?: string;

  // Free-text status key validated against the tenant's MemberStatusDefinition
  // (denomination-agnostic), not a fixed enum.
  @IsOptional()
  @IsString()
  status?: string;
}
