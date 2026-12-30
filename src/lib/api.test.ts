import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, apiRequest } from './api';

process.env.EXPO_PUBLIC_API_URL_PRODUCTION = 'https://private.example.test';
Object.defineProperty(globalThis, '__DEV__', { configurable: true, value: false });

const originalFetch = globalThis.fetch;

test('network errors shown to users do not include the API host', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('fetch failed');
  };

  try {
    await assert.rejects(apiRequest('/api/auth/login'), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(
        error.message,
        'Unable to connect right now. Check your internet connection and try again.',
      );
      assert.equal(error.message.includes('private.example.test'), false);
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('server errors do not expose backend response details', async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: 'internal database details' }), { status: 500 });

  try {
    await assert.rejects(apiRequest('/api/auth/login'), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.message, 'Something went wrong. Please try again later.');
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
