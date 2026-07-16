require('dotenv').config();

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ExcelJS = require('exceljs');
const bcrypt = require('bcryptjs');

let sequelize;
let User;
let AuditLog;

const REQUIRED_COLUMNS = ['ID', 'Email', 'Phone Number', 'KYC Status', 'Name'];
const DEFAULT_BATCH_SIZE = 200;
const REPORT_DIR = path.join(__dirname, '..', 'import-reports');

function usage() {
  return [
    'Usage:',
    '  npm run import:emergency-clients -- --file /path/clients.xlsx [--batch-id NAME] [--report-dir PATH]',
    '  npm run import:emergency-clients -- --file /path/clients.xlsx --apply --batch-id NAME --confirm-database DB_NAME',
    '',
    'Dry-run is the default. Apply mode also requires EMERGENCY_IMPORT_PASSWORD.',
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

function normalizeDigits(value) {
  return String(value || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function cellText(cell) {
  if (!cell) return '';
  if (cell.value && typeof cell.value === 'object' && cell.value.text) return String(cell.value.text).trim();
  return String(cell.text ?? cell.value ?? '').trim();
}

function externalIdFromCell(cell) {
  if (!cell || cell.value === null || cell.value === undefined) return { error: 'missing_client_id' };
  if (typeof cell.value === 'number') {
    if (!Number.isSafeInteger(cell.value)) return { error: 'unsafe_numeric_client_id' };
    const displayed = cellText(cell);
    if (/e[+-]?\d+/i.test(displayed)) return { error: 'scientific_notation_client_id' };
    return { value: displayed || String(cell.value) };
  }
  const value = normalizeDigits(cellText(cell)).trim();
  if (!value) return { error: 'missing_client_id' };
  if (/e[+-]?\d+/i.test(value)) return { error: 'scientific_notation_client_id' };
  if (value.length > 100) return { error: 'invalid_client_id' };
  return { value };
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizeIranianPhone(value) {
  const normalized = normalizeDigits(value).trim().replace(/\s+/g, ' ');
  if (!/^\+98 9\d{9}$/.test(normalized)) return null;
  return `0${normalized.slice(4)}`;
}

function splitName(value) {
  const parts = String(value || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskMobile(mobile) {
  return mobile ? `${mobile.slice(0, 4)}***${mobile.slice(-2)}` : '';
}

function increment(map, key) {
  map.set(key, (map.get(key) || 0) + 1);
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
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, col) => {
    headers.set(cellText(cell).replace(/\s+/g, ' ').toLowerCase(), col);
  });
  const missing = REQUIRED_COLUMNS.filter((name) => !headers.has(name.toLowerCase()));
  if (missing.length) throw new Error(`Missing required columns: ${missing.join(', ')}`);

  const col = (name) => headers.get(name.toLowerCase());
  const rows = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const status = cellText(row.getCell(col('KYC Status'))).trim().toLowerCase();
    const id = externalIdFromCell(row.getCell(col('ID')));
    const email = normalizeEmail(cellText(row.getCell(col('Email'))));
    const rawPhone = cellText(row.getCell(col('Phone Number')));
    const mobile = normalizeIranianPhone(rawPhone);
    const name = splitName(cellText(row.getCell(col('Name'))));
    const item = {
      rowNumber,
      externalClientId: id.value || '',
      email,
      mobile: mobile || '',
      firstName: name?.firstName || '',
      lastName: name?.lastName || '',
      result: 'eligible',
      reason: '',
    };

    if (status !== 'approved') {
      item.result = 'skipped'; item.reason = 'non_approved';
    } else if (id.error) {
      item.result = 'invalid'; item.reason = id.error;
    } else if (!/^\S+@\S+\.\S+$/.test(email)) {
      item.result = 'invalid'; item.reason = 'invalid_email';
    } else if (!mobile) {
      item.result = 'invalid'; item.reason = 'invalid_phone_format';
    } else if (!name) {
      item.result = 'invalid'; item.reason = 'missing_name';
    }
    rows.push(item);
  });
  return { sheetName: sheet.name, rows };
}

function markFileDuplicates(rows) {
  const idCounts = new Map();
  const emailCounts = new Map();
  const mobileCounts = new Map();
  for (const row of rows.filter((item) => item.result === 'eligible')) {
    increment(idCounts, row.externalClientId);
    increment(emailCounts, row.email);
    increment(mobileCounts, row.mobile);
  }
  for (const row of rows.filter((item) => item.result === 'eligible')) {
    const fields = [];
    if (idCounts.get(row.externalClientId) > 1) fields.push('ID');
    if (emailCounts.get(row.email) > 1) fields.push('Email');
    if (mobileCounts.get(row.mobile) > 1) fields.push('Phone Number');
    if (fields.length) {
      row.result = 'conflict';
      row.reason = `duplicate_in_file:${fields.join('|')}`;
    }
  }
}

async function markDatabaseConflicts(rows) {
  const existing = await User.findAll({
    attributes: ['id', 'email', 'mobile', 'externalClientId', 'emergencyImportBatchId'],
  });
  const byId = new Map();
  const byEmail = new Map();
  const byMobile = new Map();
  for (const user of existing) {
    if (user.externalClientId) byId.set(String(user.externalClientId), user);
    if (user.email) byEmail.set(String(user.email).toLowerCase(), user);
    if (user.mobile) byMobile.set(String(user.mobile), user);
  }

  for (const row of rows.filter((item) => item.result === 'eligible')) {
    const matches = [
      ['external_client_id', byId.get(row.externalClientId)],
      ['email', byEmail.get(row.email)],
      ['mobile', byMobile.get(row.mobile)],
    ].filter(([, user]) => user);
    if (!matches.length) continue;
    const userIds = new Set(matches.map(([, user]) => user.id));
    row.result = 'conflict';
    row.reason = userIds.size > 1
      ? `cross_user_conflict:${matches.map(([field]) => field).join('|')}`
      : `existing_identifier:${matches.map(([field]) => field).join('|')}`;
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
    externalClientId: row.externalClientId,
    email: maskEmail(row.email),
    mobile: maskMobile(row.mobile),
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
  const columns = ['rowNumber', 'externalClientId', 'email', 'mobile', 'result', 'reason'];
  const csv = [columns.join(','), ...rows.map((row) => {
    const safe = reportRow(row);
    return columns.map((key) => csvEscape(safe[key])).join(',');
  })].join('\n');
  fs.writeFileSync(csvPath, `${csv}\n`, { mode: 0o600 });
  return { jsonPath, csvPath };
}

async function applyRows(rows, { batchId, batchSize, password }) {
  const eligible = rows.filter((row) => row.result === 'eligible');
  const passwordHash = await bcrypt.hash(password, 10);
  for (let start = 0; start < eligible.length; start += batchSize) {
    const batch = eligible.slice(start, start + batchSize);
    try {
      await sequelize.transaction(async (transaction) => {
        for (const row of batch) {
          await User.create({
            role: 'client',
            firstName: row.firstName,
            lastName: row.lastName,
            mobile: row.mobile,
            mobileVerified: false,
            email: row.email,
            passwordHash,
            externalClientId: row.externalClientId,
            kycStatus: 'approved',
            mustVerifyLoginOtp: true,
            mustChangePassword: true,
            emergencyImportedAt: new Date(),
            emergencyImportBatchId: batchId,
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
  const created = rows.filter((row) => row.result === 'created').length;
  await AuditLog.create({
    action: 'emergency_import.completed',
    entity: 'import_batch',
    entityId: batchId,
    details: { batchId, created, summary: summarize(rows) },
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
  if (args.apply && !process.env.EMERGENCY_IMPORT_PASSWORD) {
    throw new Error('EMERGENCY_IMPORT_PASSWORD is required with --apply');
  }

  ({ sequelize, User, AuditLog } = require('./models'));

  const fileHash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  const { sheetName, rows } = await readRows(filePath);
  markFileDuplicates(rows);

  await sequelize.authenticate();
  const databaseName = sequelize.getDatabaseName();
  if (args.apply && args.confirmDatabase !== databaseName) {
    throw new Error(`Refusing apply: --confirm-database must exactly equal ${databaseName}`);
  }
  await markDatabaseConflicts(rows);

  if (args.apply) {
    await applyRows(rows, {
      batchId,
      batchSize: args.batchSize,
      password: process.env.EMERGENCY_IMPORT_PASSWORD,
    });
  }

  const summary = summarize(rows);
  const metadata = {
    mode: args.apply ? 'apply' : 'dry-run',
    batchId,
    database: databaseName,
    sheetName,
    workbookSha256: fileHash,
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

module.exports = {
  normalizeDigits,
  normalizeEmail,
  normalizeIranianPhone,
  splitName,
  externalIdFromCell,
  markFileDuplicates,
};
