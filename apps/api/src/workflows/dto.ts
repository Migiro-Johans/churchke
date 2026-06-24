import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested
} from 'class-validator';
import { ActionType, AutomationTrigger } from '@prisma/client';

// ---------- Workflows ----------

export class WorkflowStepDto {
  @IsString()
  name!: string;

  // Stable role key whose holder owns this step's task (e.g. 'district_pastor').
  @IsOptional()
  @IsString()
  assigneeRoleKey?: string;

  // Days after entering the step before it is due / advances.
  @IsOptional()
  @IsInt()
  @Min(0)
  dueOffsetDays?: number;

  // Optional automated action fired on entering this step: { type, config }.
  @IsOptional()
  @IsObject()
  autoAction?: Record<string, unknown>;
}

export class CreateWorkflowDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowStepDto)
  steps?: WorkflowStepDto[];
}

export class UpdateWorkflowDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  // When provided, replaces the full ordered step list.
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkflowStepDto)
  steps?: WorkflowStepDto[];
}

export class AddCardDto {
  @IsString()
  memberId!: string;
}

// ---------- Automations ----------

export class AutomationActionDto {
  @IsString()
  type!: ActionType;

  @IsObject()
  config!: Record<string, unknown>;
}

export class CreateAutomationDto {
  @IsString()
  name!: string;

  @IsString()
  triggerType!: AutomationTrigger;

  @IsOptional()
  @IsString()
  formId?: string;

  @IsOptional()
  @IsString()
  responseField?: string;

  @IsOptional()
  @IsString()
  responseValue?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AutomationActionDto)
  actions!: AutomationActionDto[];
}

export class UpdateAutomationDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsString()
  responseField?: string;

  @IsOptional()
  @IsString()
  responseValue?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AutomationActionDto)
  actions?: AutomationActionDto[];
}

// ---------- Tasks ----------

export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  assigneeUserId?: string;
}
