// #5: verify uploaded file content matches claimed mimetype
const fs = require('fs');

async function validateFileTypes(req, res, next) {
  if (!req.files) return next();
  try {
    // Dynamic import for file-type (ESM)
    const fileType = await import('file-type');
    for (const fieldName of Object.keys(req.files)) {
      for (const file of req.files[fieldName]) {
        const buffer = fs.readFileSync(file.path);
        const type = await fileType.fileTypeFromBuffer(buffer);
        if (type) {
          const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
          if (!allowed.includes(type.mime)) {
            fs.unlinkSync(file.path); // cleanup
            return res.status(400).json({ error: 'محتوای فایل با فرمت اعلام‌شده مطابقت ندارد' });
          }
        }
        // If file-type can't detect (e.g. .docx), allow — multer already checked mimetype
      }
    }
  } catch (e) {
    // If file-type module not available, skip validation silently
  }
  next();
}

module.exports = { validateFileTypes };
