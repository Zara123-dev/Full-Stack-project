import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateSiteVisitStatusDto {
  @IsNotEmpty()
  @IsIn(['DUE', 'PENDING', 'COMPLETED', 'NOT_DONE'], {
    message: 'Invalid status. Must be DUE, PENDING, COMPLETED, or NOT_DONE.',
  })
  status: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

