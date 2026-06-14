// src/controllers/import.controller.js
const importService = require('../services/import.service');
const ApiResponse = require('../utils/apiResponse');

const uploadCSV = async (req, res) => {
  if (!req.file) return ApiResponse.error(res, 'No CSV file uploaded', 400);

  const job = await importService.uploadAndAnalyzeCSV({
    buffer: req.file.buffer,        // memory only - no disk
    filename: req.file.originalname,
    groupId: req.params.groupId,
    userId: req.user.id,
  });

  return ApiResponse.created(res, job, `Analyzed ${job.totalRows} rows — ${job.errorRows} errors, ${job.warningRows} warnings, ${job.duplicateRows} duplicates`);
};

const getImportJob = async (req, res) => {
  const job = await importService.getImportJob(req.params.jobId);
  if (!job) return ApiResponse.notFound(res, 'Import job not found');
  return ApiResponse.success(res, job);
};

const listImportJobs = async (req, res) => {
  const jobs = await importService.listImportJobs(req.params.groupId);
  return ApiResponse.success(res, jobs);
};

const simulateImport = async (req, res) => {
  const result = await importService.simulateImport({
    jobId: req.params.jobId,
    groupId: req.params.groupId,
    userId: req.user.id,
  });
  return ApiResponse.success(res, result, 'Simulation completed — no data committed');
};

const updateRowStatus = async (req, res) => {
  const { status } = req.body;
  const row = await importService.updateRowStatus({ rowId: req.params.rowId, status });
  return ApiResponse.success(res, row, 'Row status updated');
};

const commitImport = async (req, res) => {
  const job = await importService.commitImport({
    jobId: req.params.jobId,
    groupId: req.params.groupId,
    userId: req.user.id,
  });
  return ApiResponse.success(res, job, `Import complete: ${job.importedRows} expenses created`);
};

module.exports = { uploadCSV, getImportJob, listImportJobs, simulateImport, updateRowStatus, commitImport };
