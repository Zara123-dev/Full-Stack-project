import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class CreateLeadDto {
  @Transform(trimValue)
  @IsNotEmpty({ message: 'Lead Name is required.' })
  @IsString()
  name: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, {
    message: 'Please provide a valid phone number (7-20 digits).',
  })
  phone?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @Matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, {
    message: 'Please provide a valid email address (e.g., user@example.com).',
  })
  email?: string;

  @IsOptional()
  @IsString()
  property?: string;

  @IsOptional()
  @IsString()
  project?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  budget?: string | number;

  @IsOptional()
  @IsString()
  desiredPropertySize?: string;

  @IsOptional()
  @IsString()
  purpose?: string;

  @IsOptional()
  @IsString()
  holdingPeriod?: string;

  @IsOptional()
  @IsString()
  decisionMaker?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  leadDate?: string;

  @IsOptional()
  @IsString()
  assignedManagerId?: string;

  @IsOptional()
  @IsString()
  assignedSalesRepresentativeId?: string;
}
