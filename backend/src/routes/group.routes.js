// src/routes/group.routes.js
const router = require('express').Router();
const groupController = require('../controllers/group.controller');
const { authenticate, requireVerified, requireRole } = require('../middlewares/auth.middleware');
const { uploadAvatar } = require('../middlewares/upload.middleware');
const { body } = require('express-validator');
const { validate } = require('../middlewares/validate.middleware');

// All group routes require auth + verified email
router.use(authenticate, requireVerified);

// CRUD
router.post('/',
  [body('name').trim().notEmpty().withMessage('Group name is required')],
  validate, groupController.createGroup);

router.get('/', groupController.getUserGroups);

router.get('/:groupId', groupController.getGroupById);

router.patch('/:groupId',
  requireRole('ADMIN', 'OWNER'),
  groupController.updateGroup);

router.post('/:groupId/avatar',
  requireRole('ADMIN', 'OWNER'),
  uploadAvatar.single('avatar'),
  groupController.updateGroupAvatar);

router.delete('/:groupId',
  requireRole('OWNER'),
  groupController.deleteGroup);

// Members
router.post('/:groupId/invite',
  requireRole('ADMIN', 'OWNER'),
  [
    body('email').isEmail().withMessage('Valid email required'),
    body('role').optional().isIn(['ADMIN', 'MEMBER', 'VIEWER']).withMessage('Invalid role'),
  ],
  validate, groupController.inviteMember);

router.get('/invitations/:token/accept',
  groupController.acceptInvitation);

router.patch('/:groupId/members/:userId/role',
  requireRole('ADMIN', 'OWNER'),
  [body('role').isIn(['ADMIN', 'MEMBER', 'VIEWER']).withMessage('Invalid role')],
  validate, groupController.changeMemberRole);

router.delete('/:groupId/members/:userId',
  requireRole('ADMIN', 'OWNER'),
  groupController.removeMember);

// Balances
router.get('/:groupId/balances', groupController.getGroupBalances);

module.exports = router;
