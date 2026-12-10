const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { s3Storage } = require('../config/awsClients');
const inventoryDao = require('../dao/inventoryDao');
const taskDao = require('../dao/taskDao');
const auditService = require('./auditService');
const { BadRequestError, NotFoundError } = require('../utils/errors');

const uploadService = {
  uploadAttachment: async ({ file, entityType, entityId, actor }) => {
    if (!file) {
      throw new BadRequestError('No file provided');
    }

    const safeExt = path.extname(file.originalname || '').toLowerCase();
    const s3Key = `uploads/${entityType ? entityType.toLowerCase() : 'general'}/${uuidv4()}${safeExt}`;

    await s3Storage.uploadPrivateObject({
      key: s3Key,
      body: file.buffer,
      contentType: file.mimetype,
    });

    if (entityType === 'INVENTORY' && entityId) {
      const item = await inventoryDao.findById(entityId);
      if (!item) throw new NotFoundError('Inventory item not found for attachment');
      await inventoryDao.putItem({ ...item, attachmentKey: s3Key, updatedAt: new Date().toISOString() });
    } else if (entityType === 'TASK' && entityId) {
      const task = await taskDao.findById(entityId);
      if (!task) throw new NotFoundError('Task not found for attachment');
      await taskDao.putTask({ ...task, attachmentKey: s3Key, updatedAt: new Date().toISOString() });
    }

    await auditService.logAction({
      actor,
      action: 'FILE_UPLOADED_PRIVATE_S3',
      entityType: entityType || 'FILE',
      entityId: entityId || s3Key,
      after: {
        s3Key,
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
    });

    const downloadUrl = await s3Storage.getPresignedDownloadUrl({ key: s3Key });

    return {
      s3Key,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      downloadUrl,
    };
  },

  getPresignedUrl: async (s3Key) => {
    if (!s3Key || s3Key.includes('..')) {
      throw new BadRequestError('Invalid S3 object key');
    }
    const url = await s3Storage.getPresignedDownloadUrl({ key: s3Key });
    return { s3Key, url, expiresInSeconds: 300 };
  },
};

module.exports = uploadService;
