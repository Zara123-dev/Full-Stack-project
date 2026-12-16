import { IsBoolean, IsNotEmpty, IsString } from 'class-validator';

export class ConfirmActionDto {
  @IsNotEmpty({ message: 'Action ID is required.' })
  @IsString()
  actionId: string;

  @IsBoolean({ message: 'confirmed must be a boolean.' })
  confirmed: boolean;
}

