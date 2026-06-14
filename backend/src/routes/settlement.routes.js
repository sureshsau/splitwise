// src/routes/settlement.routes.js
const router = require('express').Router({ mergeParams: true });
const settlementController = require('../controllers/settlement.controller');
const { authenticate, requireVerified, requireGroupMember, requireRole } = require('../middlewares/auth.middleware');
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate.middleware');

router.use(authenticate, requireVerified, requireGroupMember);

// Get computed minimum settlements
router.get('/', settlementController.getGroupSettlements);

// Record a manual payment
router.post('/',
  [
    body('payeeId').notEmpty().withMessage('Payee required'),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be positive'),
    body('currencyId').notEmpty().withMessage('Currency required'),
  ],
  validate, settlementController.recordSettlement);

// Vote (approve/reject)
router.post('/:settlementId/vote',
  [body('action').isIn(['APPROVE', 'REJECT']).withMessage('Action must be APPROVE or REJECT')],
  validate, settlementController.voteOnSettlement);

// Commit (Admin only)
router.post('/:settlementId/commit',
  requireRole('ADMIN', 'OWNER'),
  settlementController.commitSettlement);

// List manual settlements
router.get('/history', settlementController.getRecordedSettlements);

module.exports = router;
