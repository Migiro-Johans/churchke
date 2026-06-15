import { ContributionChannel } from '@prisma/client';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class RecordContributionDto {
  @IsOptional()
  @IsString()
  memberId?: string;

  @IsOptional()
  @IsString()
  memberNumber?: string;

  @IsOptional()
  @IsString()
  fundId?: string;

  @IsOptional()
  @IsString()
  fundCode?: string;

  @IsNumber()
  @Min(1)
  amount!: number;

  @IsEnum(ContributionChannel)
  channel!: ContributionChannel;

  @IsOptional()
  @IsString()
  externalRef?: string;

  @IsOptional()
  @IsDateString()
  contributionAt?: string;
}

export class ReconcileContributionDto {
  @IsString()
  assetAccountId!: string;

  @IsString()
  revenueAccountId!: string;

  @IsOptional()
  @IsString()
  receiptNumber?: string;
}
