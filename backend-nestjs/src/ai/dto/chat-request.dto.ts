import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ChatRequestDto {
  @IsNotEmpty({ message: 'Message cannot be empty.' })
  @IsString()
  @MaxLength(2000, { message: 'Message must be 2000 characters or fewer.' })
  message: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  conversationId?: string;
}

