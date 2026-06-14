// src/controllers/expense.controller.js
const expenseService = require('../services/expense.service');
const ApiResponse = require('../utils/apiResponse');

const createExpense = async (req, res) => {
  const { title, description, amount, currencyId, category, date, splitType, members } = req.body;
  const expense = await expenseService.createExpense({
    groupId: req.params.groupId,
    userId: req.user.id,
    title, description, amount, currencyId, category, date, splitType, members,
  });
  return ApiResponse.created(res, expense, 'Expense created');
};

const listExpenses = async (req, res) => {
  const { page = 1, limit = 20, category, status, from, to, paidBy } = req.query;
  const filters = {};
  if (category) filters.category = category;
  if (status) filters.status = status;
  if (paidBy) filters.paidBy = paidBy;
  if (from || to) {
    filters.date = {};
    if (from) filters.date.gte = new Date(from);
    if (to) filters.date.lte = new Date(to);
  }

  const result = await expenseService.listExpenses({
    groupId: req.params.groupId,
    filters,
    page: parseInt(page),
    limit: parseInt(limit),
  });

  return ApiResponse.paginated(res, result.data, result.pagination);
};

const getExpenseById = async (req, res) => {
  const expense = await expenseService.getExpenseById(req.params.expenseId);
  return ApiResponse.success(res, expense);
};

const updateExpense = async (req, res) => {
  const { members, ...data } = req.body;
  const expense = await expenseService.updateExpense({
    expenseId: req.params.expenseId,
    userId: req.user.id,
    data, members,
  });
  return ApiResponse.success(res, expense, 'Expense updated');
};

const addAttachment = async (req, res) => {
  if (!req.file) return ApiResponse.error(res, 'No file uploaded', 400);
  const attachment = await expenseService.addAttachment({
    expenseId: req.params.expenseId,
    file: req.file,
    folder: 'attachments',
  });
  return ApiResponse.created(res, attachment, 'Attachment added');
};

const raiseDispute = async (req, res) => {
  const { reason } = req.body;
  const dispute = await expenseService.raiseDispute({
    expenseId: req.params.expenseId,
    userId: req.user.id,
    reason,
  });
  return ApiResponse.created(res, dispute, 'Dispute raised');
};

const explainBalance = async (req, res) => {
  const result = await expenseService.explainBalance({
    groupId: req.params.groupId,
    userId: req.user.id,
  });
  return ApiResponse.success(res, result);
};

module.exports = { createExpense, listExpenses, getExpenseById, updateExpense, addAttachment, raiseDispute, explainBalance };
