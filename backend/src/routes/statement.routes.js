// src/routes/statement.routes.js
const router = require('express').Router({ mergeParams: true });
const statementController = require('../controllers/statement.controller');
const { authenticate, requireVerified, requireGroupMember, requireRole } = require('../middlewares/auth.middleware');
const { uploadStatement } = require('../middlewares/upload.middleware');
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate.middleware');

router.use(authenticate, requireVerified, requireGroupMember);

// Upload statement
router.post('/',
  uploadStatement.single('proof'),
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be positive'),
    body('currencyId').notEmpty().withMessage('Currency is required'),
  ],
  validate,
  statementController.createStatement
);

// Get statements
router.get('/', statementController.getGroupStatements);
router.get('/:statementId', statementController.getStatementById);

// Vote on statement
router.post('/:statementId/vote',
  [body('action').isIn(['APPROVE', 'REJECT']).withMessage('Action must be APPROVE or REJECT')],
  validate,
  statementController.voteOnStatement
);

// Commit statement
router.post('/:statementId/commit',
  requireRole('ADMIN', 'OWNER'),
  statementController.commitStatement
);

module.exports = router;
