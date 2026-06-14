// src/routes/import.routes.js
const router = require('express').Router({ mergeParams: true });
const importController = require('../controllers/import.controller');
const { authenticate, requireVerified, requireGroupMember, requireRole } = require('../middlewares/auth.middleware');
const { uploadCSV } = require('../middlewares/upload.middleware');
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate.middleware');

router.use(authenticate, requireVerified, requireGroupMember);

router.get('/', importController.listImportJobs);

// Upload CSV → analyzed in memory, never saved to disk
router.post('/upload',
  requireRole('ADMIN', 'OWNER'),
  uploadCSV.single('csv'),
  importController.uploadCSV);

router.get('/:jobId', importController.getImportJob);
router.get('/:jobId/simulate', importController.simulateImport);

router.patch('/:jobId/rows/:rowId',
  requireRole('ADMIN', 'OWNER'),
  [body('status').isIn(['VALID', 'SKIPPED', 'WARNING']).withMessage('Invalid status')],
  validate, importController.updateRowStatus);

router.post('/:jobId/commit',
  requireRole('ADMIN', 'OWNER'),
  importController.commitImport);

module.exports = router;
