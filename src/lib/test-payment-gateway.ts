export type TestPaymentResponse = {
  id: string;
  amount: number;
  currency: 'INR';
  status: 'succeeded';
  mode: 'test';
  provider: 'BGE Test Gateway';
  createdAt: string;
};

export type TestPaymentResult =
  | { ok: true; payment: TestPaymentResponse }
  | { ok: false; message: string };

export function createTestPayment(amount: number): TestPaymentResult {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000) {
    return { ok: false, message: 'Enter a whole-rupee amount from ₹1 to ₹10,00,000.' };
  }

  const createdAt = new Date().toISOString();
  return {
    ok: true,
    payment: {
      id: `test-payment-${Date.now()}`,
      amount,
      currency: 'INR',
      status: 'succeeded',
      mode: 'test',
      provider: 'BGE Test Gateway',
      createdAt,
    },
  };
}
