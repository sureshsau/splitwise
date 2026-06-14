// src/controllers/settlement.controller.js
const settlementService = require('../services/settlement.service');
const ApiResponse = require('../utils/apiResponse');

const getGroupSettlements = async (req, res) => {
  const settlements = await settlementService.getGroupSettlements(req.params.groupId);
  return ApiResponse.success(res, settlements);
};

const recordSettlement = async (req, res) => {
  const { payeeId, amount, currencyId, note } = req.body;
  const settlement = await settlementService.recordSettlement({
    groupId: req.params.groupId,
    payerId: req.user.id,
    payeeId, amount, currencyId, note,
    createdBy: req.user.id,
  });
  return ApiResponse.created(res, settlement, 'Payment recorded');
};

const voteOnSettlement = async (req, res) => {
  const { action, comment } = req.body;
  const result = await settlementService.voteOnSettlement({
    settlementId: req.params.settlementId,
    userId: req.user.id,
    action, comment,
  });
  return ApiResponse.success(res, result, `Voted: ${action}`);
};

const commitSettlement = async (req, res) => {
  const result = await settlementService.commitSettlement({
    settlementId: req.params.settlementId,
    userId: req.user.id,
  });
  return ApiResponse.success(res, result, 'Settlement committed');
};

const getRecordedSettlements = async (req, res) => {
  const settlements = await settlementService.getRecordedSettlements(req.params.groupId);
  return ApiResponse.success(res, settlements);
};

module.exports = { getGroupSettlements, recordSettlement, voteOnSettlement, commitSettlement, getRecordedSettlements };
