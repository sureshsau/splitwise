// src/middlewares/upload.middleware.js
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ─── Local disk storage for images/receipts ─────────────────────────
const uploadsDir = path.join(__dirname, '../../uploads');

// Ensure uploads subdirectories exist at startup
['avatars', 'receipts', 'attachments', 'statements'].forEach((folder) => {
  const dir = path.join(uploadsDir, folder);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const diskStorage = (folder) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(uploadsDir, folder));
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uniqueSuffix}${ext}`);
    },
  });

// ─── Memory storage for CSV (analyze in memory, never write to disk) ─
const memoryStorage = multer.memoryStorage();

const fileFilter = (allowedExts) => (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `File type "${ext}" is not allowed. Allowed types: ${allowedExts.join(', ')}`
      )
    );
  }
};

// Avatar upload → saved to /uploads/avatars/
const uploadAvatar = multer({
  storage: diskStorage('avatars'),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.webp']),
});

// Receipt/proof upload → saved to /uploads/receipts/
const uploadReceipt = multer({
  storage: diskStorage('receipts'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.pdf', '.webp']),
});

// Statement proof → saved to /uploads/statements/
const uploadStatement = multer({
  storage: diskStorage('statements'),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.pdf']),
});

// General attachments → saved to /uploads/attachments/
const uploadAttachment = multer({
  storage: diskStorage('attachments'),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.pdf', '.xlsx', '.xls', '.doc', '.docx']),
});

// CSV import → in MEMORY only, never written to disk
const uploadCSV = multer({
  storage: memoryStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: fileFilter(['.csv']),
});

// Helper to build a URL path the frontend can GET via static serve
const getFileUrl = (folder, filename) => `/uploads/${folder}/${filename}`;

module.exports = {
  uploadAvatar,
  uploadReceipt,
  uploadStatement,
  uploadAttachment,
  uploadCSV,
  getFileUrl,
  uploadsDir,
};
