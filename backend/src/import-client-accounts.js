require('dotenv').config();

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ExcelJS = require('exceljs');
const { canonicalAccountType } = require('./lib/clientAccountTypes');

let sequelize;
let User;
let ClientAccount;
let AuditLog;

const REQUIRED_COLUMNS = ['Email in Trading Platform', 'Account Type'];
const DEFAULT_BATCH_SIZE = 200;
const REPORT_DIR = path.join(__dirname, '..', 'import-reports');

function usage() {
  return [
    'Usage:',
    '  npm run import:client-accounts -- --file /path/accounts.xlsx [--batch-id NAME] [--report-dir PATH]',
    '  npm run import:client-accounts -- --file /path/accounts.xlsx --apply --batch-id NAME --confirm-database DB_NAME',
    '',
    'Dry-run is the default. Existing users and account types are never updated.',
  ].join('\n');
}

function parseArgs(argv) {
  const args = { apply: false, batchSize: DEFAULT_BATCH_SIZE };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') args.apply = true;
    else if (arg === '--file') args.file = argv[++i];
    else if (arg === '--batch-id') args.batchId = argv[++i];
    else if (arg === '--confirm-database') args.confirmDatabase = argv[++i];
    else if (arg === '--report-dir') args.reportDir = argv[++i];
    else if (arg === '--batch-size') args.batchSize = Number(argv[++i]);
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isInteger(args.batchSize) || args.batchSize < 1 || args.batchSize > 500) {
    throw new Error('--batch-size must be an integer between 1 and 500');
  }
  return args;
}

function cellText(cell) {
  if (!cell) return '';
  if (cell.value && typeof cell.value === 'object' && cell.value.text) {
    return String(cell.value.text).trim();
  }
  return String(cell.text ?? cell.value ?? '').trim();
}

function normalizeHeader(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function readRows(filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('Workbook has no worksheets');

  const headers = new Map();
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, column) => {
    headers.set(normalizeHeader(cellText(cell)), column);
  });
  const missing = REQUIRED_COLUMNS.filter((name) => !headers.has(normalizeHeader(name)));
  if (missing.length) throw new Error(`Missing required columns: ${missing.join(', ')}`);

  const rows = [];
  const emailColumn = headers.get(normalizeHeader('Email in Trading Platform'));
  const typeColumn = headers.get(normalizeHeader('Account Type'));
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const email = normalizeEmail(cellText(row.getCell(emailColumn)));
    const sourceAccountType = cellText(row.getCell(typeColumn)).replace(/\s+/g, ' ').trim();
    const accountType = canonicalAccountType(sourceAccountType);
    const item = {
      rowNumber,
      email,
      accountType: accountType || '',
      sourceAccountType,
      userId: null,
      result: 'eligible',
      reason: '',
    };
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      item.result = 'invalid';
      item.reason = 'invalid_email';
    } else if (!accountType) {
      item.result = 'invalid';
      item.reason = 'unsupported_account_type';
    }
    rows.push(item);
  });
  return { sheetName: sheet.name, rows };
}

function markFileDuplicates(rows) {
  const seen = new Set();
  for (const row of rows.filter((item) => item.result === 'eligible')) {
    const key = `${row.email}|${row.accountType}`;
    if (seen.has(key)) {
      row.result = 'skipped';
      row.reason = 'duplicate_in_file';
    } else {
      seen.add(key);
    }
  }
}

async function matchUsersAndExistingAccounts(rows) {
  const users = await User.findAll({
    where: { role: 'client' },
    attributes: ['id', 'email'],
  });
  const usersByEmail = new Map();
  for (const user of users) {
    if (user.email) usersByEmail.set(normalizeEmail(user.email), user);
  }

  const existing = await ClientAccount.findAll({ attributes: ['userId', 'accountType'] });
  const existingKeys = new Set(existing.map((account) => `${account.userId}|${account.accountType}`));

  for (const row of rows.filter((item) => item.result === 'eligible')) {
    const user = usersByEmail.get(row.email);
    if (!user) {
      row.result = 'skipped';
      row.reason = 'user_not_found';
      continue;
    }
    row.userId = user.id;
    if (existingKeys.has(`${user.id}|${row.accountType}`)) {
      row.result = 'conflict';
      row.reason = 'existing_client_account';
    }
  }
}

function summarize(rows) {
  const counts = { total: rows.length, reasons: {} };
  for (const row of rows) {
    counts[row.result] = (counts[row.result] || 0) + 1;
    if (row.reason) counts.reasons[row.reason] = (counts.reasons[row.reason] || 0) + 1;
  }
  counts.reasons = Object.fromEntries(
    Object.entries(counts.reasons).sort((a, b) => b[1] - a[1]),
  );
  return counts;
}

function reportRow(row) {
  return {
    rowNumber: row.rowNumber,
    email: maskEmail(row.email),
    accountType: row.accountType || row.sourceAccountType,
    result: row.result,
    reason: row.reason,
  };
}

function writeReports({ rows, summary, metadata, reportDir }) {
  fs.mkdirSync(reportDir, { recursive: true, mode: 0o700 });
  const base = `${metadata.batchId}-${metadata.mode}-${Date.now()}`.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const jsonPath = path.join(reportDir, `${base}.json`);
  const csvPath = path.join(reportDir, `${base}.csv`);
  fs.writeFileSync(jsonPath, `${JSON.stringify({ metadata, summary, rows: rows.map(reportRow) }, null, 2)}\n`, { mode: 0o600 });
  const columns = ['rowNumber', 'email', 'accountType', 'result', 'reason'];
  const csv = [columns.join(','), ...rows.map((row) => {
    const safe = reportRow(row);
    return columns.map((key) => csvEscape(safe[key])).join(',');
  })].join('\n');
  fs.writeFileSync(csvPath, `${csv}\n`, { mode: 0o600 });
  return { jsonPath, csvPath };
}

async function applyRows(rows, { batchId, batchSize }) {
  const eligible = rows.filter((row) => row.result === 'eligible');
  for (let start = 0; start < eligible.length; start += batchSize) {
    const batch = eligible.slice(start, start + batchSize);
    try {
      await sequelize.transaction(async (transaction) => {
        for (const row of batch) {
          await ClientAccount.create({
            userId: row.userId,
            accountType: row.accountType,
            status: 'active',
            source: 'main_platform_import',
            sourceAccountType: row.sourceAccountType,
            importBatchId: batchId,
            importedAt: new Date(),
          }, { transaction });
        }
      });
      for (const row of batch) row.result = 'created';
    } catch (error) {
      for (const row of batch) {
        row.result = 'failed_and_rolled_back';
        row.reason = `batch_write_failed:${error.name || 'Error'}`;
      }
    }
  }

  await AuditLog.create({
    action: 'client_accounts_import.completed',
    entity: 'import_batch',
    entityId: batchId,
    details: { batchId, summary: summarize(rows) },
  });
}

async function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); }
  catch (error) { console.error(error.message); console.error(usage()); process.exitCode = 2; return; }
  if (args.help) { console.log(usage()); return; }
  if (!args.file) throw new Error('--file is required');

  const filePath = path.resolve(args.file);
  if (!fs.existsSync(filePath)) throw new Error(`Workbook not found: ${filePath}`);
  if (path.extname(filePath).toLowerCase() !== '.xlsx') throw new Error('Only .xlsx workbooks are supported');

  const batchId = args.batchId || `dry-run-${new Date().toISOString().slice(0, 10)}`;
  if (args.apply && !args.batchId) throw new Error('--batch-id is required with --apply');

  ({ sequelize, User, ClientAccount, AuditLog } = require('./models'));
  const workbookSha256 = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  const { sheetName, rows } = await readRows(filePath);
  markFileDuplicates(rows);

  await sequelize.authenticate();
  const database = sequelize.getDatabaseName();
  if (args.apply && args.confirmDatabase !== database) {
    throw new Error(`Refusing apply: --confirm-database must exactly equal ${database}`);
  }
  await matchUsersAndExistingAccounts(rows);
  if (args.apply) await applyRows(rows, { batchId, batchSize: args.batchSize });

  const summary = summarize(rows);
  const metadata = {
    mode: args.apply ? 'apply' : 'dry-run',
    batchId,
    database,
    sheetName,
    workbookSha256,
    generatedAt: new Date().toISOString(),
  };
  const reports = writeReports({
    rows,
    summary,
    metadata,
    reportDir: path.resolve(args.reportDir || REPORT_DIR),
  });
  console.log(JSON.stringify({ metadata, summary, reports }, null, 2));
  if (rows.some((row) => row.result === 'failed_and_rolled_back')) process.exitCode = 1;
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (sequelize) await sequelize.close().catch(() => {});
    });
}

module.exports = { normalizeEmail, normalizeHeader, markFileDuplicates };
