import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsString, Matches } from 'class-validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class LoginDto {
  @Transform(trimValue)
  @IsNotEmpty({ message: 'Email address is required.' })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @Matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, {
    message: 'Please provide a valid email address (e.g., user@example.com).',
  })
  email: string;

  @IsNotEmpty({ message: 'Password is required.' })
  @IsString()
  password: string;

  @Transform(trimValue)
  @IsNotEmpty({ message: 'Please select an account role before signing in.' })
  @IsIn(['ADMIN', 'SALES_REPRESENTATIVE'], {
    message: 'Selected role must be ADMIN or SALES_REPRESENTATIVE.',
  })
  role: 'ADMIN' | 'SALES_REPRESENTATIVE';
}
