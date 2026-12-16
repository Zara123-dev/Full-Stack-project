import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class CreateUserDto {
  @Transform(trimValue)
  @IsNotEmpty({ message: 'Name is required.' })
  @IsString()
  name: string;

  @Transform(trimValue)
  @IsNotEmpty({ message: 'Email is required.' })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @Matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, {
    message: 'Please provide a valid email address (e.g., user@example.com).',
  })
  email: string;

  @IsNotEmpty({ message: 'Initial password is required.' })
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters long.' })
  password: string;

  @IsOptional()
  @IsIn(['ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'])
  role?: string;

  @Transform(trimOptional)
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s\-()]{7,20}$/, {
    message: 'Please provide a valid phone number (7-20 digits).',
  })
  phone?: string;
}
