import { IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateTaskDto {
  @IsNotEmpty({ message: 'Task Title is required.' })
  @IsString()
  title: string;

  @IsNotEmpty({ message: 'Task Description is required.' })
  @IsString()
  description: string;

  @IsOptional()
  @IsString()
  assignedToId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assignedToIds?: string[];

  @IsOptional()
  @IsBoolean()
  assignAll?: boolean;
}

