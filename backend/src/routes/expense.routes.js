// src/routes/expense.routes.js
const router = require('express').Router({ mergeParams: true });
const expenseController = require('../controllers/expense.controller');
const { authenticate, requireVerified, requireGroupMember, requireRole } = require('../middlewares/auth.middleware');
const { uploadAttachment } = require('../middlewares/upload.middleware');
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate.middleware');

router.use(authenticate, requireVerified, requireGroupMember);

const expenseValidator = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be positive'),
  body('currencyId').notEmpty().withMessage('Currency is required'),
  body('date').isISO8601().withMessage('Valid date required'),
  body('splitType').isIn(['EQUAL','EXACT','PERCENTAGE','SHARES']).withMessage('Invalid split type'),
  body('members').isArray({ min: 1 }).withMessage('At least one member required'),
];

router.post('/', expenseValidator, validate, expenseController.createExpense);
router.get('/', expenseController.listExpenses);
router.get('/balance/explain', expenseController.explainBalance);
router.get('/:expenseId', expenseController.getExpenseById);
router.patch('/:expenseId', requireRole('ADMIN', 'OWNER'), expenseController.updateExpense);
router.post('/:expenseId/attachments', uploadAttachment.single('file'), expenseController.addAttachment);
router.post('/:expenseId/dispute',
  [body('reason').trim().notEmpty().withMessage('Reason is required')],
  validate, expenseController.raiseDispute);

module.exports = router;
