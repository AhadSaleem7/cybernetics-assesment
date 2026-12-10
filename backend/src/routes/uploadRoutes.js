const express = require('express');
const uploadController = require('../controllers/uploadController');
const { authenticate } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/rbacMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  upload.single('file'),
  uploadController.uploadFile
);
router.get('/presigned', uploadController.getPresignedUrl);
router.get('/local-download', uploadController.localDownload);

module.exports = router;
