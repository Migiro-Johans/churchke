import { IsOptional, IsString } from 'class-validator';

export class ListAuditLogsDto {
  @IsOptional()
  @IsString()
  take?: string;

  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsString()
  entity?: string;
}
