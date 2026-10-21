const { toAscii } = require('./validation');
const INTEGER_FIELDS = ['balance', 'totalTrades', 'profitableTrades', 'losingTrades', 'ageDays', 'performanceFee'];
const PERCENT_FIELDS = ['maxDrawdown', 'winrate'];
function validateProviderPatch(body) {
  const patch = {};
  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 200) throw new Error('نام ارائه‌دهنده نامعتبر است');
    patch.name = body.name.trim();
  }
  for (const field of [...INTEGER_FIELDS, ...PERCENT_FIELDS]) {
    if (body[field] === undefined) continue;
    const value = typeof body[field] === 'number' ? String(body[field]) : typeof body[field] === 'string' ? toAscii(body[field]).trim() : '';
    if (INTEGER_FIELDS.includes(field)) {
      if (!/^\d{1,10}$/.test(value) || Number(value) > 2147483647) throw new Error('مقادیر شمارشی و موجودی باید عدد صحیح و نامنفی باشند');
      patch[field] = value;
    } else {
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > 100) throw new Error('درصد باید بین صفر و صد و حداکثر دو رقم اعشار باشد');
      patch[field] = value;
    }
  }
  if (patch.performanceFee !== undefined && Number(patch.performanceFee) > 100) throw new Error('کارمزد باید بین صفر و صد باشد');
  return patch;
}
module.exports = { validateProviderPatch };
