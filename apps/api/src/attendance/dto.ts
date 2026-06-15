import { ArrayNotEmpty, IsArray, IsDateString, IsOptional, IsString } from 'class-validator';

export class CheckInDto {
  @IsString()
  eventId!: string;

  @IsString()
  memberId!: string;

  @IsOptional()
  @IsString()
  method?: string;
}

export class BulkCheckInDto {
  @IsString()
  eventId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  memberIds!: string[];

  @IsOptional()
  @IsString()
  method?: string;
}
