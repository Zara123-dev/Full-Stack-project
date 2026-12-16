import { IsNotEmpty } from 'class-validator';

export class UpdateTaskStatusDto {
  @IsNotEmpty({ message: 'Status is required.' })
  status: string | boolean;
}

