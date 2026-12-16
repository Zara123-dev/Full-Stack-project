import { IsArray, ArrayNotEmpty, IsOptional, IsString } from 'class-validator';

export class AssignBulkLeadsDto {
  @IsArray({ message: 'No leads selected for assignment.' })
  @ArrayNotEmpty({ message: 'No leads selected for assignment.' })
  @IsString({ each: true })
  leadIds: string[];

  @IsOptional()
  @IsString()
  assignedManagerId?: string | null;

  @IsOptional()
  @IsString()
  assignedSalesRepresentativeId?: string | null;
}

