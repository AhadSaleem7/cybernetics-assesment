const multer = require('multer');
const path = require('path');
const { ALLOWED_UPLOAD_MIMES, MAX_UPLOAD_BYTES } = require('../config/constants');
const { BadRequestError } = require('../utils/errors');

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_UPLOAD_MIMES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new BadRequestError('Only PDF, JPG, and PNG files are permitted'));
    }
    return cb(null, true);
  },
});

module.exports = { upload };
