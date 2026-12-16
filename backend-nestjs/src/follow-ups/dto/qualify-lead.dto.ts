import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class QualifyLeadDto {
  @IsOptional()
  @IsString()
  callStatus?: string;

  @IsOptional()
  @IsString()
  callDuration?: string;

  @IsOptional()
  budget?: string | number;

  @IsOptional()
  @IsString()
  desiredPropertySize?: string;

  @IsOptional()
  @IsString()
  holdingPeriod?: string;

  @IsOptional()
  @IsString()
  purpose?: string;

  @IsOptional()
  @IsString()
  decisionMaker?: string;

  @IsOptional()
  @IsString()
  followUpDate?: string;

  @IsOptional()
  @IsString()
  followUpNotes?: string;

  @IsOptional()
  @IsString()
  firstResponseComment?: string;

  @IsOptional()
  @IsString()
  comment?: string;

  @IsOptional()
  @IsBoolean()
  isFirstResponse?: boolean;

  @IsOptional()
  @IsString()
  editingActivityId?: string;

  @IsOptional()
  @IsString()
  followUpId?: string;

  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsBoolean()
  assistanceRequested?: boolean;

  @IsOptional()
  @IsString()
  assistanceTarget?: string;

  @IsOptional()
  @IsString()
  assistanceNotes?: string;
}

