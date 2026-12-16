import { IsOptional, IsString } from 'class-validator';

export class AssignLeadDto {
  @IsOptional()
  @IsString()
  assignedManagerId?: string | null;

  @IsOptional()
  @IsString()
  assignedSalesRepresentativeId?: string | null;
}

