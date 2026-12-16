import XLSX from 'xlsx';

/**
 * Normalizes header keys to standard object keys
 */
const normalizeHeader = (header) => {
  if (!header) return '';
  const clean = String(header).toLowerCase().replace(/[^a-z0-9]/g, '');
  
  if (clean.includes('name')) return 'name';
  if (clean.includes('phone') || clean.includes('contact') || clean.includes('mobile')) return 'phone';
  if (clean.includes('email')) return 'email';
  if (clean.includes('city') || clean.includes('location') || clean.includes('area')) return 'city';
  if (clean.includes('size') || clean.includes('sqft') || clean.includes('apartment') || clean.includes('bedroom')) return 'desiredPropertySize';
  if (clean.includes('project') || clean.includes('property')) return 'property';
  if (clean.includes('budg') || clean.includes('price')) return 'budget';
  if (clean.includes('purpose') || clean.includes('intent')) return 'purpose';
  if (clean.includes('holding') || clean.includes('period')) return 'holdingPeriod';
  if (clean.includes('source') || clean.includes('channel') || clean.includes('platform')) return 'source';
  if (clean.includes('date')) return 'leadDate';
  
  return header;
};

/**
 * Parses budget preserving string values as-is (e.g. "pkr_under_15_million")
 */
const parseBudget = (val) => {
  if (val === null || val === undefined || val === '') return null;
  return String(val).trim();
};

/**
 * Parses date string/object supporting DD/MM/YY and DD/MM/YYYY formats
 */
const parseLeadDate = (val, fallbackDate = new Date()) => {
  if (!val) return fallbackDate;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  if (typeof val === 'number') {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + val * 86400000);
    if (!isNaN(d.getTime())) return d;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallbackDate;
    const parts = trimmed.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
    if (parts) {
      let day = parseInt(parts[1], 10);
      let month = parseInt(parts[2], 10) - 1;
      let year = parseInt(parts[3], 10);
      if (year < 100) year += 2000;
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) return d;
    }
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return fallbackDate;
};

/**
 * Parse Excel Buffer and extract valid leads & failure details
 */
export const parseExcelFile = (buffer) => {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Excel file contains no worksheets.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (!rawData || rawData.length === 0) {
    return {
      totalRows: 0,
      validLeads: [],
      failedRows: []
    };
  }

  const validLeads = [];
  const failedRows = [];

  rawData.forEach((row, index) => {
    const rowNumber = index + 2; // Excel 1-based + 1 for header row
    const errors = [];
    const normalizedRow = {};

    // Check if row is completely empty / spacer row
    const hasAnyData = Object.values(row).some(
      (v) => v !== null && v !== undefined && String(v).trim() !== ''
    );
    if (!hasAnyData) {
      return;
    }

    // Map each raw header to normalized key
    Object.keys(row).forEach((key) => {
      const normalizedKey = normalizeHeader(key);
      normalizedRow[normalizedKey] = row[key];
    });

    const name = String(normalizedRow.name || '').trim();
    let phone = String(normalizedRow.phone || '').trim();
    if (phone.toLowerCase().startsWith('p:')) {
      phone = phone.slice(2).trim();
    }
    const email = String(normalizedRow.email || '').trim();
    const property = String(normalizedRow.property || normalizedRow.project || '').trim();
    const city = String(normalizedRow.city || '').trim();
    const budget = parseBudget(normalizedRow.budget);
    const desiredPropertySize = String(normalizedRow.desiredPropertySize || '').trim();
    const purpose = String(normalizedRow.purpose || '').trim();
    const holdingPeriod = String(normalizedRow.holdingPeriod || '').trim();
    const source = String(normalizedRow.source || normalizedRow.platform || '').trim();

    // Lead Date is always the date the Excel file is imported
    const leadDate = new Date();

    // Validation checks
    if (!name) {
      errors.push('Lead Name is missing or empty.');
    }

    if (!phone && !email) {
      errors.push('At least one contact method (Phone or Email) is required.');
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
          Source: source || 'N/A'
        },
        errors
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
        leadDate
      });
    }
  });

  return {
    totalRows: rawData.length,
    validLeads,
    failedRows
  };
};
