import { IsArray, ArrayNotEmpty, IsString } from 'class-validator';

export class DeleteBulkLeadsDto {
  @IsArray({ message: 'No lead IDs provided for bulk deletion.' })
  @ArrayNotEmpty({ message: 'No lead IDs provided for bulk deletion.' })
  @IsString({ each: true })
  ids: string[];
}

