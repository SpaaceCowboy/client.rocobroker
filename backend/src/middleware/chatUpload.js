const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const chatUploadDir = process.env.GUEST_CHAT_UPLOAD_DIR
  || path.join(__dirname, '..', '..', 'private-chat-uploads');
if (!fs.existsSync(chatUploadDir)) fs.mkdirSync(chatUploadDir, { recursive: true });

const chatUpload = multer({
  storage: multer.diskStorage({
    destination: (_, __, callback) => callback(null, chatUploadDir),
    filename: (_, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase().slice(0, 10);
      callback(null, `${Date.now()}-${crypto.randomBytes(18).toString('hex')}${extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_, file, callback) => {
    if (['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(file.mimetype)) callback(null, true);
    else callback(new Error('فقط تصویر PNG/JPG/WEBP یا PDF مجاز است'));
  },
});

function singleChatAttachment(req, res, next) {
  chatUpload.single('attachment')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'حجم فایل نباید بیشتر از ۵ مگابایت باشد' });
    return res.status(400).json({ error: error.message || 'بارگذاری فایل ناموفق بود' });
  });
}

module.exports = { chatUpload, chatUploadDir, singleChatAttachment };
