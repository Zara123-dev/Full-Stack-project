import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

const trimOptional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class UpdateProfileDto {
  @Transform(trimOptional)
  @IsOptional()
  @IsString()
  name?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @Matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, {
    message: 'Please provide a valid email address (e.g., user@example.com).',
  })
  email?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @Matches(/^$|^\+?[0-9\s\-()]{7,20}$/, {
    message: 'Please provide a valid phone number (7-20 digits).',
  })
  phone?: string;

  @IsOptional()
  @IsString()
  currentPassword?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'New password must be at least 6 characters long.' })
  newPassword?: string;
}
