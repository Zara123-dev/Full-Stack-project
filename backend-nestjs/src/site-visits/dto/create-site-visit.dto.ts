import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateSiteVisitDto {
  @IsNotEmpty({ message: 'Lead ID is required.' })
  @IsString()
  leadId: string;

  @IsNotEmpty({ message: 'Scheduled date is required.' })
  scheduledDate: string;

  @IsOptional()
  @IsString()
  property?: string;

  @IsOptional()
  @IsString()
  scheduledTime?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;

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
  visitId?: string;
}

