import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateLeadStageDto {
  @IsNotEmpty()
  @IsIn(
    [
      'NEW_LEAD',
      'SITE_VISIT',
      'ACTIVE_NEGOTIATION',
      'CLOSED_DEAL',
      'DISQUALIFIED',
    ],
    { message: 'Invalid stage.' },
  )
  stage: string;

  @IsOptional()
  dealValue?: number | string;

  @IsOptional()
  @IsString()
  closingDate?: string;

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
}

