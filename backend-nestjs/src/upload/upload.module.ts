import { Module } from '@nestjs/common';
import { ExcelParserService } from './excel-parser.service';
import { UploadService } from './upload.service';

@Module({
  providers: [ExcelParserService, UploadService],
  exports: [ExcelParserService, UploadService],
})
export class UploadModule {}

