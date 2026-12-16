import multer from 'multer';

// Use MemoryStorage so Excel file is parsed directly without cluttering disk
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const isXlsxExt = file.originalname.toLowerCase().endsWith('.xlsx');
  const isXlsxMime = file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                     file.mimetype === 'application/octet-stream';

  if (isXlsxExt || isXlsxMime) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only .xlsx Excel files are allowed for import.'), false);
  }
};

export const uploadExcel = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB limit
  },
});
