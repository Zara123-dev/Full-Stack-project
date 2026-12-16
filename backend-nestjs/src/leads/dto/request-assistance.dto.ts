import { IsOptional, IsString } from 'class-validator';

export class RequestAssistanceDto {
  @IsOptional()
  @IsString()
  assistanceTarget?: string;

  @IsOptional()
  @IsString()
  assistanceNotes?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

