import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested
} from 'class-validator';
import { FormFieldType } from '@prisma/client';

export class FormFieldDto {
  @IsString()
  key!: string;

  @IsString()
  label!: string;

  @IsString()
  type!: FormFieldType;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  // For PROFILE fields: the Member attribute to write (fullName/phone/email/...).
  @IsOptional()
  @IsString()
  profileMapping?: string;

  @IsOptional()
  @IsString()
  conditionalOnFieldId?: string;

  @IsOptional()
  @IsString()
  conditionalValue?: string;
}

export class CreateFormDto {
  @IsString()
  name!: string;

  @IsString()
  slug!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  orgUnitId?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields?: FormFieldDto[];
}

export class UpdateFormDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  // When provided, replaces the full ordered field list.
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields?: FormFieldDto[];
}

export class SubmitFormDto {
  @IsObject()
  answers!: Record<string, unknown>;

  // DPA 2019: explicit lawful-basis capture for public connection cards.
  @IsOptional()
  @IsBoolean()
  consent?: boolean;
}
