const v = require('../lib/validation');

function validateAuth(action) {
  return (req, res, next) => {
    const body = req.body;
    const reject = error => res.status(400).json({ error });
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reject('اطلاعات درخواست نامعتبر است');
    if (['login', 'recovery'].includes(action)) {
      body.email = v.normalizeEmail(body.email);
      if (!v.isValidEmail(body.email)) return reject('ایمیل نامعتبر است');
    }
    if (action === 'login' && !v.isLoginPassword(body.password)) return reject('رمز عبور نامعتبر است');
    if (['register', 'sendOtp', 'verifyOtp'].includes(action)) {
      body.mobile = v.normalizeMobile(body.mobile);
      if (!v.isValidMobile(body.mobile)) return reject('شماره موبایل نامعتبر است');
    }
    if (action === 'register') {
      if (!v.isValidName(body.firstName) || !v.isValidName(body.lastName)) return reject('نام و نام خانوادگی باید بین ۲ تا ۵۰ حرف باشند');
      body.firstName = body.firstName.trim(); body.lastName = body.lastName.trim();
    }
    if (['verifyOtp', 'onboardingOtp'].includes(action)) {
      body.code = v.normalizeCode(body.code);
      if (!v.isValidCode(body.code)) return reject('کد تایید باید ۶ رقم باشد');
    }
    if (['reset', 'onboardingPassword'].includes(action)) {
      if (!v.isValidPassword(body.password)) return reject('رمز عبور باید حداقل ۸ کاراکتر و حداکثر ۷۲ بایت باشد');
      if (body.password !== body.passwordConfirm) return reject('رمز عبور و تکرار آن یکسان نیست');
    }
    if (action === 'reset' && (typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token))) return reject('لینک بازنشانی نامعتبر است');
    if (action === 'onboardingPassword') {
      if (!v.isValidName(body.lastName)) return reject('نام خانوادگی باید بین ۲ تا ۵۰ حرف باشد');
      body.lastName = body.lastName.trim();
    }
    next();
  };
}
module.exports = { validateAuth };
