import { Injectable, BadRequestException } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { PrismaService } from '../prisma/prisma.service';
import { ExcelParserService } from './excel-parser.service';

@Injectable()
export class UploadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly excelParser: ExcelParserService,
  ) {}

  async importLeadsFromBuffer(file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException(
        'No file uploaded. Please upload a valid .xlsx or .xls file.',
      );
    }

    const { totalRows, validLeads, failedRows } =
      this.excelParser.parseExcelFile(file.buffer);

    let importedCount = 0;
    if (validLeads.length > 0) {
      const result = await this.prisma.lead.createMany({
        data: validLeads,
        skipDuplicates: false,
      });
      importedCount = result.count;
    }

    return {
      success: true,
      message: `Lead import processed successfully. ${importedCount} leads imported, ${failedRows.length} rows failed.`,
      stats: {
        totalRows,
        importedCount,
        failedCount: failedRows.length,
      },
      failedRows,
    };
  }

  generateSampleTemplateBuffer(): Buffer {
    const sampleData = [
      {
        Name: 'Tariq Mehmood',
        Phone: '+92 300 1234567',
        Email: 'tariq.m@example.com',
        Property: 'EverNest Heights - Executive Penthouse',
        Budget: 48500000,
        'Desired Property Size': '3,800 sq ft',
        Purpose: 'Investment',
        'Holding Period': '3-5 Years',
        Source: 'Google Ads',
        Date: '2026-09-15',
      },
      {
        Name: 'Ayesha Chaudhry',
        Phone: '+92 321 9876543',
        Email: 'ayesha.c@example.com',
        Property: 'Green Valley Luxury Villas',
        Budget: 65000000,
        'Desired Property Size': '1 Kanal Villa',
        Purpose: 'Own Use',
        'Holding Period': 'Permanent',
        Source: 'Direct Referral',
        Date: '2026-09-16',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sample Leads');

    worksheet['!cols'] = [
      { wch: 20 },
      { wch: 18 },
      { wch: 25 },
      { wch: 35 },
      { wch: 14 },
      { wch: 22 },
      { wch: 15 },
      { wch: 16 },
      { wch: 18 },
      { wch: 14 },
    ];

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }
}

