import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateGroupDto {
  @IsString()
  name!: string;

  @IsString()
  orgUnitId!: string;

  // Free-text category: SMALL_GROUP, CELL, BIBLE_STUDY, SUNDAY_SCHOOL,
  // MINISTRY, FELLOWSHIP, YOUTH, PRAYER, etc.
  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  leaderId?: string;

  @IsOptional()
  @IsString()
  meetingDay?: string;

  @IsOptional()
  @IsString()
  meetingTime?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;
}

export class UpdateGroupDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  leaderId?: string;

  @IsOptional()
  @IsString()
  meetingDay?: string;

  @IsOptional()
  @IsString()
  meetingTime?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AddGroupMemberDto {
  @IsString()
  memberId!: string;

  // LEADER / COLEADER / MEMBER
  @IsOptional()
  @IsString()
  role?: string;
}
