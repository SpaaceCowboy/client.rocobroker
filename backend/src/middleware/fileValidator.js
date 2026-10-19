// Magic-byte sniff on uploaded files. Defense-in-depth on top of multer's
// MIME check, which trusts the client-supplied Content-Type. Without this,
// an attacker can claim `image/png` while uploading anything.
const fs = require('fs');
const logger = require('../logger');
const FileType = require('file-type'); // v16 CommonJS

const ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
// docx/doc magic bytes overlap with generic ZIP/OLE — file-type returns
// 'application/zip' for docx and may not detect doc reliably. We trust
// multer's MIME for these two and skip the sniff.
const SKIP_SNIFF_MIMES = new Set([
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

async function sniffOne(file) {
  if (SKIP_SNIFF_MIMES.has(file.mimetype)) return null;
  const buffer = await fs.promises.readFile(file.path);
  const type = await FileType.fromBuffer(buffer);
  if (!type) return 'محتوای فایل قابل تشخیص نیست';
  if (!ALLOWED_MIMES.has(type.mime)) return 'محتوای فایل با فرمت اعلام‌شده مطابقت ندارد';
  if (type.mime !== file.mimetype) return 'محتوای فایل با فرمت اعلام‌شده مطابقت ندارد';
  return null;
}

async function cleanup(req) {
  const groups = req.files ? Object.values(req.files) : (req.file ? [[req.file]] : []);
  for (const group of groups) {
    for (const f of group) {
      try { await fs.promises.unlink(f.path); }
      catch (error) { if (error.code !== 'ENOENT') logger.warn({ errorCode: error.code }, 'Rejected upload cleanup failed'); }
    }
  }
}

async function validateFileTypes(req, res, next) {
  const groups = req.files ? Object.values(req.files) : (req.file ? [[req.file]] : []);
  for (const group of groups) {
    for (const file of group) {
      try {
        const err = await sniffOne(file);
        if (err) {
          await cleanup(req);
          return res.status(400).json({ error: err });
        }
      } catch (e) {
        await cleanup(req);
        return res.status(400).json({ error: 'خطا در اعتبارسنجی فایل' });
      }
    }
  }
  next();
}

module.exports = { validateFileTypes, cleanup };
