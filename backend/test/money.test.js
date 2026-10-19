const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDecimal, parseCount, decimalEquals } = require('../src/lib/validation');

test('parseDecimal accepts plain amounts, converts Persian digits, never coerces junk to 0', () => {
  assert.equal(parseDecimal('۱۲۵۰'), '1250');
  assert.equal(parseDecimal('-12.5'), '-12.5');
  assert.equal(parseDecimal(7), '7');
  assert.equal(parseDecimal('-0.0'), '0');
  for (const bad of ['', ' ', 'abc', '1e5', '1,5', '1.123456789', '1234567890123', NaN, Infinity, null, undefined, {}]) {
    assert.equal(parseDecimal(bad), null, `should reject ${String(bad)}`);
  }
});

test('parseCount and decimalEquals', () => {
  assert.equal(parseCount('۵'), 5);
  assert.equal(parseCount('-1'), null);
  assert.equal(parseCount('1.5'), null);
  assert.ok(decimalEquals('1250.00000000', 1250));
  assert.ok(!decimalEquals('1.00000001', '1'));
});
