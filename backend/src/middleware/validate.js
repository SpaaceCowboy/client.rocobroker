function isValidMobile(v) { return /^09\d{9}$/.test((v || '').replace(/[\s\-]/g, '')); }
function isValidEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || ''); }

function validateRegistration(req, res, next) {
  const { mobile, email, password, passwordConfirm } = req.body;
  if (!isValidMobile(mobile)) return res.status(400).json({ error: 'شماره موبایل نامعتبر' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'ایمیل نامعتبر' });
  if (!password || password.length < 8) return res.status(400).json({ error: 'رمز عبور حداقل ۸ کاراکتر' });
  if (password !== passwordConfirm) return res.status(400).json({ error: 'رمز عبور و تکرار یکسان نیست' });
  next();
}

module.exports = { validateRegistration, isValidEmail, isValidMobile };
