import { IsOptional, IsString } from 'class-validator';

export class SetFollowUpDto {
  @IsOptional()
  @IsString()
  followUpDate?: string;

  @IsOptional()
  @IsString()
  followUpNotes?: string;

  @IsOptional()
  @IsString()
  callStatus?: string;

  @IsOptional()
  @IsString()
  callDuration?: string;

  @IsOptional()
  @IsString()
  editingActivityId?: string;

  @IsOptional()
  @IsString()
  followUpId?: string;
}

