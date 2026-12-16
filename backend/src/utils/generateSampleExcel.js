import XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sampleData = [
  {
    "Name": "Muhammad Rashid",
    "Phone": "+92 300 4455667",
    "Email": "rashid.commercial@example.com",
    "Property": "EverNest Towers - Retail Plaza 4",
    "Budget": 38000000,
    "Desired Property Size": "2,200 sq ft",
    "Purpose": "Investment",
    "Holding Period": "3-5 Years",
    "Source": "Website Inquiry",
    "Lead Date": "2026-09-15"
  },
  {
    "Name": "Fatima Zahra",
    "Phone": "+92 321 8899000",
    "Email": "fatima.zahra@example.com",
    "Property": "Executive Heights - Corporate Office",
    "Budget": 52000000,
    "Desired Property Size": "4,500 sq ft",
    "Purpose": "Own Use",
    "Holding Period": "5+ Years",
    "Source": "LinkedIn Campaign",
    "Lead Date": "2026-09-14"
  },
  {
    "Name": "Usman Tariq",
    "Phone": "+92 333 1122334",
    "Email": "usman.t@example.com",
    "Property": "Grand Horizon Commercial Complex",
    "Budget": 75000000,
    "Desired Property Size": "Full Floor Suite",
    "Purpose": "Investment",
    "Holding Period": "5 Years",
    "Source": "Direct Walk-in",
    "Lead Date": "2026-09-13"
  },
  {
    "Name": "Saima Malik",
    "Phone": "+92 302 7788990",
    "Email": "saima.malik@example.com",
    "Property": "EverNest Penthouse Collection",
    "Budget": 42000000,
    "Desired Property Size": "3,000 sq ft",
    "Purpose": "Own Use",
    "Holding Period": "Permanent",
    "Source": "Facebook Lead Form",
    "Lead Date": "2026-09-12"
  },
  {
    "Name": "Failed Row Example (No Phone & No Email)",
    "Phone": "",
    "Email": "",
    "Property": "Commercial Hub Plot 12",
    "Budget": 12000000,
    "Desired Property Size": "1,000 sq ft",
    "Purpose": "Investment",
    "Holding Period": "1 Year",
    "Source": "Billboard",
    "Lead Date": "2026-09-10"
  }
];

const worksheet = XLSX.utils.json_to_sheet(sampleData);
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, "Sample Leads");

const publicDir = path.resolve(__dirname, '../../../frontend/public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

const outputPath = path.join(publicDir, 'sample_leads_template.xlsx');
XLSX.writeFile(workbook, outputPath);
console.log(`✅ Sample Excel file created at: ${outputPath}`);
