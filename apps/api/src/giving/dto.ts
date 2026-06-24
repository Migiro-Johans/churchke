import { ContributionChannel } from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export const GIFT_FREQUENCIES = ['WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'QUARTERLY', 'ANNUALLY'] as const;
export const RECURRING_STATUSES = ['ACTIVE', 'PAUSED', 'CANCELLED'] as const;

// Online channels a member may self-select when giving (no cash/bulk-upload).
const ONLINE_CHANNELS: ContributionChannel[] = [
  ContributionChannel.ONLINE,
  ContributionChannel.CARD,
  ContributionChannel.MPESA
];

export class GiveOnceDto {
  @IsString()
  fundId!: string;

  @IsNumber()
  @Min(1)
  amount!: number;

  @IsOptional()
  @IsIn(ONLINE_CHANNELS)
  channel?: ContributionChannel;
}

export class CreateRecurringGiftDto {
  @IsString()
  fundId!: string;

  @IsNumber()
  @Min(1)
  amount!: number;

  @IsIn(GIFT_FREQUENCIES)
  frequency!: (typeof GIFT_FREQUENCIES)[number];

  @IsOptional()
  @IsIn(ONLINE_CHANNELS)
  channel?: ContributionChannel;

  @IsOptional()
  @IsDateString()
  startDate?: string;
}

export class UpdateRecurringGiftDto {
  @IsIn(RECURRING_STATUSES)
  status!: (typeof RECURRING_STATUSES)[number];
}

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
