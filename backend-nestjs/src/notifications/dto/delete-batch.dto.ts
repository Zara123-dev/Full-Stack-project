import { IsArray, ArrayNotEmpty, IsString } from 'class-validator';

export class DeleteBatchNotificationsDto {
  @IsArray({ message: 'No notification IDs provided' })
  @ArrayNotEmpty({ message: 'No notification IDs provided' })
  @IsString({ each: true })
  ids: string[];
}

