const jwt = require('jsonwebtoken');
const { User } = require('../models');
async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'No token' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.scope) return res.status(401).json({ error: 'Invalid token scope' });
    const user = await User.findByPk(payload.sub);
    if (!user) return res.status(401).json({ error: 'Invalid user' });
    if (user.mustVerifyLoginOtp || user.mustChangePassword) {
      return res.status(403).json({
        error: 'تکمیل تایید امنیتی حساب الزامی است',
        code: 'EMERGENCY_ONBOARDING_REQUIRED',
      });
    }
    req.user = user;
    next();
  } catch (e) { return res.status(401).json({ error: 'Invalid token' }); }
}

function onboardingAuth(requiredStage) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : null;
      if (!token) return res.status(401).json({ error: 'توکن راه‌اندازی حساب الزامی است' });

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.scope !== 'emergency_onboarding' || payload.stage !== requiredStage) {
        return res.status(401).json({ error: 'توکن راه‌اندازی حساب نامعتبر است' });
      }

      const user = await User.findByPk(payload.sub);
      if (!user || user.role !== 'client') {
        return res.status(401).json({ error: 'کاربر نامعتبر است' });
      }
      if (!user.mustVerifyLoginOtp && !user.mustChangePassword) {
        return res.status(409).json({ error: 'راه‌اندازی امنیتی این حساب قبلاً تکمیل شده است' });
      }

      req.user = user;
      req.onboardingToken = payload;
      next();
    } catch (e) { return res.status(401).json({ error: 'توکن راه‌اندازی حساب نامعتبر یا منقضی شده است' }); }
  };
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}
module.exports = { auth, onboardingAuth, requireRole };
