const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProviderPatch } = require('../src/lib/providerValidation');
test('provider statistics preserve explicit values and reject invalid public claims', () => {
  assert.deepEqual(validateProviderPatch({ balance: '۱۲۵۰', winrate: '۵۰.۲۵', name: ' Desk ' }), { name: 'Desk', balance: '1250', winrate: '50.25' });
  for (const balance of ['', null, 'garbage', '1e5', -1, '1.5', '2147483648']) assert.throws(() => validateProviderPatch({ balance }));
  assert.deepEqual(validateProviderPatch({ balance: '0', winrate: '0' }), { balance: '0', winrate: '0' });
  for (const winrate of ['100.01', '1.234', -1, Infinity]) assert.throws(() => validateProviderPatch({ winrate }));
  assert.throws(() => validateProviderPatch({ performanceFee: '101' }));
});
