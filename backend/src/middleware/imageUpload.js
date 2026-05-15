// Image-only multer instance for post uploads (featured image + in-body
// images from the editor). Stricter than the general `upload` middleware
// — no PDF/doc, just PNG/JPEG/WebP. Magic-byte sniffing is still applied
// downstream via `validateFileTypes`.
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safe}`);
  },
});

const imageUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB — featured/body images
  fileFilter: (_, file, cb) => {
    if (/^image\/(png|jpe?g|webp)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error('فقط تصاویر PNG، JPEG یا WebP مجاز است'));
  },
});

module.exports = { imageUpload };
