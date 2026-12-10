const uploadService = require('../services/uploadService');
const localStore = require('../config/localStore');
const { NotFoundError } = require('../utils/errors');

const uploadController = {
  uploadFile: async (req, res, next) => {
    try {
      const data = await uploadService.uploadAttachment({
        file: req.file,
        entityType: req.body.entityType,
        entityId: req.body.entityId,
        actor: req.user,
      });
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  getPresignedUrl: async (req, res, next) => {
    try {
      const data = await uploadService.getPresignedUrl(req.query.key);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  localDownload: async (req, res, next) => {
    try {
      const obj = localStore.getS3Object(req.query.key);
      if (!obj) {
        return next(new NotFoundError('Uploaded object not found in private store'));
      }
      res.setHeader('Content-Type', obj.contentType);
      return res.status(200).send(obj.buffer);
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = uploadController;
