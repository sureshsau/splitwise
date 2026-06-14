// src/services/import.service.js
// CSV Import Engine with Anomaly Detection
// CSV stays in memory - never written to disk
const { parse } = require('csv-parse/sync');
const { parseISO, isValid, isBefore, isAfter } = require('date-fns');
const prisma = require('../config/database');
const { calculateSplits } = require('./expense.service');

// ─── Parse CSV Buffer in Memory ────────────────────────────────────────
const parseCSVBuffer = (buffer) => {
  const records = parse(buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    cast: true,
  });
  return records;
};

// ─── Anomaly Detection Engine ──────────────────────────────────────────
const detectAnomalies = async ({ row, rowIndex, groupId, allRows, existingExpenses, groupMembers, joinDates }) => {
  const anomalies = [];

  // 1. MISSING_AMOUNT
  if (!row.amount && row.amount !== 0) {
    anomalies.push({
      type: 'MISSING_AMOUNT',
      severity: 'ERROR',
      description: `Row ${rowIndex + 1}: Amount is missing`,
      suggestedAction: 'Provide a valid amount',
    });
  }

  // 2. NEGATIVE_AMOUNT
  if (row.amount !== undefined && parseFloat(row.amount) < 0) {
    anomalies.push({
      type: 'NEGATIVE_AMOUNT',
      severity: 'ERROR',
      description: `Row ${rowIndex + 1}: Amount is negative (${row.amount})`,
      suggestedAction: 'Check if this is a settlement logged as an expense',
    });
  }

  // 3. SETTLEMENT_AS_EXPENSE — amount very small or description contains "settle/paid back"
  const settlementKeywords = /settle|paid back|repay|reimburs/i;
  if (row.description && settlementKeywords.test(row.description)) {
    anomalies.push({
      type: 'SETTLEMENT_AS_EXPENSE',
      severity: 'WARNING',
      description: `Row ${rowIndex + 1}: "${row.description}" looks like a settlement, not an expense`,
      suggestedAction: 'Consider using the settlement module instead',
    });
  }

  // 4. INVALID_DATE
  let parsedDate = null;
  if (row.date) {
    parsedDate = parseISO(row.date);
    if (!isValid(parsedDate)) {
      anomalies.push({
        type: 'INVALID_DATE',
        severity: 'ERROR',
        description: `Row ${rowIndex + 1}: Date "${row.date}" is not a valid date`,
        suggestedAction: 'Use format YYYY-MM-DD',
      });
    }
  } else {
    anomalies.push({
      type: 'INVALID_DATE',
      severity: 'WARNING',
      description: `Row ${rowIndex + 1}: Date is missing`,
      suggestedAction: 'Add a date to the expense',
    });
  }

  // 5. MISSING_PAYER
  if (!row.paidBy && !row.paid_by) {
    anomalies.push({
      type: 'MISSING_PAYER',
      severity: 'ERROR',
      description: `Row ${rowIndex + 1}: Payer (paid_by) is missing`,
      suggestedAction: 'Specify who paid for this expense',
    });
  }

  // 6. UNKNOWN_USER / MISSING_MEMBER
  const payerEmail = (row.paidBy || row.paid_by || '').toLowerCase().trim();
  const memberEmails = groupMembers.map((m) => m.user.email.toLowerCase());
  if (payerEmail && !memberEmails.includes(payerEmail)) {
    anomalies.push({
      type: 'UNKNOWN_USER',
      severity: 'ERROR',
      description: `Row ${rowIndex + 1}: Payer "${payerEmail}" is not a group member`,
      suggestedAction: 'Invite this user to the group or correct the email',
    });
  }

  // 7. EXPENSE_BEFORE_JOINING / EXPENSE_AFTER_LEAVING
  if (parsedDate && isValid(parsedDate) && payerEmail) {
    const member = groupMembers.find((m) => m.user.email.toLowerCase() === payerEmail);
    if (member) {
      if (isBefore(parsedDate, new Date(member.joinedAt))) {
        anomalies.push({
          type: 'EXPENSE_BEFORE_JOINING',
          severity: 'WARNING',
          description: `Row ${rowIndex + 1}: Expense date ${row.date} is before ${payerEmail} joined the group (${member.joinedAt.toISOString().split('T')[0]})`,
          suggestedAction: 'Verify the expense date is correct',
        });
      }
      if (member.leftAt && isAfter(parsedDate, new Date(member.leftAt))) {
        anomalies.push({
          type: 'EXPENSE_AFTER_LEAVING',
          severity: 'ERROR',
          description: `Row ${rowIndex + 1}: Expense date ${row.date} is after ${payerEmail} left the group`,
          suggestedAction: 'This expense may be invalid',
        });
      }
    }
  }

  // 8. DUPLICATE_EXPENSE — exact match in existing expenses
  const normalizedTitle = (row.title || row.description || '').toLowerCase().trim();
  const isDuplicate = existingExpenses.some((e) => {
    const sameTitle = e.title.toLowerCase().trim() === normalizedTitle;
    const sameAmount = Math.abs(parseFloat(e.amount) - parseFloat(row.amount)) < 0.01;
    const sameDate = parsedDate && e.date &&
      Math.abs(new Date(e.date) - parsedDate) < 86400000; // within 1 day
    return sameTitle && sameAmount && sameDate;
  });

  if (isDuplicate) {
    anomalies.push({
      type: 'DUPLICATE_EXPENSE',
      severity: 'ERROR',
      description: `Row ${rowIndex + 1}: "${normalizedTitle}" for ${row.amount} already exists in the group`,
      suggestedAction: 'Skip this row or merge with existing expense',
    });
  }

  // 9. NEAR_DUPLICATE — same title, amount within 5%
  const nearDuplicate = existingExpenses.find((e) => {
    const sameTitle = e.title.toLowerCase().trim() === normalizedTitle;
    const amountDiff = Math.abs(parseFloat(e.amount) - parseFloat(row.amount));
    const amountPct = amountDiff / parseFloat(e.amount);
    return sameTitle && amountPct < 0.05 && !isDuplicate;
  });

  if (nearDuplicate && !isDuplicate) {
    anomalies.push({
      type: 'NEAR_DUPLICATE',
      severity: 'WARNING',
      description: `Row ${rowIndex + 1}: Similar expense "${nearDuplicate.title}" for ${nearDuplicate.amount} exists (amount differs by < 5%)`,
      suggestedAction: 'Check if this is a duplicate with slightly different amount',
    });
  }

  // 10. DUPLICATE within current CSV batch
  const csvDuplicate = allRows.findIndex((r, i) => {
    if (i >= rowIndex) return false;
    const rTitle = (r.title || r.description || '').toLowerCase().trim();
    const rAmount = parseFloat(r.amount);
    return rTitle === normalizedTitle && Math.abs(rAmount - parseFloat(row.amount)) < 0.01;
  });

  if (csvDuplicate >= 0) {
    anomalies.push({
      type: 'DUPLICATE_EXPENSE',
      severity: 'WARNING',
      description: `Row ${rowIndex + 1}: Duplicate of row ${csvDuplicate + 1} in this CSV file`,
      suggestedAction: 'Remove one of the duplicate rows',
    });
  }

  return anomalies;
};

// ─── Upload & Analyze CSV (in memory) ──────────────────────────────────
const uploadAndAnalyzeCSV = async ({ buffer, filename, groupId, userId }) => {
  let records;
  try {
    records = parseCSVBuffer(buffer);
  } catch (err) {
    const error = new Error(`CSV parse error: ${err.message}`);
    error.statusCode = 400;
    throw error;
  }

  if (records.length === 0) {
    const error = new Error('CSV file is empty');
    error.statusCode = 400;
    throw error;
  }

  // Fetch group context
  const [groupMembers, existingExpenses] = await Promise.all([
    prisma.groupMember.findMany({
      where: { groupId },
      include: { user: { select: { id: true, email: true, name: true } } },
    }),
    prisma.expense.findMany({
      where: { groupId },
      select: { id: true, title: true, amount: true, date: true, paidBy: true },
    }),
  ]);

  // Create import job (filePath = just the filename since we don't save it)
  const job = await prisma.importJob.create({
    data: {
      groupId,
      createdBy: userId,
      filename,
      filePath: filename, // Not saving to disk
      status: 'PROCESSING',
      totalRows: records.length,
    },
  });

  // Analyze each row
  let errorRows = 0, warningRows = 0, duplicateRows = 0;
  const rowRecords = [];

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const anomalies = await detectAnomalies({
      row,
      rowIndex: i,
      groupId,
      allRows: records,
      existingExpenses,
      groupMembers,
      joinDates: {},
    });

    const hasDuplicate = anomalies.some((a) => a.type === 'DUPLICATE_EXPENSE');
    const hasError = anomalies.some((a) => a.severity === 'ERROR');
    const hasWarning = anomalies.some((a) => a.severity === 'WARNING');

    let status = 'VALID';
    if (hasDuplicate) { status = 'DUPLICATE'; duplicateRows++; }
    else if (hasError) { status = 'ERROR'; errorRows++; }
    else if (hasWarning) { status = 'WARNING'; warningRows++; }

    rowRecords.push({
      jobId: job.id,
      rowIndex: i,
      rawData: row,
      parsedData: {
        title: row.title || row.description || 'Untitled',
        amount: parseFloat(row.amount) || 0,
        date: row.date,
        paidBy: row.paidBy || row.paid_by,
        category: row.category || 'OTHER',
        description: row.description || row.title,
      },
      status,
      anomalies,
    });
  }

  // Bulk create import rows
  await prisma.importRow.createMany({ data: rowRecords });

  // Update job status
  const updatedJob = await prisma.importJob.update({
    where: { id: job.id },
    data: {
      status: 'REVIEW',
      errorRows,
      warningRows,
      duplicateRows,
    },
    include: { rows: true },
  });

  return updatedJob;
};

// ─── Simulate Import Impact ─────────────────────────────────────────────
const simulateImport = async ({ jobId, groupId, userId }) => {
  const job = await prisma.importJob.findUnique({
    where: { id: jobId },
    include: { rows: { where: { status: { in: ['VALID', 'WARNING'] } } } },
  });

  if (!job) {
    const error = new Error('Import job not found');
    error.statusCode = 404;
    throw error;
  }

  // Get current balances
  const groupMembers = await prisma.groupMember.findMany({
    where: { groupId, leftAt: null },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  // Simulate what balances would be after import
  const balanceChanges = {};
  groupMembers.forEach((m) => {
    balanceChanges[m.userId] = { userId: m.userId, name: m.user.name, change: 0 };
  });

  for (const row of job.rows) {
    if (!row.parsedData) continue;
    const { amount, paidBy } = row.parsedData;
    const payer = groupMembers.find((m) => m.user.email === paidBy);
    if (!payer) continue;

    const perPerson = amount / groupMembers.length;

    groupMembers.forEach((m) => {
      if (m.userId === payer.userId) {
        balanceChanges[m.userId].change += amount - perPerson;
      } else {
        balanceChanges[m.userId].change -= perPerson;
      }
    });
  }

  const simulation = {
    rowsToImport: job.rows.length,
    totalAmount: job.rows.reduce((s, r) => s + (r.parsedData?.amount || 0), 0),
    balanceChanges: Object.values(balanceChanges),
  };

  await prisma.importJob.update({
    where: { id: jobId },
    data: { simulationResult: simulation },
  });

  return simulation;
};

// ─── Commit Import ──────────────────────────────────────────────────────
const commitImport = async ({ jobId, groupId, userId }) => {
  const job = await prisma.importJob.findUnique({
    where: { id: jobId },
    include: {
      rows: { where: { status: { in: ['VALID', 'WARNING'] } } },
      currency: true,
    },
  });

  if (!job) {
    const error = new Error('Import job not found');
    error.statusCode = 404;
    throw error;
  }

  const groupMembers = await prisma.groupMember.findMany({
    where: { groupId, leftAt: null },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  const defaultCurrency = await prisma.group.findUnique({
    where: { id: groupId },
    select: { defaultCurrency: true },
  });
  const currency = await prisma.currency.findUnique({
    where: { code: defaultCurrency.defaultCurrency },
  });

  let importedCount = 0;

  for (const row of job.rows) {
    if (!row.parsedData) continue;

    const { title, amount, date, paidBy, category, description } = row.parsedData;
    const payerMember = groupMembers.find((m) => m.user.email === paidBy);
    if (!payerMember || !amount) continue;

    // Equal split among all members
    const splits = groupMembers.map((m) => ({
      userId: m.userId,
      amount: parseFloat((amount / groupMembers.length).toFixed(2)),
    }));

    try {
      await prisma.expense.create({
        data: {
          groupId,
          paidBy: payerMember.userId,
          createdBy: userId,
          title: title || 'Imported Expense',
          description,
          amount,
          currencyId: currency.id,
          category: category?.toUpperCase() || 'OTHER',
          date: date ? new Date(date) : new Date(),
          splitType: 'EQUAL',
          importJobId: jobId,
          splits: { create: splits },
        },
      });

      await prisma.importRow.update({
        where: { id: row.id },
        data: { status: 'IMPORTED' },
      });

      importedCount++;
    } catch (err) {
      await prisma.importRow.update({
        where: { id: row.id },
        data: { status: 'SKIPPED' },
      });
    }
  }

  const report = {
    imported: importedCount,
    skipped: job.rows.length - importedCount,
    total: job.totalRows,
  };

  const updatedJob = await prisma.importJob.update({
    where: { id: jobId },
    data: {
      status: 'IMPORTED',
      importedRows: importedCount,
      skippedRows: job.rows.length - importedCount,
      importReport: report,
      completedAt: new Date(),
    },
  });

  await prisma.auditLog.create({
    data: {
      groupId, userId,
      action: 'CSV_IMPORTED',
      entityType: 'ImportJob',
      entityId: jobId,
      newValue: report,
    },
  });

  return updatedJob;
};

// ─── Get Job Details ────────────────────────────────────────────────────
const getImportJob = async (jobId) => {
  return prisma.importJob.findUnique({
    where: { id: jobId },
    include: {
      creator: { select: { id: true, name: true } },
      rows: {
        orderBy: { rowIndex: 'asc' },
      },
    },
  });
};

// ─── List Jobs for Group ────────────────────────────────────────────────
const listImportJobs = async (groupId) => {
  return prisma.importJob.findMany({
    where: { groupId },
    include: { creator: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
};

// ─── Update Row Status (approve/skip) ──────────────────────────────────
const updateRowStatus = async ({ rowId, status }) => {
  return prisma.importRow.update({
    where: { id: rowId },
    data: { status },
  });
};

module.exports = {
  uploadAndAnalyzeCSV,
  simulateImport,
  commitImport,
  getImportJob,
  listImportJobs,
  updateRowStatus,
};
