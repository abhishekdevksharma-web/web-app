import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestPayment } from './test-payment-gateway';

test('test gateway returns a successful test receipt for the exact requested amount', () => {
  const result = createTestPayment(275);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.payment.amount, 275);
  assert.equal(result.payment.currency, 'INR');
  assert.equal(result.payment.status, 'succeeded');
  assert.equal(result.payment.mode, 'test');
  assert.equal(result.payment.provider, 'BGE Test Gateway');
});

test('test gateway rejects invalid amounts without a successful receipt', () => {
  for (const amount of [0, -1, 10.5, 1_000_001, Number.MAX_SAFE_INTEGER + 1, Number.NaN]) {
    assert.equal(createTestPayment(amount).ok, false);
  }
});
