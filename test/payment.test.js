import { test } from 'node:test';
import assert from 'node:assert/strict';
import { charge } from '../src/payment.js';

test('charge returns ok with the amount and currency', () => {
  assert.deepEqual(charge(10, 'KRW'), { ok: true, amount: 10, currency: 'KRW' });
});
