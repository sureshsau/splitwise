// src/controllers/statement.controller.js
const statementService = require('../services/statement.service');
const ApiResponse = require('../utils/apiResponse');
const { getFileUrl } = require('../middlewares/upload.middleware');

const createStatement = async (req, res) => {
  const { title, description, amount, currencyId } = req.body;
  const proofUrl = req.file ? getFileUrl('statements', req.file.filename) : null;

  const statement = await statementService.createStatement({
    groupId: req.params.groupId,
    title,
    description,
    amount: parseFloat(amount),
    currencyId,
    proofUrl,
    createdBy: req.user.id,
  });

  return ApiResponse.created(res, statement, 'Statement uploaded for approval');
};

const getGroupStatements = async (req, res) => {
  const statements = await statementService.getGroupStatements(req.params.groupId);
  return ApiResponse.success(res, statements);
};

const getStatementById = async (req, res) => {
  const statement = await statementService.getStatementById(req.params.statementId);
  return ApiResponse.success(res, statement);
};

const voteOnStatement = async (req, res) => {
  const { action, comment } = req.body;
  const result = await statementService.voteOnStatement({
    statementId: req.params.statementId,
    userId: req.user.id,
    action,
    comment,
  });

  return ApiResponse.success(res, result, `Voted: ${action}`);
};

const commitStatement = async (req, res) => {
  const result = await statementService.commitStatement({
    statementId: req.params.statementId,
    userId: req.user.id,
  });

  return ApiResponse.success(res, result, 'Statement committed as group expense');
};

module.exports = {
  createStatement,
  getGroupStatements,
  getStatementById,
  voteOnStatement,
  commitStatement,
};
