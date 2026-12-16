import { Injectable } from '@nestjs/common';
import * as XLSX from 'xlsx';

@Injectable()
export class ExcelParserService {
  private normalizeHeader(header: string): string {
    if (!header) return '';
    const clean = String(header).toLowerCase().replace(/[^a-z0-9]/g, '');

    if (clean.includes('name')) return 'name';
    if (
      clean.includes('phone') ||
      clean.includes('contact') ||
      clean.includes('mobile')
    )
      return 'phone';
    if (clean.includes('email')) return 'email';
    if (
      clean.includes('city') ||
      clean.includes('location') ||
      clean.includes('area')
    )
      return 'city';
    if (
      clean.includes('size') ||
      clean.includes('sqft') ||
      clean.includes('apartment') ||
      clean.includes('bedroom')
    )
      return 'desiredPropertySize';
    if (clean.includes('project') || clean.includes('property'))
      return 'property';
    if (clean.includes('budg') || clean.includes('price')) return 'budget';
    if (clean.includes('purpose') || clean.includes('intent')) return 'purpose';
    if (clean.includes('holding') || clean.includes('period'))
      return 'holdingPeriod';
    if (
      clean.includes('source') ||
      clean.includes('channel') ||
      clean.includes('platform')
    )
      return 'source';
    if (clean.includes('date')) return 'leadDate';

    return header;
  }

  private parseBudget(val: unknown): string | null {
    if (val === null || val === undefined || val === '') return null;
    return String(val).trim();
  }

  parseExcelFile(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new Error('Excel file contains no worksheets.');
    }

    const sheet = workbook.Sheets[sheetName];
    const rawData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
      defval: '',
    });

    if (!rawData || rawData.length === 0) {
      return {
        totalRows: 0,
        validLeads: [],
        failedRows: [],
      };
    }

    const validLeads: any[] = [];
    const failedRows: any[] = [];

    rawData.forEach((row, index) => {
      const rowNumber = index + 2;
      const errors: string[] = [];
      const normalizedRow: Record<string, any> = {};

      const hasAnyData = Object.values(row).some(
        (v) => v !== null && v !== undefined && String(v).trim() !== '',
      );
      if (!hasAnyData) {
        return;
      }

      Object.keys(row).forEach((key) => {
        const normalizedKey = this.normalizeHeader(key);
        normalizedRow[normalizedKey] = row[key];
      });

      const name = String(normalizedRow.name || '').trim();
      let phone = String(normalizedRow.phone || '').trim();
      if (phone.toLowerCase().startsWith('p:')) {
        phone = phone.slice(2).trim();
      }
      const email = String(normalizedRow.email || '').trim();
      const property = String(
        normalizedRow.property || normalizedRow.project || '',
      ).trim();
      const city = String(normalizedRow.city || '').trim();
      const budget = this.parseBudget(normalizedRow.budget);
      const desiredPropertySize = String(
        normalizedRow.desiredPropertySize || '',
      ).trim();
      const purpose = String(normalizedRow.purpose || '').trim();
      const holdingPeriod = String(normalizedRow.holdingPeriod || '').trim();
      const source = String(
        normalizedRow.source || normalizedRow.platform || '',
      ).trim();
      const leadDate = new Date();

      if (!name) {
        errors.push('Lead Name is missing or empty.');
      }

      if (!phone && !email) {
        errors.push(
          'At least one contact method (Phone or Email) is required.',
        );
      }

      if (errors.length > 0) {
        failedRows.push({
          rowNumber,
          rawData: {
            Name: name || 'N/A',
            Phone: phone || 'N/A',
            Email: email || 'N/A',
            Project: property || 'N/A',
            City: city || 'N/A',
            Budget: budget || 'N/A',
            DesiredSize: desiredPropertySize || 'N/A',
            Source: source || 'N/A',
          },
          errors,
        });
      } else {
        validLeads.push({
          name,
          phone: phone || null,
          email: email || null,
          property: property || null,
          city: city || null,
          budget,
          desiredPropertySize: desiredPropertySize || null,
          purpose: purpose || null,
          holdingPeriod: holdingPeriod || null,
          source: source || 'Excel Import',
          leadDate,
        });
      }
    });

    return {
      totalRows: rawData.length,
      validLeads,
      failedRows,
    };
  }
}

